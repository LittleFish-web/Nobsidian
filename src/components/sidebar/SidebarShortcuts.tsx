import { useState } from 'react';
import { ChevronRight, Keyboard } from 'lucide-react';
import type { TranslationKey } from '../../i18n/translations';
import { useTranslation } from '../../store/useLanguageStore';

const SHORTCUTS_OPEN_STORAGE_KEY = 'nobsidian-sidebar-shortcuts-open';

function loadShortcutsOpen(): boolean {
  try {
    return localStorage.getItem(SHORTCUTS_OPEN_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

interface ShortcutEntry {
  labelKey: TranslationKey;
  keys?: string;
  keysKey?: TranslationKey;
}

const VERIFIED_SHORTCUTS: ShortcutEntry[] = [
  { labelKey: 'shortcuts.commandPalette', keys: 'Ctrl + K' },
  { labelKey: 'shortcuts.search', keys: 'Ctrl + F' },
  { labelKey: 'shortcuts.toggleSidebar', keys: 'Ctrl + \\' },
  { labelKey: 'shortcuts.toggleSplit', keys: 'Ctrl + Shift + \\' },
  { labelKey: 'shortcuts.focusMode', keys: 'Ctrl + Shift + Z' },
  { labelKey: 'shortcuts.quickCapture', keys: 'Ctrl + Shift + Space' },
  { labelKey: 'shortcuts.saveNote', keys: 'Ctrl + S' },
  { labelKey: 'shortcuts.slashMenu', keys: '/' },
  { labelKey: 'shortcuts.mathLatex', keys: 'Alt + = / $...$' },
  { labelKey: 'shortcuts.pdfZoom', keys: 'Ctrl + Scroll' },
  { labelKey: 'shortcuts.openSplitClick', keysKey: 'shortcuts.ctrlClickKey' },
  { labelKey: 'shortcuts.trashFile', keysKey: 'shortcuts.middleClickKey' },
];

export function SidebarShortcuts() {
  const { t } = useTranslation();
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
        aria-label={t('shortcuts.header')}
        title={t('shortcuts.toggleTooltip')}
        className="flex w-full items-center justify-between px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
      >
        <span className="flex items-center gap-1.5">
          <Keyboard className="h-3.5 w-3.5 text-[var(--accent)]" />
          <span>{t('shortcuts.header')}</span>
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
              {VERIFIED_SHORTCUTS.map((item) => {
                const label = t(item.labelKey);
                const keys = item.keysKey ? t(item.keysKey) : item.keys || '';
                return (
                  <div
                    key={item.labelKey}
                    className="flex items-center justify-between gap-2 py-0.5 text-[11px]"
                  >
                    <span className="truncate text-[var(--text-secondary)]">
                      {label}
                    </span>
                    <kbd className="shrink-0 rounded-none border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-primary)]">
                      {keys}
                    </kbd>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
