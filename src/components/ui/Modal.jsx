import { X } from 'lucide-react';

export default function Modal({ open, onClose, title, children, width = 'max-w-lg' }) {
  if (!open) return null;
  return (
    // On phones the sheet starts near the top and can use the full height;
    // from sm: up it floats with the original inset. `max-h`/`overflow` keep
    // long forms scrollable instead of overflowing off-screen.
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-2 pt-4 backdrop-blur-[2px] sm:p-4 sm:pt-20">
      <div
        className={`card card-flush my-auto w-full ${width} animate-scale-in flex max-h-[calc(100dvh-2rem)] flex-col overflow-hidden bg-white shadow-2xl ring-1 ring-slate-900/5 sm:max-h-[calc(100dvh-6rem)]`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/60 px-4 py-3 sm:px-6 sm:py-4">
          <h3 className="min-w-0 truncate text-[15.5px] font-semibold tracking-tight text-slate-900">{title}</h3>
          <button onClick={onClose} className="shrink-0 rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700">
            <X size={18} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">{children}</div>
      </div>
    </div>
  );
}
