import { useEffect, useRef, useState } from 'react';
import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { BookmarkPlus, ExternalLink, Link2, Trash2, Youtube } from 'lucide-react';
import { extractYouTubeVideoId } from '../../lib/mediaUtils';
import {
  formatTimestamp,
  loadYouTubeIframeApi,
  type YTPlayerInstance,
} from '../../lib/youtubeApi';
import { useMediaBridgeStore } from '../../store/useMediaBridgeStore';
import { useTranslation } from '../../store/useLanguageStore';

export function YouTubeEmbedView({
  node,
  editor,
  getPos,
  updateAttributes,
  deleteNode,
}: NodeViewProps) {
  const { t } = useTranslation();
  const url = String(node.attrs.url || '');
  const videoId = String(node.attrs.videoId || '');
  const [editing, setEditing] = useState(!videoId);
  const [inputUrl, setInputUrl] = useState(url);
  const [error, setError] = useState('');
  const [currentSeconds, setCurrentSeconds] = useState(0);
  const [playerReady, setPlayerReady] = useState(false);

  const playerHostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);

  const youtubeSeekRequest = useMediaBridgeStore((s) => s.youtubeSeekRequest);
  const clearYouTubeSeekRequest = useMediaBridgeStore(
    (s) => s.clearYouTubeSeekRequest,
  );

  useEffect(() => {
    if (editing || !videoId) return;
    let cancelled = false;
    let pollTimer: number | null = null;

    async function mountPlayer() {
      setPlayerReady(false);
      setCurrentSeconds(0);
      try {
        const YT = await loadYouTubeIframeApi();
        if (cancelled || !playerHostRef.current) return;

        playerHostRef.current.innerHTML = '';
        const targetEl = document.createElement('div');
        targetEl.className = 'h-full w-full';
        playerHostRef.current.appendChild(targetEl);

        const player = new YT.Player(targetEl, {
          videoId,
          width: '100%',
          height: '100%',
          playerVars: {
            rel: 0,
            modestbranding: 1,
            enablejsapi: 1,
          },
          events: {
            onReady: () => {
              if (!cancelled) {
                setPlayerReady(true);
              }
            },
          },
        });
        playerRef.current = player;

        pollTimer = window.setInterval(() => {
          try {
            const t = playerRef.current?.getCurrentTime?.();
            if (typeof t === 'number' && Number.isFinite(t)) {
              setCurrentSeconds(Math.floor(t));
            }
          } catch {
            // Ignore before player ready
          }
        }, 500);
      } catch {
        // Fallback handled gracefully if offline
      }
    }

    void mountPlayer();

    return () => {
      cancelled = true;
      if (pollTimer !== null) {
        window.clearInterval(pollTimer);
      }
      try {
        playerRef.current?.destroy?.();
      } catch {
        // Ignore cleanup errors
      }
      playerRef.current = null;
      setPlayerReady(false);
    };
  }, [videoId, editing]);

  useEffect(() => {
    if (!youtubeSeekRequest || youtubeSeekRequest.videoId !== videoId) return;
    const player = playerRef.current;
    if (player && playerReady) {
      try {
        player.seekTo(youtubeSeekRequest.seconds, true);
        player.playVideo();
        setCurrentSeconds(Math.floor(youtubeSeekRequest.seconds));
      } catch {
        // Ignore player seek error
      }
      clearYouTubeSeekRequest();
    }
  }, [youtubeSeekRequest, videoId, playerReady, clearYouTubeSeekRequest]);

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    const extracted = extractYouTubeVideoId(inputUrl);
    if (!extracted) {
      setError(t('youtube.invalidUrl'));
      return;
    }
    setError('');
    updateAttributes({ url: inputUrl.trim(), videoId: extracted });
    setEditing(false);
  };

  const handleAddTimestamp = () => {
    if (!videoId || !editor) return;
    let seconds = currentSeconds;
    try {
      const liveTime = playerRef.current?.getCurrentTime?.();
      if (typeof liveTime === 'number' && Number.isFinite(liveTime)) {
        seconds = Math.floor(liveTime);
      }
    } catch {
      // Use latest polled currentSeconds
    }

    const pos = typeof getPos === 'function' ? getPos() : undefined;
    const insertAt =
      typeof pos === 'number'
        ? pos + node.nodeSize
        : editor.state.doc.content.size;

    editor
      .chain()
      .focus()
      .insertContentAt(insertAt, {
        type: 'paragraph',
        content: [
          {
            type: 'youtubeTimestamp',
            attrs: { videoId, seconds },
          },
          { type: 'text', text: ' ' },
        ],
      })
      .run();
  };

  return (
    <NodeViewWrapper className="my-4 select-none">
      <div className="group overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 py-1.5 text-xs">
          <div className="flex items-center gap-2 text-[var(--text-secondary)]">
            <Youtube className="h-4 w-4 text-rose-500" />
            <span className="font-medium text-[var(--text-primary)]">{t('youtube.embedTitle')}</span>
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

        {editing || !videoId ? (
          <form onSubmit={handleApply} className="p-4">
            <div className="flex gap-2">
              <input
                type="text"
                value={inputUrl}
                onChange={(e) => setInputUrl(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                placeholder={t('youtube.placeholder')}
                className="flex-1 rounded border border-[var(--border-strong)] bg-[var(--bg-primary)] px-3 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
              />
              <button
                type="submit"
                className="rounded bg-[var(--accent)] px-3.5 py-1.5 text-xs font-medium text-white hover:opacity-90"
              >
                {t('youtube.embedBtn')}
              </button>
            </div>
            {error && <p className="mt-2 text-xs text-rose-500">{error}</p>}
          </form>
        ) : (
          <>
            <div className="aspect-video w-full bg-black">
              <div ref={playerHostRef} className="h-full w-full" />
            </div>

            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-1.5 text-xs">
              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                {t('youtube.currentPos', { time: formatTimestamp(currentSeconds) })}
              </span>
              <button
                type="button"
                onClick={handleAddTimestamp}
                className="inline-flex items-center gap-1.5 rounded bg-rose-500/15 px-2.5 py-1 text-[11px] font-medium text-rose-500 transition-colors hover:bg-rose-500/25"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                <span>+ Timestamp ({formatTimestamp(currentSeconds)})</span>
              </button>
            </div>
          </>
        )}
      </div>
    </NodeViewWrapper>
  );
}
