/**
 * Inline error banner with optional technical detail.
 * Detail text is truncated at 200 chars and rendered in monospace
 * to help distinguish user-facing messages from raw error output.
 * Uses role="alert" for immediate screen reader announcement.
 */

interface ErrorAlertProps {
  message: string;
  detail?: string;
}

/** Styled error banner with optional monospace detail section */
export function ErrorAlert({ message, detail }: ErrorAlertProps) {
  return (
    <div role="alert" className="fade-in flex items-start gap-3 px-4 py-4 bg-red-50 border border-red-200 rounded-xl">
      <div className="w-5 h-5 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0 mt-0.5">
        <svg className="w-3 h-3 text-red-500" fill="currentColor" viewBox="0 0 20 20">
          <path
            fillRule="evenodd"
            d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
            clipRule="evenodd"
          />
        </svg>
      </div>
      <div className="space-y-1.5 min-w-0">
        <p className="text-sm font-medium text-red-700">{message}</p>
        {detail && (
          <p className="text-xs text-red-400 font-mono break-all leading-relaxed bg-red-100/60 px-2.5 py-1.5 rounded-lg">
            {detail.length > 200 ? `${detail.slice(0, 200)}…` : detail}
          </p>
        )}
      </div>
    </div>
  );
}
