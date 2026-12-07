import { useEffect, useRef, useState } from 'react';
import { CalendarDays, Inbox, Loader2, Send, X, Zap } from 'lucide-react';
import { useThemeStore } from '../../store/useThemeStore';
import { initLanguageSync, tGlobal, useTranslation } from '../../store/useLanguageStore';

export function QuickCaptureWindow() {
  useThemeStore((s) => s.theme);
  const { t } = useTranslation();

  useEffect(() => initLanguageSync(), []);

  const [text, setText] = useState('');
  const [target, setTarget] = useState<'daily' | 'inbox'>('daily');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const focusInput = () => {
      setTimeout(() => {
        textareaRef.current?.focus();
      }, 20);
    };
    focusInput();
    window.addEventListener('focus', focusInput);
    return () => window.removeEventListener('focus', focusInput);
  }, []);

  const handleClose = () => {
    setError(null);
    void window.nobsidian.quickCapture.close();
  };

  const handleSave = async () => {
    const clean = text.trim();
    if (!clean || saving) return;
    setSaving(true);
    setError(null);
    try {
      await window.nobsidian.quickCapture.save({ text: clean, target });
      setText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : tGlobal('quickCapture.error'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex h-full w-full flex-col rounded-none border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)]">
      {/* Draggable header */}
      <div className="nobsidian-drag-region flex shrink-0 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2">
        <div className="flex items-center gap-2 text-xs font-semibold">
          <Zap className="h-3.5 w-3.5 text-amber-500" />
          <span>{t('quickCapture.title')}</span>
        </div>

        <div className="nobsidian-no-drag flex items-center gap-1.5">
          <div className="flex items-center border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-0.5 rounded-none">
            <button
              type="button"
              onClick={() => setTarget('daily')}
              className={`flex items-center gap-1 rounded-none px-2 py-0.5 text-[11px] font-medium transition-colors ${
                target === 'daily'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <CalendarDays className="h-3 w-3" />
              <span>{t('quickCapture.dailyNote')}</span>
            </button>
            <button
              type="button"
              onClick={() => setTarget('inbox')}
              className={`flex items-center gap-1 rounded-none px-2 py-0.5 text-[11px] font-medium transition-colors ${
                target === 'inbox'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Inbox className="h-3 w-3" />
              <span>{t('quickCapture.inbox')}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleClose}
            title={t('common.closeEsc')}
            className="rounded-none p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Textarea */}
      <div className="min-h-0 flex-1 p-3">
        <textarea
          ref={textareaRef}
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              handleClose();
            } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
              e.preventDefault();
              void handleSave();
            }
          }}
          placeholder={t('quickCapture.placeholder')}
          className="h-full w-full resize-none select-text border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-2.5 text-sm leading-relaxed text-[var(--text-primary)] caret-[var(--accent)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] rounded-none"
        />
      </div>

      {error && (
        <div className="px-3 pb-1 text-[11px] text-rose-500">{error}</div>
      )}

      {/* Footer */}
      <div className="flex shrink-0 items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-[11px] text-[var(--text-muted)]">
        <span>{t('quickCapture.hint')}</span>
        <button
          type="button"
          disabled={!text.trim() || saving}
          onClick={() => void handleSave()}
          className="inline-flex items-center gap-1.5 rounded-none bg-[var(--accent)] px-3 py-1 text-xs font-medium text-white hover:opacity-90 disabled:opacity-45"
        >
          {saving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Send className="h-3.5 w-3.5" />
          )}
          <span>{t('quickCapture.save')}</span>
        </button>
      </div>
    </div>
  );
}
