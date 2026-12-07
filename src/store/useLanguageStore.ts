import { create } from 'zustand';
import {
  type AppLanguage,
  translate,
  type TranslationKey,
} from '../i18n/translations';

const LANGUAGE_STORAGE_KEY = 'nobsidian-language';

function applyDomLanguage(lang: AppLanguage): void {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang;
  }
}

function loadInitialLanguage(): AppLanguage {
  try {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (saved === 'en' || saved === 'id') {
      applyDomLanguage(saved);
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  applyDomLanguage('id');
  return 'id';
}

function persistLocalLanguage(lang: AppLanguage): void {
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // Ignore storage errors
  }
}

interface LanguageState {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  toggleLanguage: () => AppLanguage;
  applyExternalLanguage: (lang: AppLanguage) => void;
}

export const useLanguageStore = create<LanguageState>((set, get) => ({
  language: loadInitialLanguage(),

  setLanguage: (lang) => {
    persistLocalLanguage(lang);
    applyDomLanguage(lang);
    set({ language: lang });
    if (typeof window !== 'undefined' && window.nobsidian?.setLanguage) {
      void window.nobsidian.setLanguage(lang).catch(() => {});
    }
  },

  toggleLanguage: () => {
    const next: AppLanguage = get().language === 'id' ? 'en' : 'id';
    get().setLanguage(next);
    return next;
  },

  applyExternalLanguage: (lang) => {
    persistLocalLanguage(lang);
    applyDomLanguage(lang);
    if (get().language !== lang) {
      set({ language: lang });
    }
  },
}));

export function tGlobal(
  key: TranslationKey,
  params?: Record<string, string | number>,
): string {
  const lang = useLanguageStore.getState().language;
  return translate(lang, key, params);
}

export function useTranslation() {
  const lang = useLanguageStore((s) => s.language);
  const setLanguage = useLanguageStore((s) => s.setLanguage);
  const toggleLanguage = useLanguageStore((s) => s.toggleLanguage);

  const t = (
    key: TranslationKey,
    params?: Record<string, string | number>,
  ): string => translate(lang, key, params);

  return { t, lang, setLanguage, toggleLanguage };
}

let syncInitialized = false;

export function initLanguageSync(): () => void {
  if (typeof window === 'undefined') return () => {};
  const api = window.nobsidian;

  if (!syncInitialized && api?.getLanguage) {
    syncInitialized = true;
    void api
      .getLanguage()
      .then((mainLang) => {
        // Sync initial preference consistently across Main & renderer
        const local = localStorage.getItem(LANGUAGE_STORAGE_KEY);
        if (local === 'id' || local === 'en') {
          if (mainLang !== local && api.setLanguage) {
            void api.setLanguage(local).catch(() => {});
          }
          useLanguageStore.getState().applyExternalLanguage(local);
        } else if (mainLang === 'id' || mainLang === 'en') {
          useLanguageStore.getState().applyExternalLanguage(mainLang);
        }
      })
      .catch(() => {});
  }

  const unsubIpc = api?.onLanguageChanged
    ? api.onLanguageChanged((nextLang) => {
        if (nextLang === 'id' || nextLang === 'en') {
          useLanguageStore.getState().applyExternalLanguage(nextLang);
        }
      })
    : () => {};

  const onStorage = (e: StorageEvent) => {
    if (
      e.key === LANGUAGE_STORAGE_KEY &&
      (e.newValue === 'id' || e.newValue === 'en')
    ) {
      useLanguageStore.getState().applyExternalLanguage(e.newValue);
    }
  };
  window.addEventListener('storage', onStorage);

  return () => {
    unsubIpc();
    window.removeEventListener('storage', onStorage);
  };
}
