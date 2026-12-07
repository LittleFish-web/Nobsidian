import { ListTree, X } from 'lucide-react';
import { useOutlineStore } from '../../store/useOutlineStore';
import { type RightPanelTab, useUiStore } from '../../store/useUiStore';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';

interface RightPanelProps {
  width: number;
}

const TABS: Array<{ id: RightPanelTab; label: string }> = [
  { id: 'outline', label: 'Outline' },
];

export function RightPanel({ width }: RightPanelProps) {
  const rightPanelTab = useUiStore((s) => s.rightPanelTab);
  const setRightPanelTab = useUiStore((s) => s.setRightPanelTab);
  const closeRightPanel = useUiStore((s) => s.closeRightPanel);

  const activePane = useWorkspaceStore((s) => s.activePane);
  const activeView = useWorkspaceStore((s) => s.panes[s.activePane]);

  const headings = useOutlineStore((s) => s.headingsByPane[activePane]);
  const activeHeadingId = useOutlineStore(
    (s) => s.activeHeadingIdByPane[activePane],
  );
  const jumpHandler = useOutlineStore((s) => s.jumpHandlers[activePane]);

  const isNoteActive =
    activeView.type === 'file' && activeView.kind === 'note';

  return (
    <aside
      style={{ width }}
      className="flex h-full shrink-0 flex-col overflow-hidden rounded-none border-l border-[var(--border-subtle)] bg-[var(--bg-secondary)]/60"
    >
      {/* Tabbed Header (ready for Phase 3 Backlinks tab) */}
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-2">
        <div className="flex items-center gap-1">
          {TABS.map((tab) => {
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
                <ListTree className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>{tab.label}</span>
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
      </div>
    </aside>
  );
}
