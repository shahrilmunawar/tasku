import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-20 lg:bottom-5 right-4 z-[70] flex flex-col gap-2.5 max-w-sm w-[calc(100%-2rem)] pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const iconWrap =
          toast.type === 'success'
            ? 'bg-teal-tint text-teal-fg border border-teal-border'
            : toast.type === 'error'
              ? 'bg-danger-tint text-danger-fg border border-danger-border'
              : 'bg-violet-tint text-violet-fg border border-violet-border';

        const icon =
          toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <Info className="w-4 h-4 shrink-0" />
          );

        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-start gap-3 bg-surface border border-line rounded-2xl shadow-lg px-4 py-3 text-sm animate-fadeIn"
          >
            <span className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${iconWrap}`}>
              {icon}
            </span>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-ink leading-snug">{toast.title}</p>
              {toast.description && (
                <p className="text-xs text-muted mt-0.5 leading-relaxed">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Tutup notifikasi"
              className="p-1.5 text-muted hover:text-ink hover:bg-surface-subtle rounded-lg transition-colors shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
