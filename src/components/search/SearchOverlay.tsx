import { useEffect, useRef, useState } from 'react';
import { Columns2, FileText, Folder, Loader2, Search, X } from 'lucide-react';
import { useSearchStore } from '../../store/useSearchStore';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import type { VaultSearchResult, VaultSearchSnippet } from '../../types/vault';

function HighlightedSnippet({ snippet }: { snippet: VaultSearchSnippet }) {
  const before = snippet.text.slice(0, snippet.matchStart);
  const match = snippet.text.slice(snippet.matchStart, snippet.matchEnd);
  const after = snippet.text.slice(snippet.matchEnd);
  return (
    <div className="truncate text-[11px] leading-relaxed text-[var(--text-secondary)]">
      <span>{before}</span>
      <mark className="nobsidian-search-match px-0.5 text-inherit">{match}</mark>
      <span>{after}</span>
    </div>
  );
}

export function SearchOverlay() {
  const isOpen = useSearchStore((s) => s.isOpen);
  const mode = useSearchStore((s) => s.mode);
  const query = useSearchStore((s) => s.query);
  const caseSensitive = useSearchStore((s) => s.caseSensitive);
  const focusNonce = useSearchStore((s) => s.focusNonce);
  const setMode = useSearchStore((s) => s.setMode);
  const setQuery = useSearchStore((s) => s.setQuery);
  const toggleCaseSensitive = useSearchStore((s) => s.toggleCaseSensitive);
  const closeSearch = useSearchStore((s) => s.closeSearch);
  const requestNoteHighlight = useSearchStore((s) => s.requestNoteHighlight);

  const activePane = useWorkspaceStore((s) => s.activePane);
  const panes = useWorkspaceStore((s) => s.panes);
  const openFile = useWorkspaceStore((s) => s.openFile);
  const openInOppositePane = useWorkspaceStore((s) => s.openInOppositePane);

  const activeView = panes[activePane];
  const activePaneIsNote =
    activeView.type === 'file' && activeView.kind === 'note';

  const shouldRenderOverlay =
    isOpen && (mode === 'vault' || !activePaneIsNote);

  const [results, setResults] = useState<VaultSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (shouldRenderOverlay) {
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 0);
    }
  }, [shouldRenderOverlay, focusNonce]);

  useEffect(() => {
    if (!shouldRenderOverlay || mode !== 'vault') {
      return;
    }

    const clean = query.trim();
    if (!clean) {
      setResults([]);
      setSelectedIndex(0);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await window.nobsidian.searchVault(clean, { caseSensitive });
        if (!cancelled) {
          setResults(res);
          setSelectedIndex(0);
        }
      } catch {
        if (!cancelled) {
          setResults([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [shouldRenderOverlay, mode, query, caseSensitive]);

  if (!shouldRenderOverlay) return null;

  const openSearchResult = (item: VaultSearchResult, split = false) => {
    const searchNeedle = query.trim();
    if (searchNeedle) {
      requestNoteHighlight(item.path, searchNeedle, caseSensitive);
    }
    closeSearch();
    if (split) {
      openInOppositePane(item.path, 'note');
    } else {
      openFile(item.path, 'note');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeSearch();
      return;
    }
    if (mode !== 'vault' || results.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (e.key === 'Enter' && results[selectedIndex]) {
      e.preventDefault();
      openSearchResult(results[selectedIndex], e.shiftKey);
    }
  };

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closeSearch();
      }}
      className="nobsidian-animate-backdrop fixed inset-0 z-50 flex items-start justify-center bg-black/45 px-4 pt-[12vh]"
    >
      <div
        onKeyDown={handleKeyDown}
        className="nobsidian-animate-pop w-full max-w-2xl overflow-hidden rounded-none border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-2xl"
      >
        {/* Top bar with Mode Switcher + Input */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border-subtle)] px-3 py-2.5">
          <div className="flex shrink-0 items-center rounded-none border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-0.5">
            <button
              type="button"
              onClick={() => setMode('vault')}
              className={`rounded-none px-2 py-0.5 text-[11px] font-medium transition-colors ${
                mode === 'vault'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Semua Vault
            </button>
            <button
              type="button"
              onClick={() => setMode('note')}
              className={`rounded-none px-2 py-0.5 text-[11px] font-medium transition-colors ${
                mode === 'note'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Catatan Ini
            </button>
          </div>

          <div className="flex min-w-[180px] flex-1 items-center gap-2">
            {loading ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--accent)]" />
            ) : (
              <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
            )}
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari teks di seluruh catatan Vault (termasuk rumus, tabel, kutipan)..."
              className="min-w-0 flex-1 select-text bg-transparent text-sm text-[var(--text-primary)] caret-[var(--accent)] outline-none placeholder:text-[var(--text-muted)]"
            />
          </div>

          <button
            type="button"
            onClick={toggleCaseSensitive}
            title="Cocokkan Huruf Besar/Kecil (Case Sensitive)"
            aria-pressed={caseSensitive}
            className={`rounded-none border px-1.5 py-0.5 font-mono text-[11px] font-semibold transition-colors ${
              caseSensitive
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
            }`}
          >
            Aa
          </button>

          <button
            type="button"
            onClick={closeSearch}
            title="Tutup (Esc)"
            className="rounded-none p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        {mode === 'note' && !activePaneIsNote ? (
          <div className="px-4 py-8 text-center text-xs text-[var(--text-muted)]">
            Pencarian mode <strong>Catatan Ini</strong> hanya tersedia saat panel aktif
            membuka catatan (<code>.note.json</code>). Gunakan tab{' '}
            <button
              type="button"
              onClick={() => setMode('vault')}
              className="font-medium text-[var(--accent)] underline"
            >
              Semua Vault
            </button>{' '}
            untuk mencari seluruh Vault.
          </div>
        ) : (
          <div className="max-h-[54vh] overflow-y-auto divide-y divide-[var(--border-subtle)]">
            {!query.trim() ? (
              <div className="px-4 py-10 text-center text-xs text-[var(--text-muted)]">
                Ketik kata kunci untuk memindai semua file <code>.note.json</code> di Vault.
              </div>
            ) : !loading && results.length === 0 ? (
              <div className="px-4 py-10 text-center text-xs text-[var(--text-muted)]">
                Tidak ada kecocokan untuk &ldquo;{query.trim()}&rdquo;.
              </div>
            ) : (
              results.map((item, idx) => {
                const isSelected = idx === selectedIndex;
                return (
                  <div
                    key={item.path}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={() => openSearchResult(item, false)}
                    className={`cursor-pointer px-3.5 py-2.5 transition-colors ${
                      isSelected
                        ? 'bg-[var(--bg-active)]'
                        : 'hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                        <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                          {item.title}
                        </span>
                        {item.folder && (
                          <span className="hidden items-center gap-1 truncate text-[11px] text-[var(--text-muted)] sm:inline-flex">
                            <Folder className="h-3 w-3 shrink-0" />
                            <span className="truncate">{item.folder}</span>
                          </span>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="rounded-none border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                          {item.matchCount} cocok
                        </span>
                        <button
                          type="button"
                          title="Buka di Split View (Shift+Enter)"
                          onClick={(e) => {
                            e.stopPropagation();
                            openSearchResult(item, true);
                          }}
                          className="rounded-none p-1 text-[var(--text-muted)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]"
                        >
                          <Columns2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {item.snippets.length > 0 && (
                      <div className="mt-1.5 space-y-1 pl-5">
                        {item.snippets.map((snip, sIdx) => (
                          <HighlightedSnippet key={sIdx} snippet={snip} />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-1.5 text-[11px] text-[var(--text-muted)]">
          <span>Enter: buka & sorot • Shift+Enter: Split View</span>
          <span>↑↓ navigasi • Esc tutup</span>
        </div>
      </div>
    </div>
  );
}
