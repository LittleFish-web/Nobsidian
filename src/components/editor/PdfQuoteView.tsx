import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { ExternalLink, FileText, Quote, Trash2 } from 'lucide-react';
import { getBaseName } from '../../lib/vaultUrl';
import { useMediaBridgeStore } from '../../store/useMediaBridgeStore';
import { useTranslation } from '../../store/useLanguageStore';

export function PdfQuoteView({ node, deleteNode }: NodeViewProps) {
  const { t } = useTranslation();
  const filePath = String(node.attrs.filePath || '');
  const pageNumber = Number(node.attrs.pageNumber || 1);
  const quote = String(node.attrs.quote || '');

  const jumpToPdfPage = useMediaBridgeStore((s) => s.jumpToPdfPage);

  return (
    <NodeViewWrapper className="my-4 select-none">
      <div className="overflow-hidden rounded-lg border border-rose-500/25 bg-[var(--bg-secondary)]">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 py-1.5 text-xs">
          <div className="flex min-w-0 items-center gap-2 text-[var(--text-secondary)]">
            <FileText className="h-3.5 w-3.5 shrink-0 text-rose-500" />
            <span className="truncate font-medium text-[var(--text-primary)]">
              {filePath ? getBaseName(filePath) : t('pdfQuote.fallback')}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {filePath && (
              <button
                type="button"
                onClick={() => jumpToPdfPage(filePath, pageNumber)}
                title={t('pdfQuote.openTooltip', { file: filePath, page: pageNumber })}
                className="inline-flex items-center gap-1 rounded bg-rose-500/15 px-2 py-0.5 text-[11px] font-medium text-rose-500 transition-colors hover:bg-rose-500/25"
              >
                <span>{t('pdfQuote.pageShort', { page: pageNumber })}</span>
                <ExternalLink className="h-3 w-3" />
              </button>
            )}
            <button
              type="button"
              onClick={deleteNode}
              title={t('pdfQuote.deleteTooltip')}
              className="rounded p-1 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-500"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            if (filePath) jumpToPdfPage(filePath, pageNumber);
          }}
          className="block w-full bg-[var(--bg-primary)] px-4 py-3 text-left transition-colors hover:bg-[var(--bg-hover)]/40"
        >
          <div className="flex items-start gap-2.5">
            <Quote className="mt-0.5 h-4 w-4 shrink-0 text-rose-500/70" />
            <p className="text-sm italic leading-relaxed text-[var(--text-primary)]">
              &ldquo;{quote}&rdquo;
            </p>
          </div>
        </button>
      </div>
    </NodeViewWrapper>
  );
}
