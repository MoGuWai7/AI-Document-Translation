/**
 * Drag-and-drop file upload zone.
 * Supports click-to-browse and drag-and-drop with visual hover feedback.
 * Fully keyboard-accessible (Enter/Space triggers file dialog).
 */

import { MAX_PDF_SIZE_MB } from '@/app/lib/constants';

interface DropZoneProps {
  isDragging: boolean;
  onDrop: (e: React.DragEvent) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  onClick: () => void;
}

/** Full-width drop target for PDF file selection */
export function DropZone({ isDragging, onDrop, onDragOver, onDragLeave, onClick }: DropZoneProps) {
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="PDF 파일 선택 또는 드래그 앤 드롭"
      className={`relative border-2 border-dashed rounded-xl transition-all cursor-pointer group
        ${isDragging
          ? 'border-indigo-400 bg-indigo-50/50'
          : 'border-slate-200 hover:border-indigo-300 hover:bg-slate-50/80'}`}
      onClick={onClick}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } }}
      onDrop={onDrop}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
    >
      <div className="py-14 flex flex-col items-center gap-4">
        <div className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-colors
          ${isDragging ? 'bg-indigo-100' : 'bg-slate-100 group-hover:bg-indigo-50'}`}>
          <svg
            className={`w-7 h-7 transition-colors
              ${isDragging ? 'text-indigo-500' : 'text-slate-400 group-hover:text-indigo-400'}`}
            fill="none" stroke="currentColor" viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
              d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
            />
          </svg>
        </div>
        <div className="text-center space-y-1">
          <p className="text-sm text-slate-600">
            <span className="font-semibold text-indigo-600">파일을 선택</span>하거나 여기에 드래그하세요
          </p>
          <p className="text-xs text-slate-400">PDF 파일만 지원 · 최대 {MAX_PDF_SIZE_MB}MB</p>
        </div>
      </div>
    </div>
  );
}
