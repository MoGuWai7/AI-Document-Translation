/**
 * Central state machine for the document translation workflow.
 *
 * Manages the full lifecycle: file selection → validation → API request →
 * progress simulation → result handling → DOCX download. Uses useReducer
 * with a discriminated union action type for predictable state transitions.
 *
 * The return interface is stable — internal state shape changes require
 * no modifications to the consuming page component.
 */

'use client';

import { useReducer, useRef, useEffect, useCallback } from 'react';

import type { TranslationPair, TranslationStatus, TranslateResponse } from '@/app/lib/types';
import { MAX_PDF_SIZE_MB, MAX_PDF_SIZE_BYTES, DEFAULT_MODEL } from '@/app/lib/constants';
import { formatFileSize } from '@/app/lib/format';
import { generateTranslationDocx } from '@/app/lib/docx';
import { logger } from '@/app/lib/logger';

/** Simulated progress stages while waiting for Gemini response */
const PROGRESS_STAGES = [
  { delay: 500,   progress: 15, label: '파일을 서버로 전송 중...' },
  { delay: 3000,  progress: 35, label: 'Gemini에 파일을 업로드하는 중...' },
  { delay: 7000,  progress: 55, label: 'AI가 문서를 분석하는 중...' },
  { delay: 13000, progress: 75, label: '한국어로 번역하는 중...' },
  { delay: 22000, progress: 89, label: '번역 결과를 정리하는 중...' },
];

const TRANSLATE_TIMEOUT_MS = 10 * 60 * 1000;

/* ── State / Action ──────────────────────────────────────── */

interface State {
  file: File | null;
  status: TranslationStatus;
  results: TranslationPair[];
  error: string;
  errorDetail: string;
  model: string;
  isDragging: boolean;
  progress: number;
  progressLabel: string;
}

type Action =
  | { type: 'APPLY_FILE'; file: File }
  | { type: 'SET_MODEL'; model: string }
  | { type: 'SET_DRAGGING'; value: boolean }
  | { type: 'SET_PROGRESS'; progress: number; label: string }
  | { type: 'START_TRANSLATE' }
  | { type: 'TRANSLATE_SUCCESS'; results: TranslationPair[] }
  | { type: 'TRANSLATE_ERROR'; error: string; detail: string }
  | { type: 'VALIDATION_ERROR'; error: string; detail: string }
  | { type: 'RESET' };

const initialState: State = {
  file: null,
  status: 'idle',
  results: [],
  error: '',
  errorDetail: '',
  model: DEFAULT_MODEL,
  isDragging: false,
  progress: 0,
  progressLabel: '',
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'APPLY_FILE':
      return { ...state, file: action.file, status: 'idle', results: [], error: '', errorDetail: '' };
    case 'SET_MODEL':
      return { ...state, model: action.model };
    case 'SET_DRAGGING':
      return { ...state, isDragging: action.value };
    case 'SET_PROGRESS':
      return { ...state, progress: action.progress, progressLabel: action.label };
    case 'START_TRANSLATE':
      return {
        ...state,
        status: 'loading',
        results: [],
        error: '',
        errorDetail: '',
        progress: 5,
        progressLabel: '번역을 준비하는 중...',
      };
    case 'TRANSLATE_SUCCESS':
      return { ...state, status: 'done', results: action.results, progress: 100, progressLabel: '번역 완료' };
    // Both error types produce identical state — separated for intent clarity in dispatch calls
    case 'TRANSLATE_ERROR':
    case 'VALIDATION_ERROR':
      return { ...state, status: 'error', error: action.error, errorDetail: action.detail };
    case 'RESET':
      return { ...initialState, model: state.model }; // preserve user's model preference
  }
}

/* ── Hook ────────────────────────────────────────────────── */

/**
 * Core hook managing the entire translation workflow:
 * file selection → validation → API call → result handling → DOCX download.
 */
