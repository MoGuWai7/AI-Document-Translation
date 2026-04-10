/**
 * Route-level loading skeleton shown during page transitions.
 * Mirrors the main page layout structure (header + card) to minimize
 * perceived layout shift when the actual content renders.
 */

export default function Loading() {
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-slate-900 border-b border-slate-800">
        <div className="max-w-4xl mx-auto px-8 h-14 flex items-center">
          <div className="h-4 w-32 bg-slate-700 rounded animate-pulse" />
        </div>
      </header>
      <div className="max-w-4xl mx-auto px-8 py-10">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 space-y-6">
          <div className="h-5 w-24 bg-slate-200 rounded animate-pulse" />
          <div className="h-40 bg-slate-100 rounded-xl animate-pulse" />
          <div className="h-10 w-32 bg-slate-200 rounded-xl animate-pulse" />
        </div>
      </div>
    </div>
  );
}
