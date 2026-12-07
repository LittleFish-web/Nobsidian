import { FolderOpen, Moon, Sun } from 'lucide-react';
import { useTranslation } from '../../store/useLanguageStore';
import { useThemeStore } from '../../store/useThemeStore';
import { useVaultStore } from '../../store/useVaultStore';

export function WelcomeVaultScreen() {
  const { t } = useTranslation();
  const selectVault = useVaultStore((s) => s.selectVault);
  const loading = useVaultStore((s) => s.loading);
  const error = useVaultStore((s) => s.error);
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);

  return (
    <div className="relative flex h-full w-full items-center justify-center bg-[var(--bg-primary)] px-6">
      <button
        type="button"
        onClick={toggleTheme}
        className="absolute right-6 top-6 flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      >
        {theme === 'dark' ? (
          <>
            <Sun className="h-3.5 w-3.5 text-amber-400" />
            <span>{t('welcome.light')}</span>
          </>
        ) : (
          <>
            <Moon className="h-3.5 w-3.5 text-indigo-500" />
            <span>{t('welcome.dark')}</span>
          </>
        )}
      </button>

      <div className="w-full max-w-md rounded-none border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-8 text-center shadow-sm">
        <img
          src="./icon.svg"
          alt="Nobsidian"
          className="mx-auto mb-4 h-12 w-12 rounded-none border border-[var(--border-subtle)]"
        />
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
          {t('welcome.title')}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
          {t('welcome.subtitle')}
        </p>

        {error && (
          <div className="mt-4 rounded-none border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={loading}
          onClick={() => void selectVault()}
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-none bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          <FolderOpen className="h-4 w-4" />
          <span>{loading ? t('welcome.opening') : t('welcome.chooseVault')}</span>
        </button>

        <p className="mt-4 text-xs text-[var(--text-muted)]">
          {t('welcome.footerNote')}
        </p>
      </div>
    </div>
  );
}