export function useDocumentTranslation() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const inputRef = useRef<HTMLInputElement>(null);

  // Animate progress bar through predefined stages during translation
  useEffect(() => {
    if (state.status !== 'loading') return;

    const timers = PROGRESS_STAGES.map(({ delay, progress, label }) =>
      setTimeout(() => dispatch({ type: 'SET_PROGRESS', progress, label }), delay),
    );
    return () => timers.forEach(clearTimeout);
  }, [state.status]);

  const setModel = useCallback((model: string) => {
    dispatch({ type: 'SET_MODEL', model });
  }, []);

  const setIsDragging = useCallback((value: boolean) => {
    dispatch({ type: 'SET_DRAGGING', value });
  }, []);

  const resetAll = useCallback(() => {
    dispatch({ type: 'RESET' });
    if (inputRef.current) inputRef.current.value = '';
    logger.log('ui:reset', 'state cleared');
  }, []);

  const applyFile = useCallback((f: File) => {
    if (state.status === 'loading') return;
    logger.log('ui:file', `name=${f.name} size=${f.size} type=${f.type}`);

    if (f.type !== 'application/pdf') {
      dispatch({
        type: 'VALIDATION_ERROR',
        error: '지원하지 않는 파일 형식입니다. PDF 파일만 업로드 가능합니다.',
        detail: `선택된 파일: ${f.name} (${f.type || '알 수 없는 형식'})`,
      });
      return;
    }

    if (f.size === 0) {
      dispatch({
        type: 'VALIDATION_ERROR',
        error: '빈 파일은 처리할 수 없습니다. 내용이 있는 PDF 파일을 선택해 주세요.',
        detail: '',
      });
      return;
    }

    if (f.size > MAX_PDF_SIZE_BYTES) {
      dispatch({
        type: 'VALIDATION_ERROR',
        error: `파일이 너무 큽니다. 최대 ${MAX_PDF_SIZE_MB}MB 이하의 PDF만 지원합니다.`,
        detail: `선택된 파일 크기: ${formatFileSize(f.size)} / 최대 ${MAX_PDF_SIZE_MB}MB`,
      });
      return;
    }

    dispatch({ type: 'APPLY_FILE', file: f });
  }, [state.status]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    dispatch({ type: 'SET_DRAGGING', value: false });
    if (state.status === 'loading') return;

    const f = e.dataTransfer.files[0];
    if (f) applyFile(f);
  }, [state.status, applyFile]);

  const handleTranslate = useCallback(async () => {
    if (!state.file || state.status === 'loading') return;

    logger.log('translate:start', `file=${state.file.name} model=${state.model}`);
    dispatch({ type: 'START_TRANSLATE' });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TRANSLATE_TIMEOUT_MS);

    try {
      const body = new FormData();
      body.append('file', state.file);
      body.append('model', state.model);

      const res = await fetch('/api/translate', {
        method: 'POST',
        body,
        signal: controller.signal,
      });

      let data: TranslateResponse = {};
      try { data = await res.json(); } catch {
        logger.warn('translate:parse', `non-JSON response status=${res.status}`);
      }

      if (!res.ok) {
        logger.error('translate:response', `status=${res.status}`, data);
        dispatch({
          type: 'TRANSLATE_ERROR',
          error: data.error || `서버 오류가 발생했습니다. (HTTP ${res.status})`,
          detail: data.detail || '',
        });
        return;
      }

      if (!data.results?.length) {
        dispatch({
          type: 'TRANSLATE_ERROR',
          error: '번역 결과가 없습니다. 문서에 추출 가능한 텍스트가 없거나 이미지 기반 PDF일 수 있습니다.',
          detail: '',
        });
        return;
      }

      logger.log('translate:done', `paragraphs=${data.results.length}`);
      dispatch({ type: 'TRANSLATE_SUCCESS', results: data.results });
    } catch (err) {
      logger.error('translate:error', err);
      const isAbort = err instanceof Error && err.name === 'AbortError';
      const isNetwork = err instanceof TypeError
        && (err.message.includes('fetch') || err.message.includes('network'));

      dispatch({
        type: 'TRANSLATE_ERROR',
        error: isAbort
          ? '번역 요청 시간이 초과되었습니다 (10분). 문서 크기를 줄이거나 다시 시도해 주세요.'
          : isNetwork
            ? '서버에 연결할 수 없습니다. 네트워크 상태를 확인하고 다시 시도해 주세요.'
            : `번역 요청 중 오류가 발생했습니다: ${err instanceof Error ? err.message : '알 수 없는 오류'}`,
        detail: '',
      });
    } finally {
      clearTimeout(timeout);
    }
  }, [state.file, state.model, state.status]);

  const handleDownload = useCallback(async () => {
    if (!state.results.length) return;

    const baseName = state.file?.name.replace(/\.pdf$/i, '') ?? 'translated';
    logger.log('download:start', `file=${baseName} paragraphs=${state.results.length}`);

    const blob = await generateTranslationDocx(state.results);
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${baseName}_translated.docx`;
    anchor.click();
    URL.revokeObjectURL(url);

    logger.log('download:done', `${baseName}_translated.docx`);
  }, [state.file, state.results]);

  return {
    file: state.file,
    status: state.status,
    results: state.results,
    error: state.error,
    errorDetail: state.errorDetail,
    model: state.model,
    setModel,
    isDragging: state.isDragging,
    setIsDragging,
    progress: state.progress,
    progressLabel: state.progressLabel,
    inputRef,
    isProcessing: state.status === 'loading',
    applyFile, handleDrop, handleTranslate, handleDownload, resetAll,
  };
}
