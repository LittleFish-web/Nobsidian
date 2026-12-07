import { useState } from 'react';
import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { ExternalLink, HardDrive, Link2, Trash2 } from 'lucide-react';
import { extractGoogleDriveFileId } from '../../lib/mediaUtils';
import { useTranslation } from '../../store/useLanguageStore';

export function GoogleDriveEmbedView({
  node,
  updateAttributes,
  deleteNode,
}: NodeViewProps) {
  const { t } = useTranslation();
  const url = String(node.attrs.url || '');
  const fileId = String(node.attrs.fileId || '');
  const [editing, setEditing] = useState(!fileId);
  const [inputUrl, setInputUrl] = useState(url);
  const [error, setError] = useState('');

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    const extracted = extractGoogleDriveFileId(inputUrl);
    if (!extracted) {
      setError(t('gdrive.invalidUrl'));
      return;
    }
    setError('');
    updateAttributes({ url: inputUrl.trim(), fileId: extracted });
    setEditing(false);
  };

  return (
    <NodeViewWrapper className="my-4 select-none">
      <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 py-1.5 text-xs">
          <div className="flex items-center gap-2 text-[var(--text-secondary)]">
            <HardDrive className="h-4 w-4 text-amber-500" />
            <span className="font-medium text-[var(--text-primary)]">
              Google Drive Preview
            </span>
            {fileId && (
              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                {fileId.slice(0, 14)}...
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {url && (
              <button
                type="button"
                onClick={() => void window.nobsidian.openExternal(url)}
                title={t('common.openInBrowser')}
                className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              title={t('common.changeUrl')}
              className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              <Link2 className="h-3.5 w-3.5" />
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

        {editing || !fileId ? (
          <form onSubmit={handleApply} className="p-4">
            <div className="flex gap-2">
              <input
                type="text"
                value={inputUrl}
                onChange={(e) => setInputUrl(e.target.value)}
                placeholder={t('gdrive.placeholder')}
                className="flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-primary)] px-3 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
              />
              <button
                type="submit"
                className="rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-xs font-medium text-white hover:opacity-90"
              >
                Preview
              </button>
            </div>
            {error && <p className="mt-2 text-xs text-rose-500">{error}</p>}
          </form>
        ) : (
          <div className="h-[420px] w-full bg-[var(--bg-primary)]">
            <iframe
              src={`https://drive.google.com/file/d/${fileId}/preview`}
              title={`Google Drive ${fileId}`}
              className="h-full w-full border-0"
              allow="autoplay"
            />
          </div>
        )}
      </div>
    </NodeViewWrapper>
  );
}
