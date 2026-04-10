/**
 * Side-by-side display of original and translated paragraphs.
 * Renders a two-column comparison grid with a DOCX download action
 * in the section header. Receives pre-validated translation pairs.
 */

import type { TranslationPair } from '@/app/lib/types';

interface TranslationResultsProps {
  results: TranslationPair[];
  onDownload: () => void;
}

/** Two-column comparison table of original and translated paragraphs */
export function TranslationResults({ results, onDownload }: TranslationResultsProps) {
  return (
    <div className="fade-in bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="px-8 py-5 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-slate-800">번역 결과</h2>
          <p className="text-xs text-slate-400 mt-0.5">총 {results.length}개 문단</p>
        </div>
        <button
          onClick={onDownload}
          className="inline-flex items-center gap-2 px-4 py-2
            bg-slate-900 text-white text-sm font-medium rounded-xl
            hover:bg-slate-700 active:scale-[0.98] transition-all shadow-sm"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
            />
          </svg>
          DOCX 다운로드
        </button>
      </div>

      <div className="divide-y divide-slate-100">
        {results.map((pair, i) => (
          <div key={i} className="grid grid-cols-2 hover:bg-slate-50/60 transition-colors">
            <div className="px-8 py-5">
              <p className="text-sm text-slate-600 leading-relaxed">{pair.en}</p>
            </div>
            <div className="px-8 py-5 border-l border-slate-100">
              <p className="text-sm text-slate-700 leading-relaxed">{pair.ko}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
