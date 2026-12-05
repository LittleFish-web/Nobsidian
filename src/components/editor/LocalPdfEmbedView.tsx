import { useEffect, useRef, useState } from 'react';
import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import {
  ChevronLeft,
  ChevronRight,
  Columns2,
  FileText,
  FolderSearch,
  Trash2,
} from 'lucide-react';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import { pdfjsLib } from '../../lib/pdfWorker';
import { getBaseName, toVaultUrl } from '../../lib/vaultUrl';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { VaultAssetPickerModal } from './VaultAssetPickerModal';

export function LocalPdfEmbedView({
  node,
  updateAttributes,
  deleteNode,
}: NodeViewProps) {
  const src = String(node.attrs.src || '');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [error, setError] = useState('');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const openInOppositePane = useWorkspaceStore((s) => s.openInOppositePane);

  useEffect(() => {
    if (!src) {
      setPdfDoc(null);
      setNumPages(0);
      return;
    }

    let cancelled = false;
    let loaded: PDFDocumentProxy | null = null;

    async function load() {
      setError('');
      try {
        const res = await fetch(toVaultUrl(src));
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = await res.arrayBuffer();
        loaded = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
        if (cancelled) {
          await loaded.destroy();
          return;
        }
        setPdfDoc(loaded);
        setNumPages(loaded.numPages);
        setPageNum(1);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Gagal memuat PDF.');
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
      if (loaded) void loaded.destroy();
    };
  }, [src]);

  useEffect(() => {
    if (!pdfDoc) return;
    let cancelled = false;
    let task: RenderTask | null = null;

    async function render() {
      if (!pdfDoc) return;
      const page = await pdfDoc.getPage(pageNum);
      if (cancelled) return;
      const viewport = page.getViewport({ scale: 1.05 });
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${viewport.width}px`;
      canvas.style.height = `${viewport.height}px`;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      task = page.render({ canvasContext: ctx, viewport });
      await task.promise;
    }

    render().catch(() => {});

    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [pdfDoc, pageNum]);

  return (
    <NodeViewWrapper className="my-4 select-none">
      <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 py-1.5 text-xs">
          <div className="flex min-w-0 items-center gap-2 text-[var(--text-secondary)]">
            <FileText className="h-4 w-4 shrink-0 text-rose-500" />
            <span className="truncate font-medium text-[var(--text-primary)]">
              {src ? getBaseName(src) : 'PDF Lokal'}
            </span>
          </div>

          <div className="flex items-center gap-1">
            {numPages > 0 && (
              <div className="mr-2 flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                <button
                  type="button"
                  disabled={pageNum <= 1}
                  onClick={() => setPageNum((p) => Math.max(1, p - 1))}
                  className="rounded p-0.5 hover:bg-[var(--bg-hover)] disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span>
                  {pageNum}/{numPages}
                </span>
                <button
                  type="button"
                  disabled={pageNum >= numPages}
                  onClick={() => setPageNum((p) => Math.min(numPages, p + 1))}
                  className="rounded p-0.5 hover:bg-[var(--bg-hover)] disabled:opacity-40"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {src && (
              <button
                type="button"
                onClick={() => openInOppositePane(src, 'pdf')}
                title="Buka PDF di Split View"
                className="flex items-center gap-1 rounded px-2 py-1 text-[11px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              >
                <Columns2 className="h-3.5 w-3.5" />
                <span>Split</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              title="Pilih / Ganti PDF"
              className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              <FolderSearch className="h-3.5 w-3.5" />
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

        {!src ? (
          <div className="p-6 text-center">
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-primary)] px-4 py-2.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              <FolderSearch className="h-4 w-4" />
              <span>Pilih File PDF dari Vault atau Unggah ke _assets/</span>
            </button>
          </div>
        ) : error ? (
          <div className="p-4 text-center text-xs text-rose-500">{error}</div>
        ) : (
          <div className="flex justify-center overflow-auto bg-[var(--bg-primary)] p-4">
            <canvas ref={canvasRef} className="max-w-full rounded shadow-sm ring-1 ring-black/10" />
          </div>
        )}
      </div>

      <VaultAssetPickerModal
        open={pickerOpen}
        kind="pdf"
        onClose={() => setPickerOpen(false)}
        onSelect={(relativePath) => updateAttributes({ src: relativePath })}
      />
    </NodeViewWrapper>
  );
}
