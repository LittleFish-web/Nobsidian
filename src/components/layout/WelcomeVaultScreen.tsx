import { FolderOpen, Moon, Sparkles, Sun } from 'lucide-react';
import { useThemeStore } from '../../store/useThemeStore';
import { useVaultStore } from '../../store/useVaultStore';

export function WelcomeVaultScreen() {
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
            <span>Light</span>
          </>
        ) : (
          <>
            <Moon className="h-3.5 w-3.5 text-indigo-500" />
            <span>Dark</span>
          </>
        )}
      </button>

      <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
          <Sparkles className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
          Selamat datang di Nobsidian
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
          Ruang kerja lokal mandiri bergaya Notion + Obsidian. Pilih folder lokal di
          komputer Anda untuk dijadikan Vault catatan, PDF, gambar, dan graf pengetahuan.
        </p>

        {error && (
          <div className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={loading}
          onClick={() => void selectVault()}
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          <FolderOpen className="h-4 w-4" />
          <span>{loading ? 'Membuka...' : 'Pilih Folder Vault'}</span>
        </button>

        <p className="mt-4 text-xs text-[var(--text-muted)]">
          Seluruh file disimpan langsung di folder lokal Anda dalam format terbuka.
        </p>
      </div>
    </div>
  );
}
