/**
 * Global error boundary — catches unhandled runtime errors at the route level.
 * Logs the error for debugging and provides a user-friendly recovery UI
 * with a retry action that re-renders the failed route segment.
 */

'use client';

import { useEffect } from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[error-boundary]', error);
  }, [error]);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-8">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 max-w-md text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center mx-auto">
          <svg className="w-6 h-6 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
        </div>
        <h2 className="text-lg font-semibold text-slate-800">예기치 않은 오류가 발생했습니다</h2>
        <p className="text-sm text-slate-500">
          문제가 지속되면 페이지를 새로고침하거나 관리자에게 문의해 주세요.
        </p>
        <button
          onClick={reset}
          className="inline-flex items-center gap-2 px-5 py-2.5
            bg-indigo-600 text-white text-sm font-medium rounded-xl
            hover:bg-indigo-700 active:scale-[0.98] transition-all"
        >
          다시 시도
        </button>
      </div>
    </div>
  );
}
