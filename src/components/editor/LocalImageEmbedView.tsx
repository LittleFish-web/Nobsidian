import { useState } from 'react';
import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { Columns2, FolderSearch, Image as ImageIcon, Trash2 } from 'lucide-react';
import { getBaseName, toVaultUrl } from '../../lib/vaultUrl';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { useTranslation } from '../../store/useLanguageStore';
import { VaultAssetPickerModal } from './VaultAssetPickerModal';

export function LocalImageEmbedView({
  node,
  updateAttributes,
  deleteNode,
}: NodeViewProps) {
  const { t } = useTranslation();
  const src = String(node.attrs.src || '');
  const caption = String(node.attrs.caption || '');
  const [pickerOpen, setPickerOpen] = useState(false);

  const openInOppositePane = useWorkspaceStore((s) => s.openInOppositePane);

  return (
    <NodeViewWrapper className="my-4 select-none">
      <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 py-1.5 text-xs">
          <div className="flex min-w-0 items-center gap-2 text-[var(--text-secondary)]">
            <ImageIcon className="h-4 w-4 shrink-0 text-emerald-500" />
            <span className="truncate font-medium text-[var(--text-primary)]">
              {src ? getBaseName(src) : t('localImage.title')}
            </span>
          </div>
          <div className="flex items-center gap-1">
            {src && (
              <button
                type="button"
                onClick={() => openInOppositePane(src, 'image')}
                title={t('common.splitView')}
                className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              >
                <Columns2 className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              title={t('localImage.pickTooltip')}
              className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              <FolderSearch className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={deleteNode}
              title={t('common.deleteBlock')}
              className="rounded p-1 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-500"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {!src ? (
          <div className="p-6 text-center">
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-primary)] px-4 py-2.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              <FolderSearch className="h-4 w-4" />
              <span>{t('localImage.emptyBtn')}</span>
            </button>
          </div>
        ) : (
          <div className="bg-[var(--bg-primary)] p-3 text-center">
            <img
              src={toVaultUrl(src)}
              alt={caption || getBaseName(src)}
              className="mx-auto max-h-[480px] rounded-md object-contain"
            />
            <input
              type="text"
              value={caption}
              onChange={(e) => updateAttributes({ caption: e.target.value })}
              placeholder={t('localImage.captionPlaceholder')}
              className="mt-2 w-full bg-transparent text-center text-xs text-[var(--text-muted)] outline-none focus:text-[var(--text-primary)]"
            />
          </div>
        )}
      </div>

      <VaultAssetPickerModal
        open={pickerOpen}
        kind="image"
        onClose={() => setPickerOpen(false)}
        onSelect={(relativePath) => updateAttributes({ src: relativePath })}
      />
    </NodeViewWrapper>
  );
}
