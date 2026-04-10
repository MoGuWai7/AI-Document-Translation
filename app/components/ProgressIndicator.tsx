/**
 * Multi-stage progress indicator with step labels.
 * Provides visual feedback during long-running Gemini API calls
 * where actual server-side progress is unknown (simulated stages).
 * Includes ARIA progressbar attributes for screen reader support.
 */

interface ProgressIndicatorProps {
  progress: number;
  label: string;
}

const STEPS = ['전송', '분석', '번역', '완료'] as const;
const THRESHOLDS = [0, 35, 55, 100];

/** Animated multi-stage progress bar with labeled step indicators */
export function ProgressIndicator({ progress, label }: ProgressIndicatorProps) {
  return (
    <div className="space-y-2.5 fade-in pt-1">
      <div className="flex items-center justify-between">
        <span className="text-xs text-slate-500 font-medium">{label}</span>
        <span className="text-xs font-semibold text-indigo-500">{progress}%</span>
      </div>

      <div
        className="h-1.5 bg-slate-100 rounded-full overflow-hidden"
        role="progressbar"
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
      >
        <div
          className="h-full rounded-full progress-shimmer transition-all duration-700 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="flex gap-1.5 pt-0.5">
        {STEPS.map((step, i) => {
          const active = progress >= THRESHOLDS[i];
          return (
            <div key={step} className="flex items-center gap-1.5 flex-1">
              <div className={`w-1.5 h-1.5 rounded-full transition-colors duration-500
                ${active ? 'bg-indigo-500' : 'bg-slate-200'}`} />
              <span className={`text-[10px] font-medium transition-colors duration-500
                ${active ? 'text-indigo-500' : 'text-slate-300'}`}>{step}</span>
              {i < STEPS.length - 1 && (
                <div className={`flex-1 h-px transition-colors duration-500
                  ${progress > THRESHOLDS[i + 1] ? 'bg-indigo-200' : 'bg-slate-100'}`} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
