import { useState } from 'react';
import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { ExternalLink, Link2, Trash2, Youtube } from 'lucide-react';
import { extractYouTubeVideoId } from '../../lib/mediaUtils';

export function YouTubeEmbedView({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const url = String(node.attrs.url || '');
  const videoId = String(node.attrs.videoId || '');
  const [editing, setEditing] = useState(!videoId);
  const [inputUrl, setInputUrl] = useState(url);
  const [error, setError] = useState('');

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    const extracted = extractYouTubeVideoId(inputUrl);
    if (!extracted) {
      setError('URL YouTube tidak valid. Contoh: https://www.youtube.com/watch?v=dQw4w9WgXcQ');
      return;
    }
    setError('');
    updateAttributes({ url: inputUrl.trim(), videoId: extracted });
    setEditing(false);
  };

  return (
    <NodeViewWrapper className="my-4 select-none">
      <div className="group overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 py-1.5 text-xs">
          <div className="flex items-center gap-2 text-[var(--text-secondary)]">
            <Youtube className="h-4 w-4 text-rose-500" />
            <span className="font-medium text-[var(--text-primary)]">YouTube Embed</span>
            {videoId && (
              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                {videoId}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {url && (
              <button
                type="button"
                onClick={() => void window.nobsidian.openExternal(url)}
                title="Buka di Browser"
                className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              title="Ubah URL"
              className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              <Link2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={deleteNode}
              title="Hapus Blok"
              className="rounded p-1 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-500"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {editing || !videoId ? (
          <form onSubmit={handleApply} className="p-4">
            <div className="flex gap-2">
              <input
                type="text"
                value={inputUrl}
                onChange={(e) => setInputUrl(e.target.value)}
                placeholder="Tempel URL YouTube (watch, youtu.be, shorts)..."
                className="flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-primary)] px-3 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
              />
              <button
                type="submit"
                className="rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-xs font-medium text-white hover:opacity-90"
              >
                Sematkan
              </button>
            </div>
            {error && <p className="mt-2 text-xs text-rose-500">{error}</p>}
          </form>
        ) : (
          <div className="aspect-video w-full bg-black">
            <iframe
              src={`https://www.youtube.com/embed/${videoId}`}
              title={`YouTube ${videoId}`}
              className="h-full w-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        )}
      </div>
    </NodeViewWrapper>
  );
}
