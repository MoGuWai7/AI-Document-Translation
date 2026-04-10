/**
 * Main application page — thin orchestrator for the translation workflow.
 *
 * Composes DropZone, ProgressIndicator, TranslationResults, and ErrorAlert
 * around the useDocumentTranslation hook. This component owns no business
 * logic; it maps hook state to UI and forwards user events back to the hook.
 */

'use client';

import { MAX_PDF_SIZE_MB, MODEL_OPTIONS } from '@/app/lib/constants';
import { formatFileSize } from '@/app/lib/format';
import { useDocumentTranslation } from '@/app/hooks/use-document-translation';
import { DropZone } from '@/app/components/DropZone';
import { ProgressIndicator } from '@/app/components/ProgressIndicator';
import { TranslationResults } from '@/app/components/TranslationResults';
import { ErrorAlert } from '@/app/components/ErrorAlert';

export default function Home() {
  const {
    file, status, results, error, errorDetail,
    model, setModel,
    isDragging, setIsDragging,
    progress, progressLabel,
    inputRef, isProcessing,
    applyFile, handleDrop, handleTranslate, handleDownload, resetAll,
  } = useDocumentTranslation();

  return (
    <div className="min-h-screen bg-slate-50">

      {/* Header */}
      <header className="bg-slate-900 border-b border-slate-800">
        <div className="max-w-4xl mx-auto px-8 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-400 to-violet-500 flex items-center justify-center">
              <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129" />
              </svg>
            </div>
            <span className="text-sm font-semibold text-white tracking-tight">PDF Translation</span>
            <span className="text-[10px] font-medium text-slate-500 bg-slate-800 border border-slate-700 px-2 py-0.5 rounded-full">
              Internal
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
            Gemini API 연결됨
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-8 py-10 space-y-5">

        {/* Upload card */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">

          {/* Card header */}
          <div className="px-8 py-5 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-800">문서 업로드</h2>
              <p className="text-xs text-slate-400 mt-0.5">영어 PDF를 업로드하면 AI가 한국어로 번역합니다</p>
            </div>
            {status === 'done' && (
              <span className="fade-in inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                번역 완료 · {results.length}개 문단
              </span>
            )}
          </div>

          <div className="p-8 space-y-5">

            {/* File selection area */}
            {!file ? (
              <DropZone
                isDragging={isDragging}
                onDrop={handleDrop}
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onClick={() => inputRef.current?.click()}
              />
            ) : (
              <div className="space-y-2 fade-in">
                {/* Selected file info */}
                <div className="flex items-center gap-3 px-4 py-3.5 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="w-9 h-9 rounded-lg bg-red-50 border border-red-100 flex items-center justify-center flex-shrink-0">
                    <svg className="w-4 h-4 text-red-400" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate">{file.name}</p>
                    <p className="text-xs text-slate-400">{formatFileSize(file.size)}</p>
                  </div>
                  {!isProcessing && (
                    <>
                      <button
                        onClick={() => inputRef.current?.click()}
                        title="파일 교체"
                        aria-label="파일 교체"
                        className="p-1.5 text-slate-400 hover:text-indigo-500 hover:bg-indigo-50 rounded-lg transition-colors"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                            d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1M8 7l4-4m0 0l4 4m-4-4v12" />
                        </svg>
                      </button>
                      <button
                        onClick={resetAll}
                        title="파일 제거"
                        aria-label="파일 제거"
                        className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </>
                  )}
                </div>

                {/* Secondary drop zone for file replacement */}
                {!isProcessing && (
                  <div
                    role="button"
                    tabIndex={0}
                    aria-label="다른 PDF 파일로 교체"
                    className={`border border-dashed rounded-lg px-4 py-2.5 text-center cursor-pointer transition-colors
                      ${isDragging ? 'border-indigo-300 bg-indigo-50/40' : 'border-slate-200 hover:border-slate-300'}`}
                    onClick={() => inputRef.current?.click()}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputRef.current?.click(); } }}
                    onDrop={handleDrop}
                    onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                    onDragLeave={() => setIsDragging(false)}
                  >
                    <p className="text-xs text-slate-400">
                      다른 파일로 교체하려면 <span className="text-indigo-500 font-medium">클릭</span>하거나 드래그하세요 · 최대 {MAX_PDF_SIZE_MB}MB
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Hidden file input */}
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) applyFile(f);
                e.target.value = '';
              }}
            />

            {/* Model selector */}
            <div className="flex items-center gap-3 pt-1">
              <label htmlFor="model-select" className="text-xs font-medium text-slate-500 whitespace-nowrap w-16">번역 모델</label>
              <select
                id="model-select"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                disabled={isProcessing}
                className="flex-1 text-sm text-slate-700 bg-white border border-slate-200 rounded-lg px-3 py-2
                  focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent
                  disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                {MODEL_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>{opt.label}</option>
                ))}
              </select>
            </div>

            {/* Progress indicator */}
            {isProcessing && (
              <ProgressIndicator progress={progress} label={progressLabel} />
            )}

            {/* Action buttons */}
            <div className="flex items-center gap-4 pt-1">
              <button
                onClick={handleTranslate}
                disabled={!file || isProcessing}
                className="inline-flex items-center gap-2 px-5 py-2.5
                  bg-indigo-600 text-white text-sm font-medium rounded-xl
                  hover:bg-indigo-700 active:scale-[0.98]
                  disabled:opacity-40 disabled:cursor-not-allowed
                  transition-all shadow-sm shadow-indigo-200"
              >
                {isProcessing ? (
                  <>
                    <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    번역 중...
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                        d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129" />
                    </svg>
                    번역 시작
                  </>
                )}
              </button>
              {status === 'done' && (
                <button
                  onClick={resetAll}
                  className="text-sm text-slate-400 hover:text-slate-600 transition-colors underline underline-offset-2"
                >
                  새 파일 번역하기
                </button>
              )}
            </div>

            {/* Error display */}
            {error && <ErrorAlert message={error} detail={errorDetail} />}
          </div>
        </div>

        {/* Translation results */}
        {status === 'done' && results.length > 0 && (
          <TranslationResults results={results} onDownload={handleDownload} />
        )}

        {/* Empty state */}
        {status === 'idle' && !file && !error && (
          <div className="text-center py-6">
            <p className="text-sm text-slate-400">PDF 파일을 업로드하면 번역 결과가 여기에 표시됩니다</p>
          </div>
        )}
      </div>
    </div>
  );
}
