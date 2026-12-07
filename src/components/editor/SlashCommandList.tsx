import { forwardRef, useEffect, useImperativeHandle, useState } from 'react';
import type { Editor, Range } from '@tiptap/react';
import {
  CheckSquare,
  Code2,
  FileText,
  HardDrive,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  List,
  ListOrdered,
  Minus,
  Quote,
  Sigma,
  Table2,
  Type,
  Youtube,
} from 'lucide-react';
import { useTranslation } from '../../store/useLanguageStore';

export interface SlashCommandItem {
  id: string;
  title: string;
  description: string;
  keywords: string[];
  command: (ctx: { editor: Editor; range: Range }) => void;
}

function getSlashItemIcon(id: string) {
  switch (id) {
    case 'paragraph':
      return <Type className="h-3.5 w-3.5" />;
    case 'h1':
      return <Heading1 className="h-3.5 w-3.5" />;
    case 'h2':
      return <Heading2 className="h-3.5 w-3.5" />;
    case 'h3':
      return <Heading3 className="h-3.5 w-3.5" />;
    case 'bulletList':
      return <List className="h-3.5 w-3.5" />;
    case 'orderedList':
      return <ListOrdered className="h-3.5 w-3.5" />;
    case 'taskList':
      return <CheckSquare className="h-3.5 w-3.5" />;
    case 'blockquote':
      return <Quote className="h-3.5 w-3.5" />;
    case 'codeBlock':
      return <Code2 className="h-3.5 w-3.5 text-sky-500" />;
    case 'math':
      return <Sigma className="h-3.5 w-3.5 text-indigo-500" />;
    case 'database':
      return <Table2 className="h-3.5 w-3.5 text-[var(--accent)]" />;
    case 'divider':
      return <Minus className="h-3.5 w-3.5" />;
    case 'youtube':
      return <Youtube className="h-3.5 w-3.5 text-rose-500" />;
    case 'gdrive':
      return <HardDrive className="h-3.5 w-3.5 text-amber-500" />;
    case 'localImage':
      return <ImageIcon className="h-3.5 w-3.5 text-emerald-500" />;
    case 'localPdf':
      return <FileText className="h-3.5 w-3.5 text-rose-500" />;
    default:
      return null;
  }
}

export interface SlashCommandListHandle {
  onKeyDown: (event: KeyboardEvent) => boolean;
}

interface SlashCommandListProps {
  items: SlashCommandItem[];
  command: (item: SlashCommandItem) => void;
}

export const SlashCommandList = forwardRef<SlashCommandListHandle, SlashCommandListProps>(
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
        if (event.key === 'Enter') {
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
      <div className="nobsidian-animate-pop w-72 overflow-hidden rounded-none border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1.5 shadow-2xl">
        <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          {t('slash.header')}
        </div>
        <div className="max-h-72 overflow-y-auto space-y-0.5">
          {items.length === 0 ? (
            <div className="px-3 py-4 text-center text-xs text-[var(--text-muted)]">
              {t('slash.empty')}
            </div>
          ) : (
            items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={() => command(item)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left transition-colors ${
                  idx === selectedIndex
                    ? 'bg-[var(--bg-active)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-primary)]">
                  {getSlashItemIcon(item.id)}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-medium text-[var(--text-primary)]">
                    {item.title}
                  </div>
                  <div className="truncate text-[11px] text-[var(--text-muted)]">
                    {item.description}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    );
  },
);

SlashCommandList.displayName = 'SlashCommandList';
