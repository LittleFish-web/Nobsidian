import { forwardRef, useEffect, useImperativeHandle, useState } from 'react';
import { FilePlus2, FileText } from 'lucide-react';
import { useTranslation } from '../../store/useLanguageStore';

export interface WikilinkSuggestionItem {
  target: string;
  label: string;
  path?: string;
  isCreate?: boolean;
}

export interface WikilinkListHandle {
  onKeyDown: (event: KeyboardEvent) => boolean;
}

interface WikilinkListProps {
  items: WikilinkSuggestionItem[];
  command: (item: WikilinkSuggestionItem) => void;
}

export const WikilinkList = forwardRef<WikilinkListHandle, WikilinkListProps>(
  ({ items, command }, ref) => {
    const { t } = useTranslation();
    const [selectedIndex, setSelectedIndex] = useState(0);

    useEffect(() => {
      setSelectedIndex(0);
    }, [items]);

    useImperativeHandle(ref, () => ({
      onKeyDown: (event: KeyboardEvent) => {
        if (event.key === 'ArrowUp') {
          setSelectedIndex((prev) =>
            items.length ? (prev - 1 + items.length) % items.length : 0,
          );
          return true;
        }
        if (event.key === 'ArrowDown') {
          setSelectedIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
          return true;
        }
        if (event.key === 'Enter' || event.key === 'Tab') {
          const item = items[selectedIndex];
          if (item) {
            command(item);
            return true;
          }
        }
        return false;
      },
    }));

    return (
      <div className="w-72 overflow-hidden rounded-none border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1.5 shadow-2xl">
        <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          {t('wikilink.header')}
        </div>
        <div className="max-h-60 overflow-y-auto space-y-0.5">
          {items.length === 0 ? (
            <div className="px-3 py-3 text-xs text-[var(--text-muted)]">
              {t('wikilink.empty')}
            </div>
          ) : (
            items.map((item, idx) => (
              <button
                key={`${item.target}-${idx}`}
                type="button"
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={() => command(item)}
                className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                  idx === selectedIndex
                    ? 'bg-[var(--bg-active)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                {item.isCreate ? (
                  <FilePlus2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                ) : (
                  <FileText className="h-3.5 w-3.5 shrink-0 text-sky-500" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium text-[var(--text-primary)]">
                    {item.isCreate
                      ? t('wikilink.createAndLink', { label: item.label })
                      : item.label}
                  </div>
                  {item.path && (
                    <div className="truncate text-[10px] text-[var(--text-muted)]">
                      {item.path}
                    </div>
                  )}
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    );
  },
);

WikilinkList.displayName = 'WikilinkList';
