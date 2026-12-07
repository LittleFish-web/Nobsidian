import { useEffect, useRef, useState } from 'react';
import type { Editor } from '@tiptap/react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { useTranslation } from '../../store/useLanguageStore';
import { useSearchStore } from '../../store/useSearchStore';
import {
  getSearchHighlightState,
  scrollToSearchMatch,
  setSearchHighlight,
} from './SearchHighlightExtension';

interface InNoteFindBarProps {
  editor: Editor | null;
}

export function InNoteFindBar({ editor }: InNoteFindBarProps) {
  const { t } = useTranslation();
  const isOpen = useSearchStore((s) => s.isOpen);
  const mode = useSearchStore((s) => s.mode);
  const query = useSearchStore((s) => s.query);
  const caseSensitive = useSearchStore((s) => s.caseSensitive);
  const focusNonce = useSearchStore((s) => s.focusNonce);
  const setMode = useSearchStore((s) => s.setMode);
  const setQuery = useSearchStore((s) => s.setQuery);
  const toggleCaseSensitive = useSearchStore((s) => s.toggleCaseSensitive);
  const closeSearch = useSearchStore((s) => s.closeSearch);

  const [activeIndex, setActiveIndex] = useState(0);
  const [matchCount, setMatchCount] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen && mode === 'note') {
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 0);
    }
  }, [isOpen, mode, focusNonce]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, caseSensitive]);

  useEffect(() => {
    if (!editor || editor.isDestroyed) return;

    if (!isOpen || mode !== 'note') {
      setSearchHighlight(editor, {
        query: '',
        caseSensitive: false,
        activeIndex: 0,
      });
      setMatchCount(0);
      return;
    }

    const nextState = setSearchHighlight(editor, {
      query,
      caseSensitive,
      activeIndex,
    });
    const total = nextState?.matches.length ?? 0;
    setMatchCount(total);

    if (nextState && total > 0) {
      const target = nextState.matches[nextState.activeIndex];
      scrollToSearchMatch(editor, target);
    }
  }, [editor, isOpen, mode, query, caseSensitive, activeIndex]);

  useEffect(() => {
    return () => {
      if (editor && !editor.isDestroyed) {
        setSearchHighlight(editor, {
          query: '',
          caseSensitive: false,
          activeIndex: 0,
        });
      }
    };
  }, [editor]);

  const stepMatch = (delta: number) => {
    const current = getSearchHighlightState(editor);
    const total = current?.matches.length ?? matchCount;
    if (total === 0) return;
    setActiveIndex((prev) => ((prev + delta) % total + total) % total);
  };

  if (!isOpen || mode !== 'note') return null;

  const displayCurrent = matchCount > 0 ? (activeIndex % matchCount) + 1 : 0;

  return (
    <div
      onMouseDown={(e) => e.stopPropagation()}
      className="nobsidian-animate-pop absolute right-4 top-11 z-30 flex flex-wrap items-center gap-1.5 rounded-none border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1.5 text-xs shadow-lg"
    >
      {/* Mode Switcher */}
      <div className="flex items-center border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-0.5 rounded-none">
        <button
          type="button"
          onClick={() => setMode('vault')}
          className="px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-none"
        >
          {t('search.allVault')}
        </button>
        <button
          type="button"
          onClick={() => setMode('note')}
          className="bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent)] rounded-none"
        >
          {t('search.thisNote')}
        </button>
      </div>

      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            closeSearch();
            editor?.commands.focus();
          } else if (e.key === 'Enter') {
            e.preventDefault();
            stepMatch(e.shiftKey ? -1 : 1);
          }
        }}
        placeholder={t('findBar.placeholder')}
        className="w-44 select-text border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2 py-1 text-xs text-[var(--text-primary)] caret-[var(--accent)] outline-none focus:border-[var(--accent)] rounded-none"
      />

      <span className="min-w-[44px] text-center font-mono text-[11px] text-[var(--text-muted)]">
        {displayCurrent} / {matchCount}
      </span>

      <button
        type="button"
        onClick={toggleCaseSensitive}
        title={t('search.caseSensitiveTooltip')}
        aria-pressed={caseSensitive}
        className={`border px-1.5 py-0.5 font-mono text-[11px] font-semibold transition-colors rounded-none ${
          caseSensitive
            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
            : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
        }`}
      >
        Aa
      </button>

      <button
        type="button"
        onClick={() => stepMatch(-1)}
        disabled={matchCount === 0}
        title={t('findBar.prevTooltip')}
        className="p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-40 rounded-none"
      >
        <ChevronUp className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        onClick={() => stepMatch(1)}
        disabled={matchCount === 0}
        title={t('findBar.nextTooltip')}
        className="p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-40 rounded-none"
      >
        <ChevronDown className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        onClick={() => {
          closeSearch();
          editor?.commands.focus();
        }}
        title={t('common.closeEsc')}
        className="p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] rounded-none"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
