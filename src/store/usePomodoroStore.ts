import { create } from 'zustand';
import { tGlobal } from './useLanguageStore';
import { useUiStore } from './useUiStore';

export type PomodoroPhase = 'focus' | 'break';

export interface PomodoroSettings {
  focusMinutes: number;
  breakMinutes: number;
  soundEnabled: boolean;
}

const STORAGE_KEY = 'nobsidian-pomodoro-settings';

function loadPomodoroSettings(): PomodoroSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PomodoroSettings>;
      const focusMinutes =
        typeof parsed.focusMinutes === 'number' && parsed.focusMinutes >= 1
          ? Math.min(180, Math.round(parsed.focusMinutes))
          : 25;
      const breakMinutes =
        typeof parsed.breakMinutes === 'number' && parsed.breakMinutes >= 1
          ? Math.min(60, Math.round(parsed.breakMinutes))
          : 5;
      const soundEnabled =
        typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true;
      return { focusMinutes, breakMinutes, soundEnabled };
    }
  } catch {
    // Ignore storage errors
  }
  return { focusMinutes: 25, breakMinutes: 5, soundEnabled: true };
}

function savePomodoroSettings(settings: PomodoroSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

function playGentleChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [587.33, 880]; // D5 -> A5 gentle two-tone chime

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.16);

      gain.gain.setValueAtTime(0.001, now + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.16 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.16 + 0.45);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.16);
      osc.stop(now + idx * 0.16 + 0.48);
    });

    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 1200);
  } catch {
    // Ignore audio context errors
  }
}

interface PomodoroState {
  settings: PomodoroSettings;
  phase: PomodoroPhase;
  secondsLeft: number;
  running: boolean;

  toggleRunning: () => void;
  reset: () => void;
  skipPhase: () => void;
  tick: () => void;
  updateSettings: (partial: Partial<PomodoroSettings>) => void;
}

const initialSettings = loadPomodoroSettings();

function finishSessionTransition(
  completedPhase: PomodoroPhase,
  settings: PomodoroSettings,
): { phase: PomodoroPhase; secondsLeft: number; running: boolean } {
  if (settings.soundEnabled) {
    playGentleChime();
  }

  const nextPhase: PomodoroPhase = completedPhase === 'focus' ? 'break' : 'focus';
  const title =
    completedPhase === 'focus'
      ? tGlobal('pomodoro.focusDoneTitle')
      : tGlobal('pomodoro.breakDoneTitle');
  const body =
    completedPhase === 'focus'
      ? tGlobal('pomodoro.focusDoneBody', { minutes: settings.breakMinutes })
      : tGlobal('pomodoro.breakDoneBody', { minutes: settings.focusMinutes });

  void window.nobsidian.notify(title, body).catch(() => {});
  useUiStore.getState().showToast(`${title} ${body}`, 'info');

  return {
    phase: nextPhase,
    secondsLeft:
      (nextPhase === 'focus' ? settings.focusMinutes : settings.breakMinutes) * 60,
    running: false,
  };
}

export const usePomodoroStore = create<PomodoroState>((set, get) => ({
  settings: initialSettings,
  phase: 'focus',
  secondsLeft: initialSettings.focusMinutes * 60,
  running: false,

  toggleRunning: () => set((s) => ({ running: !s.running })),

  reset: () =>
    set((s) => ({
      running: false,
      secondsLeft:
        (s.phase === 'focus'
          ? s.settings.focusMinutes
          : s.settings.breakMinutes) * 60,
    })),

  skipPhase: () => {
    const { phase, settings } = get();
    set(finishSessionTransition(phase, settings));
  },

  tick: () => {
    const { running, secondsLeft, phase, settings } = get();
    if (!running) return;
    if (secondsLeft > 1) {
      set({ secondsLeft: secondsLeft - 1 });
      return;
    }
    set(finishSessionTransition(phase, settings));
  },

  updateSettings: (partial) =>
    set((s) => {
      const next: PomodoroSettings = {
        focusMinutes:
          typeof partial.focusMinutes === 'number'
            ? Math.min(180, Math.max(1, Math.round(partial.focusMinutes)))
            : s.settings.focusMinutes,
        breakMinutes:
          typeof partial.breakMinutes === 'number'
            ? Math.min(60, Math.max(1, Math.round(partial.breakMinutes)))
            : s.settings.breakMinutes,
        soundEnabled:
          typeof partial.soundEnabled === 'boolean'
            ? partial.soundEnabled
            : s.settings.soundEnabled,
      };
      savePomodoroSettings(next);

      const shouldUpdateRemaining =
        !s.running &&
        ((s.phase === 'focus' && partial.focusMinutes !== undefined) ||
          (s.phase === 'break' && partial.breakMinutes !== undefined));

      return {
        settings: next,
        ...(shouldUpdateRemaining
          ? {
              secondsLeft:
                (s.phase === 'focus' ? next.focusMinutes : next.breakMinutes) * 60,
            }
          : {}),
      };
    }),
}));
