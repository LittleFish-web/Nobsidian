import { useEffect } from 'react';
import { ChevronRight, FileText, Hash, X } from 'lucide-react';
import { useTranslation } from '../../store/useLanguageStore';
import { useTagStore } from '../../store/useTagStore';
import { useVaultStore } from '../../store/useVaultStore';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';

export function SidebarTags() {
  const { t } = useTranslation();
  const vault = useVaultStore((s) => s.vault);
  const tree = useVaultStore((s) => s.tree);
  const noteRevision = useVaultStore((s) => s.noteRevision);

  const tags = useTagStore((s) => s.tags);
  const selectedTag = useTagStore((s) => s.selectedTag);
  const sectionOpen = useTagStore((s) => s.sectionOpen);
  const loadTags = useTagStore((s) => s.loadTags);
  const selectTag = useTagStore((s) => s.selectTag);
  const toggleSection = useTagStore((s) => s.toggleSection);

  const openFile = useWorkspaceStore((s) => s.openFile);
  const openInOppositePane = useWorkspaceStore((s) => s.openInOppositePane);

  useEffect(() => {
    if (vault) {
      void loadTags();
    }
  }, [vault, tree, noteRevision, loadTags]);

  const activeEntry = selectedTag
    ? tags.find((t) => t.tag === selectedTag) || null
    : null;

  return (
    <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
      <div className="flex items-center justify-between px-3 py-2">
        <button
          type="button"
          onClick={toggleSection}
          aria-expanded={sectionOpen}
          className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          <ChevronRight
            className={`h-3.5 w-3.5 transition-transform duration-200 ${
              sectionOpen ? 'rotate-90' : ''
            }`}
          />
          <span>{t('tags.title')}</span>
          {tags.length > 0 && (
            <span className="font-mono text-[10px] font-normal opacity-75">
              ({tags.length})
            </span>
          )}
        </button>

        {selectedTag && (
          <button
            type="button"
            onClick={() => selectTag(null)}
            title={t('tags.resetTooltip')}
            className="inline-flex items-center gap-0.5 rounded-none px-1 py-0.5 text-[10px] text-[var(--accent)] hover:bg-[var(--bg-hover)]"
          >
            <X className="h-3 w-3" />
            <span>{t('common.reset')}</span>
          </button>
        )}
      </div>

      <div
        className="nobsidian-collapsible"
        data-open={sectionOpen ? 'true' : 'false'}
        aria-hidden={!sectionOpen}
      >
        <div className="nobsidian-collapsible-inner">
          <div className="max-h-48 overflow-y-auto px-2 pb-2">
            {tags.length === 0 ? (
              <div className="px-2 py-2 text-[11px] text-[var(--text-muted)]">
                {t('tags.empty')}
              </div>
            ) : (
              <>
                <div className="flex flex-wrap gap-1 px-1 pb-1.5">
                  {tags.map((entry) => {
                    const active = selectedTag === entry.tag;
                    return (
                      <button
                        key={entry.tag}
                        type="button"
                        onClick={() => selectTag(entry.tag)}
                        className={`inline-flex items-center gap-1 rounded-none border px-1.5 py-0.5 text-[11px] transition-colors ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-medium text-[var(--accent)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <Hash className="h-2.5 w-2.5 opacity-70" />
                        <span>{entry.tag}</span>
                        <span className="font-mono text-[10px] opacity-65">
                          {entry.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {activeEntry && (
                  <div className="mt-1 space-y-0.5 border-t border-[var(--border-subtle)] pt-1.5">
                    <div className="px-1.5 text-[10px] font-medium text-[var(--text-muted)]">
                      {t('tags.notesWithTag', { tag: activeEntry.tag })}
                    </div>
                    {activeEntry.notes.map((n) => (
                      <button
                        key={n.path}
                        type="button"
                        onClick={(e) => {
                          if (e.shiftKey || e.ctrlKey || e.metaKey) {
                            openInOppositePane(n.path, 'note');
                          } else {
                            openFile(n.path, 'note');
                          }
                        }}
                        title={t('tags.openSplitTooltip', { path: n.path })}
                        className="flex w-full items-center gap-1.5 rounded-none px-2 py-1 text-left text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                      >
                        <FileText className="h-3 w-3 shrink-0 text-[var(--accent)]" />
                        <span className="truncate">{n.title}</span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
