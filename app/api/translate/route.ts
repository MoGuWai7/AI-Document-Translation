/**
 * POST /api/translate — core translation endpoint.
 *
 * Flow: validate PDF → upload to Gemini File API → generate EN→KO translation
 * → parse JSON response (with repair fallback) → return structured result.
 *
 * All Gemini interactions happen server-side to keep the API key out of
 * the client bundle. Structured ops logging enables production debugging
 * via GET /api/debug or Vercel Runtime Logs.
 */

import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { GoogleAIFileManager } from '@google/generative-ai/server';
import { writeFileSync, unlinkSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';

import { logger } from '@/app/lib/logger';
import { opsLog } from '@/app/lib/ops-log';
import { resolveModel, classifyGeminiError, TRANSLATION_PROMPT } from '@/app/lib/gemini';
import { estimatePageCount } from '@/app/lib/pdf';
import { repairJsonString } from '@/app/lib/json-repair';

// Duplicated from constants.ts — Turbopack server bundling can fail when
// importing shared modules also consumed by client code. Keep in sync.
const MAX_PDF_SIZE_MB = 10;
const MAX_PDF_SIZE_BYTES = MAX_PDF_SIZE_MB * 1024 * 1024;

/** Strips numbering/label prefixes that Gemini sometimes adds despite instructions */
const PREFIX_PATTERN = /^(\[\d+\]\s*|paragraph\s*\d*[.:]\s*|english[.:]\s*|korean[.:]\s*|원문[.:]\s*|번역[.:]\s*)/i;

export async function POST(req: NextRequest) {
  let tmpPath: string | null = null;

  // Trace ID for correlating log entries across the request lifecycle
  const requestId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startTime = Date.now();
  let reqFileName = '';
  let reqFileSize = 0;
  let reqModel = '';
  let reqPageCount: number | null = null;

  const logFailure = (error: string, extra?: Record<string, unknown>) => {
    opsLog('error', 'translate:fail', 'translation request failed', {
      event: 'translate_request_failed', requestId,
      fileName: reqFileName, fileSize: reqFileSize, pageCount: reqPageCount,
      model: reqModel, durationMs: Date.now() - startTime, error, ...extra,
    });
  };

  logger.log('translate:start', 'POST /api/translate');

  try {
    // --- Parse request body ---
    let formData: FormData;
    try {
      formData = await req.formData();
    } catch {
      opsLog('warn', 'translate:rejected', 'invalid FormData', {
        event: 'translate_request_rejected', requestId, reason: 'invalid_formdata',
      });
      return NextResponse.json({ error: '요청 형식이 올바르지 않습니다.' }, { status: 400 });
    }

    const fileEntry = formData.get('file');
    if (!fileEntry || !(fileEntry instanceof File)) {
      opsLog('warn', 'translate:rejected', 'no file in FormData', {
        event: 'translate_request_rejected', requestId, reason: 'no_file',
      });
      return NextResponse.json({ error: '파일이 전달되지 않았습니다.' }, { status: 400 });
    }

    reqFileName = fileEntry.name;
    reqFileSize = fileEntry.size;

    // --- Validate file (server-side double check) ---
    if (fileEntry.type !== 'application/pdf') {
      opsLog('warn', 'translate:rejected', `invalid type: ${fileEntry.type}`, {
        event: 'translate_request_rejected', requestId, reason: 'invalid_file_type',
      });
      return NextResponse.json({ error: 'PDF 파일만 지원합니다.' }, { status: 400 });
    }

    if (fileEntry.size > MAX_PDF_SIZE_BYTES) {
      opsLog('warn', 'translate:rejected', `file too large: ${fileEntry.size}`, {
        event: 'translate_request_rejected', requestId, reason: 'file_too_large',
      });
      return NextResponse.json({
        error: `파일 크기가 너무 큽니다. 최대 ${MAX_PDF_SIZE_MB}MB 이하의 PDF만 지원합니다.`,
        detail: `전달된 파일 크기: ${(fileEntry.size / (1024 * 1024)).toFixed(2)} MB`,
      }, { status: 413 });
    }

    // --- Validate API key ---
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      opsLog('error', 'translate:rejected', 'GEMINI_API_KEY not set', {
        event: 'translate_request_rejected', requestId, reason: 'api_key_missing',
      });
      return NextResponse.json({
        error: 'GEMINI_API_KEY가 설정되지 않았습니다',
        detail: 'GEMINI_API_KEY 환경변수가 없습니다.',
      }, { status: 500 });
    }

    // --- Resolve model (allowlist enforcement) ---
    const requestedModel = formData.get('model')?.toString();
    const selectedModel = resolveModel(requestedModel);
    reqModel = selectedModel;
    logger.log('translate:model', `selected=${selectedModel} requested=${requestedModel}`);

    // Gemini File API requires a filesystem path — buffer to a temp file,
    // then clean up in the finally block regardless of success or failure
    const buffer = Buffer.from(await fileEntry.arrayBuffer());
    reqPageCount = estimatePageCount(buffer);

    if (buffer.length === 0) {
      opsLog('warn', 'translate:rejected', 'empty file', {
        event: 'translate_request_rejected', requestId, reason: 'empty_file',
      });
      return NextResponse.json({ error: '빈 파일은 처리할 수 없습니다.' }, { status: 400 });
    }

    tmpPath = join(tmpdir(), `pdf_${Date.now()}.pdf`);
    writeFileSync(tmpPath, buffer);

    opsLog('info', 'translate:start', 'translation request started', {
      event: 'translate_request_started', requestId,
      fileName: reqFileName, fileSize: reqFileSize, pageCount: reqPageCount, model: reqModel,
    });

    // --- Upload to Gemini File API ---
    logger.log('gemini:upload', `name=${reqFileName}`);
    const fileManager = new GoogleAIFileManager(apiKey);
    let uploaded;
    try {
      uploaded = await fileManager.uploadFile(tmpPath, {
        mimeType: 'application/pdf',
        displayName: reqFileName,
      });
      logger.log('gemini:upload:done', `uri=${uploaded.file.uri}`);
    } catch (err) {
      const classified = classifyGeminiError(err);
      logFailure(`[Gemini 업로드 실패] ${classified.error}`, { phase: 'gemini_upload', detail: classified.detail });
      return NextResponse.json(
        { ...classified, error: `[Gemini 업로드 실패] ${classified.error}` },
        { status: 502 },
      );
    }

    // --- Generate translation via Gemini ---
    logger.log('gemini:generate', `model=${selectedModel}`);
    const genAI = new GoogleGenerativeAI(apiKey);
    const geminiModel = genAI.getGenerativeModel({
      model: selectedModel,
      generationConfig: { responseMimeType: 'application/json' },
    });

    let result;
    try {
      result = await geminiModel.generateContent([
        { fileData: { mimeType: uploaded.file.mimeType, fileUri: uploaded.file.uri } },
        { text: TRANSLATION_PROMPT },
      ]);
      logger.log('gemini:generate:done', `chars=${result.response.text().length}`);
    } catch (err) {
      const classified = classifyGeminiError(err);
      logFailure(`[번역 생성 실패] ${classified.error}`, { phase: 'gemini_generate', detail: classified.detail });
      return NextResponse.json(
        { ...classified, error: `[번역 생성 실패] ${classified.error}` },
        { status: 502 },
      );
    }

    // --- Parse JSON response ---
    const responseText = result.response.text().trim();

    // Safety fallback: strip markdown code blocks if present
    const codeBlock = responseText.match(/```(?:json)?\s*([\s\S]*?)```/);
    const jsonStr = codeBlock ? codeBlock[1] : responseText;
    const arrayMatch = jsonStr.match(/\[[\s\S]*\]/);

    if (!arrayMatch) {
      logFailure('no JSON array in response', { phase: 'parse', responseSample: responseText.slice(0, 300) });
      return NextResponse.json({
        error: '번역 응답을 파싱할 수 없습니다.',
        detail: `응답 앞부분: ${responseText.slice(0, 120)}`,
      }, { status: 500 });
    }

    // Two-pass parse: strict JSON.parse first, then json-repair as fallback
    // for unescaped characters that Gemini occasionally produces
    let parsed: { en: string; ko: string }[];
    try {
      parsed = JSON.parse(arrayMatch[0]);
    } catch {
      logger.warn('translate:parse', 'strict parse failed, attempting repair');
      try {
        parsed = JSON.parse(repairJsonString(arrayMatch[0]));
      } catch (repairErr) {
        logFailure(`JSON repair failed: ${repairErr}`, { phase: 'parse', responseSample: responseText.slice(0, 300) });
        return NextResponse.json({
          error: '번역 응답을 파싱할 수 없습니다. (JSON 형식 오류)',
          detail: `${repairErr}`,
        }, { status: 500 });
      }
    }

    // Strip unwanted prefixes that Gemini occasionally inserts
    const translations = parsed.map((item) => ({
      en: item.en.replace(PREFIX_PATTERN, '').trim(),
      ko: item.ko.replace(PREFIX_PATTERN, '').trim(),
    }));

    logger.log('translate:done', `paragraphs=${translations.length}`);

    opsLog('info', 'translate:success', 'translation request succeeded', {
      event: 'translate_request_succeeded', requestId,
      fileName: reqFileName, fileSize: reqFileSize, pageCount: reqPageCount,
      model: reqModel, durationMs: Date.now() - startTime,
      paragraphCount: translations.length,
    });

    return NextResponse.json({ results: translations });
  } catch (err) {
    console.error('[translate:fatal]', err);
    logFailure(err instanceof Error ? err.message : String(err), { phase: 'unknown' });
    return NextResponse.json(classifyGeminiError(err), { status: 500 });
  } finally {
    if (tmpPath) {
      try { unlinkSync(tmpPath); } catch { /* already cleaned or never written */ }
    }
  }
}
