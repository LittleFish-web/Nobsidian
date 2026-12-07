import { useEffect, useRef, useState } from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useTranslation } from '../../store/useLanguageStore';
import { usePomodoroStore } from '../../store/usePomodoroStore';

export function PomodoroWidget() {
  const { t } = useTranslation();
  const settings = usePomodoroStore((s) => s.settings);
  const phase = usePomodoroStore((s) => s.phase);
  const secondsLeft = usePomodoroStore((s) => s.secondsLeft);
  const running = usePomodoroStore((s) => s.running);
  const toggleRunning = usePomodoroStore((s) => s.toggleRunning);
  const reset = usePomodoroStore((s) => s.reset);
  const skipPhase = usePomodoroStore((s) => s.skipPhase);
  const updateSettings = usePomodoroStore((s) => s.updateSettings);

  const [popoverOpen, setPopoverOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!popoverOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setPopoverOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPopoverOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [popoverOpen]);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  return (
    <div ref={rootRef} className="relative flex items-center">
      <div
        className={`flex items-center gap-1 rounded-none border px-1.5 py-0.5 text-xs ${
          running
            ? phase === 'focus'
              ? 'border-[var(--accent)]/60 bg-[var(--accent-soft)]'
              : 'border-emerald-500/50 bg-emerald-500/10'
            : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]'
        }`}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setPopoverOpen((v) => !v);
          }}
          title={t('pomodoro.settingsTooltip')}
          className="flex items-center gap-1 px-1 py-0.5 text-[11px] font-medium text-[var(--text-primary)] hover:opacity-80"
        >
          <Timer
            className={`h-3 w-3 ${
              phase === 'focus' ? 'text-[var(--accent)]' : 'text-emerald-500'
            }`}
          />
          <span className="hidden lg:inline text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
            {phase === 'focus' ? t('pomodoro.focusShort') : t('pomodoro.breakShort')}
          </span>
          <span className="font-mono font-semibold tabular-nums">{formatted}</span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleRunning();
          }}
          title={running ? t('pomodoro.pauseTooltip') : t('pomodoro.startTooltip')}
          className="rounded-none p-0.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
        >
          {running ? (
            <Pause className="h-3 w-3" />
          ) : (
            <Play className="h-3 w-3" />
          )}
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            reset();
          }}
          title={t('pomodoro.resetTooltip')}
          className="rounded-none p-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
        >
          <RotateCcw className="h-3 w-3" />
        </button>
      </div>

      {popoverOpen && (
        <div
          onMouseDown={(e) => e.stopPropagation()}
          className="nobsidian-animate-pop absolute right-0 top-full z-50 mt-1.5 w-60 rounded-none border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs shadow-xl"
        >
          <div className="mb-2.5 flex items-center justify-between border-b border-[var(--border-subtle)] pb-1.5">
            <span className="font-semibold text-[var(--text-primary)]">
              {t('pomodoro.title')}
            </span>
            <span
              className={`px-1.5 py-0.5 text-[10px] font-medium ${
                phase === 'focus'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'bg-emerald-500/15 text-emerald-500'
              }`}
            >
              {phase === 'focus'
                ? t('pomodoro.focusSession')
                : t('pomodoro.breakSession')}
            </span>
          </div>

          <div className="space-y-2.5">
            <label className="flex items-center justify-between gap-2 text-[var(--text-secondary)]">
              <span>{t('pomodoro.focusDuration')}</span>
              <input
                type="number"
                min={1}
                max={180}
                value={settings.focusMinutes}
                onChange={(e) =>
                  updateSettings({ focusMinutes: Number(e.target.value) || 1 })
                }
                className="w-16 select-text rounded-none border border-[var(--border-strong)] bg-[var(--bg-primary)] px-2 py-0.5 text-right font-mono text-xs text-[var(--text-primary)] caret-[var(--accent)] outline-none focus:border-[var(--accent)]"
              />
            </label>

            <label className="flex items-center justify-between gap-2 text-[var(--text-secondary)]">
              <span>{t('pomodoro.breakDuration')}</span>
              <input
                type="number"
                min={1}
                max={60}
                value={settings.breakMinutes}
                onChange={(e) =>
                  updateSettings({ breakMinutes: Number(e.target.value) || 1 })
                }
                className="w-16 select-text rounded-none border border-[var(--border-strong)] bg-[var(--bg-primary)] px-2 py-0.5 text-right font-mono text-xs text-[var(--text-primary)] caret-[var(--accent)] outline-none focus:border-[var(--accent)]"
              />
            </label>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() =>
                  updateSettings({ soundEnabled: !settings.soundEnabled })
                }
                className="inline-flex items-center gap-1.5 rounded-none border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2 py-1 text-[11px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
              >
                {settings.soundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                )}
                <span>
                  {settings.soundEnabled
                    ? t('pomodoro.soundOn')
                    : t('pomodoro.soundOff')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  skipPhase();
                  setPopoverOpen(false);
                }}
                title={t('pomodoro.skipTooltip')}
                className="inline-flex items-center gap-1 rounded-none border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2 py-1 text-[11px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
              >
                <SkipForward className="h-3 w-3" />
                <span>{t('pomodoro.skip')}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
