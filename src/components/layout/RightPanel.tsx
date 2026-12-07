import { useEffect, useState } from 'react';
import { FileText, Folder, Link2, ListTree, Loader2, X } from 'lucide-react';
import { useOutlineStore } from '../../store/useOutlineStore';
import { type RightPanelTab, useUiStore } from '../../store/useUiStore';
import { useVaultStore } from '../../store/useVaultStore';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import type { BacklinkEntry } from '../../types/vault';

interface RightPanelProps {
  width: number;
}

export function RightPanel({ width }: RightPanelProps) {
  const rightPanelTab = useUiStore((s) => s.rightPanelTab);
  const setRightPanelTab = useUiStore((s) => s.setRightPanelTab);
  const closeRightPanel = useUiStore((s) => s.closeRightPanel);

  const activePane = useWorkspaceStore((s) => s.activePane);
  const activeView = useWorkspaceStore((s) => s.panes[s.activePane]);
  const openFile = useWorkspaceStore((s) => s.openFile);
  const openInOppositePane = useWorkspaceStore((s) => s.openInOppositePane);

  const noteRevision = useVaultStore((s) => s.noteRevision);
  const tree = useVaultStore((s) => s.tree);

  const headings = useOutlineStore((s) => s.headingsByPane[activePane]);
  const activeHeadingId = useOutlineStore(
    (s) => s.activeHeadingIdByPane[activePane],
  );
  const jumpHandler = useOutlineStore((s) => s.jumpHandlers[activePane]);

  const isNoteActive =
    activeView.type === 'file' && activeView.kind === 'note';
  const activeNotePath = isNoteActive ? activeView.path : null;

  const [backlinks, setBacklinks] = useState<BacklinkEntry[]>([]);
  const [loadingBacklinks, setLoadingBacklinks] = useState(false);

  useEffect(() => {
    if (!activeNotePath) {
      setBacklinks([]);
      return;
    }

    let cancelled = false;
    setLoadingBacklinks(true);
    void window.nobsidian
      .getBacklinks(activeNotePath)
      .then((res) => {
        if (!cancelled) setBacklinks(res);
      })
      .catch(() => {
        if (!cancelled) setBacklinks([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingBacklinks(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeNotePath, noteRevision, tree]);

  const tabs: Array<{
    id: RightPanelTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    {
      id: 'outline',
      label: 'Outline',
      icon: <ListTree className="h-3.5 w-3.5 text-[var(--accent)]" />,
    },
    {
      id: 'backlinks',
      label: 'Backlinks',
      icon: <Link2 className="h-3.5 w-3.5 text-sky-500" />,
      badge: isNoteActive ? backlinks.length : undefined,
    },
  ];

  return (
    <aside
      style={{ width }}
      className="flex h-full shrink-0 flex-col overflow-hidden rounded-none border-l border-[var(--border-subtle)] bg-[var(--bg-secondary)]/60"
    >
      {/* Tabbed Header (Outline | Backlinks) */}
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-2">
        <div className="flex items-center gap-0.5">
          {tabs.map((tab) => {
            const active = rightPanelTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRightPanelTab(tab.id)}
                className={`flex items-center gap-1.5 rounded-none border-b-2 px-2 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'border-[var(--accent)] text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {typeof tab.badge === 'number' && tab.badge > 0 && (
                  <span className="rounded-none bg-[var(--bg-hover)] px-1 font-mono text-[10px] text-[var(--text-secondary)]">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={closeRightPanel}
          title="Tutup Panel Kanan"
          className="rounded-none p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Tab Body */}
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {rightPanelTab === 'outline' && (
          <>
            {!isNoteActive ? (
              <div className="px-2 py-8 text-center text-xs leading-relaxed text-[var(--text-muted)]">
                Buka catatan (<code>.note.json</code>) pada panel aktif untuk melihat
                Outline otomatis.
              </div>
            ) : headings.length === 0 ? (
              <div className="px-2 py-8 text-center text-xs leading-relaxed text-[var(--text-muted)]">
                Belum ada heading. Tambahkan <strong>H1</strong>,{' '}
                <strong>H2</strong>, atau <strong>H3</strong> di catatan untuk
                membentuk daftar isi otomatis.
              </div>
            ) : (
              <nav aria-label="Outline Catatan" className="space-y-0.5">
                {headings.map((item) => {
                  const isActive = item.id === activeHeadingId;
                  const indentClass =
                    item.level === 1
                      ? 'pl-2.5 font-semibold'
                      : item.level === 2
                        ? 'pl-5 font-medium'
                        : 'pl-8 font-normal text-[11px]';

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => jumpHandler?.(item.pos)}
                      title={item.text}
                      className={`flex w-full items-center gap-1.5 rounded-none border-l-2 py-1 pr-2 text-left text-xs transition-colors ${indentClass} ${
                        isActive
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span className="shrink-0 font-mono text-[9px] uppercase opacity-55">
                        H{item.level}
                      </span>
                      <span className="truncate">{item.text}</span>
                    </button>
                  );
                })}
              </nav>
            )}
          </>
        )}

        {rightPanelTab === 'backlinks' && (
          <>
            {!isNoteActive ? (
              <div className="px-2 py-8 text-center text-xs leading-relaxed text-[var(--text-muted)]">
                Buka catatan (<code>.note.json</code>) untuk melihat daftar Backlinks.
              </div>
            ) : loadingBacklinks ? (
              <div className="flex items-center justify-center gap-2 py-8 text-xs text-[var(--text-muted)]">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
                <span>Memindai backlinks...</span>
              </div>
            ) : backlinks.length === 0 ? (
              <div className="px-2 py-8 text-center text-xs leading-relaxed text-[var(--text-muted)]">
                Belum ada catatan lain yang menautkan ke catatan ini dengan{' '}
                <code>[[Wikilink]]</code>.
              </div>
            ) : (
              <div className="space-y-2">
                {backlinks.map((entry) => (
                  <button
                    key={entry.sourcePath}
                    type="button"
                    onClick={(e) => {
                      if (e.shiftKey || e.ctrlKey || e.metaKey) {
                        openInOppositePane(entry.sourcePath, 'note');
                      } else {
                        openFile(entry.sourcePath, 'note');
                      }
                    }}
                    title="Klik untuk buka (Ctrl/Shift+Klik untuk Split View)"
                    className="w-full rounded-none border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-2 text-left transition-colors hover:border-[var(--accent)]/60 hover:bg-[var(--bg-hover)]/40"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                        <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                        <span className="truncate">{entry.sourceTitle}</span>
                      </span>
                      <span className="shrink-0 rounded-none bg-[var(--bg-secondary)] px-1 font-mono text-[10px] text-[var(--text-muted)]">
                        {entry.linkCount}
                      </span>
                    </div>

                    {entry.sourceFolder && (
                      <div className="mt-0.5 flex items-center gap-1 pl-5 text-[10px] text-[var(--text-muted)]">
                        <Folder className="h-2.5 w-2.5 shrink-0" />
                        <span className="truncate">{entry.sourceFolder}</span>
                      </div>
                    )}

                    {entry.snippets.length > 0 && (
                      <div className="mt-1.5 space-y-1 border-t border-[var(--border-subtle)] pt-1.5 text-[11px] leading-snug text-[var(--text-secondary)]">
                        {entry.snippets.map((snip, idx) => {
                          const before = snip.text.slice(0, snip.matchStart);
                          const match = snip.text.slice(
                            snip.matchStart,
                            snip.matchEnd,
                          );
                          const after = snip.text.slice(snip.matchEnd);
                          return (
                            <div key={idx} className="line-clamp-2 break-words">
                              <span>{before}</span>
                              {match && (
                                <span className="bg-[var(--accent-soft)] px-0.5 font-medium text-[var(--accent)]">
                                  {match}
                                </span>
                              )}
                              <span>{after}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
