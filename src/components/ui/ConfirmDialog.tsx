import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';

export function ConfirmDialog() {
  const { confirmState, closeConfirm } = useApp();
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!confirmState.isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) closeConfirm();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [confirmState.isOpen, busy, closeConfirm]);

  if (!confirmState.isOpen) return null;

  const isDanger = confirmState.tone !== 'warning';

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await confirmState.onConfirm();
    } finally {
      setBusy(false);
      closeConfirm();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-overlay backdrop-blur-[3px] animate-fadeIn"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) closeConfirm();
      }}
    >
      <div className="w-full max-w-md bg-surface border border-line rounded-[20px] shadow-2xl p-6">
        <div className="flex items-start gap-4">
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border ${
              isDanger
                ? 'bg-danger-tint border-danger-border text-danger-fg'
                : 'bg-amber-tint border-amber-border text-amber-fg'
            }`}
          >
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h3
              id="confirm-title"
              className="text-base font-display font-bold text-ink tracking-tight"
            >
              {confirmState.title}
            </h3>
            <p className="text-sm text-muted mt-1.5 leading-relaxed">
              {confirmState.message}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 mt-6">
          <button
            type="button"
            onClick={closeConfirm}
            disabled={busy}
            className="tasku-btn-secondary min-h-[42px]"
          >
            {t('Batal', 'Cancel')}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={busy}
            className={
              isDanger
                ? 'tasku-btn-danger min-h-[42px]'
                : 'min-h-[42px] px-4 py-2 text-sm font-semibold rounded-xl bg-amber-brand hover:bg-amber-brand/90 text-[#263248] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60'
            }
          >
            {busy ? t('Memproses...', 'Processing...') : confirmState.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
