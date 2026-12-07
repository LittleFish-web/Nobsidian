import { useState } from 'react';
import { ChevronRight, Keyboard } from 'lucide-react';

const SHORTCUTS_OPEN_STORAGE_KEY = 'nobsidian-sidebar-shortcuts-open';

function loadShortcutsOpen(): boolean {
  try {
    return localStorage.getItem(SHORTCUTS_OPEN_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

interface ShortcutEntry {
  label: string;
  keys: string;
}

const VERIFIED_SHORTCUTS: ShortcutEntry[] = [
  { label: 'Command Palette', keys: 'Ctrl + K' },
  { label: 'Cari (Vault / Catatan)', keys: 'Ctrl + F' },
  { label: 'Toggle Sidebar Kiri', keys: 'Ctrl + \\' },
  { label: 'Toggle Split View', keys: 'Ctrl + Shift + \\' },
  { label: 'Focus Mode', keys: 'Ctrl + Shift + Z' },
  { label: 'Quick Capture (Global)', keys: 'Ctrl + Shift + Space' },
  { label: 'Simpan Catatan', keys: 'Ctrl + S' },
  { label: 'Menu Blok (Slash)', keys: '/' },
  { label: 'Rumus LaTeX', keys: 'Alt + = / $...$' },
  { label: 'Zoom PDF', keys: 'Ctrl + Scroll' },
  { label: 'Buka di Split View', keys: 'Ctrl + Klik' },
  { label: 'Hapus File (Sidebar)', keys: 'Middle Click' },
];

export function SidebarShortcuts() {
  const [open, setOpen] = useState<boolean>(loadShortcutsOpen);

  const toggle = () => {
    setOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SHORTCUTS_OPEN_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  return (
    <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-label="List Shortcut"
        title="Buka / tutup List Shortcut"
        className="flex w-full items-center justify-between px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
      >
        <span className="flex items-center gap-1.5">
          <Keyboard className="h-3.5 w-3.5 text-[var(--accent)]" />
          <span>List Shortcut</span>
        </span>
        <ChevronRight
          className={`h-3.5 w-3.5 transition-transform duration-200 ${
            open ? 'rotate-90' : ''
          }`}
        />
      </button>

      <div
        className="nobsidian-collapsible"
        data-open={open ? 'true' : 'false'}
        aria-hidden={!open}
      >
        <div className="nobsidian-collapsible-inner">
          <div className="max-h-48 overflow-y-auto border-t border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 px-2.5 py-1.5">
            <div className="space-y-1">
              {VERIFIED_SHORTCUTS.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-2 py-0.5 text-[11px]"
                >
                  <span className="truncate text-[var(--text-secondary)]">
                    {item.label}
                  </span>
                  <kbd className="shrink-0 rounded-none border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-primary)]">
                    {item.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
