import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useTranslation } from '../../store/useLanguageStore';
import { useUiStore } from '../../store/useUiStore';

export function PromptModal() {
  const { t } = useTranslation();
  const promptModal = useUiStore((s) => s.promptModal);
  const closePrompt = useUiStore((s) => s.closePrompt);

  const [value, setValue] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (promptModal) {
      setValue(promptModal.initialValue ?? '');
      setSubmitting(false);
    }
  }, [promptModal]);

  if (!promptModal) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (promptModal.mode === 'input' && !value.trim()) return;
    setSubmitting(true);
    try {
      await promptModal.onConfirm(value.trim());
      closePrompt();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closePrompt();
      }}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full max-w-md rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {promptModal.title}
            </h2>
            {promptModal.description && (
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {promptModal.description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={closePrompt}
            className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {promptModal.mode === 'input' && (
          <input
            autoFocus
            type="text"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={promptModal.placeholder}
            className="mt-4 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-primary)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
          />
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={closePrompt}
            className="rounded-none border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
          >
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            disabled={submitting || (promptModal.mode === 'input' && !value.trim())}
            className={`rounded-none px-3.5 py-1.5 text-xs font-medium text-white transition-opacity disabled:opacity-50 ${
              promptModal.danger
                ? 'bg-rose-600 hover:bg-rose-500'
                : 'bg-[var(--accent)] hover:opacity-90'
            }`}
          >
            {submitting
              ? t('common.processing')
              : promptModal.confirmLabel || t('common.ok')}
          </button>
        </div>
      </form>
    </div>
  );
}
