import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Quote, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import { pdfjsLib } from '../../lib/pdfWorker';
import { getBaseName, toVaultUrl } from '../../lib/vaultUrl';
import { useMediaBridgeStore } from '../../store/useMediaBridgeStore';
import { tGlobal, useTranslation } from '../../store/useLanguageStore';
import { useUiStore } from '../../store/useUiStore';

const MIN_SCALE = 0.4;
const MAX_SCALE = 4.0;
const DEFAULT_SCALE = 1.25;
const ZOOM_COMMIT_DEBOUNCE_MS = 135;

function clampScale(value: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, Number(value.toFixed(3))));
}

interface PdfPageProps {
  pdfDoc: PDFDocumentProxy;
  pageNumber: number;
  scale: number;
  highlighted: boolean;
  registerPageRef: (pageNumber: number, el: HTMLDivElement | null) => void;
}

function PdfPageItem({
  pdfDoc,
  pageNumber,
  scale,
  highlighted,
  registerPageRef,
}: PdfPageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textLayerRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(pageNumber <= 3);
  const [baseSize, setBaseSize] = useState<{ width: number; height: number }>({
    width: 612,
    height: 792,
  });

  useEffect(() => {
    const el = containerRef.current;
    registerPageRef(pageNumber, el);
    return () => registerPageRef(pageNumber, null);
  }, [pageNumber, registerPageRef]);

  useEffect(() => {
    let cancelled = false;
    pdfDoc
      .getPage(pageNumber)
      .then((page) => {
        if (cancelled) return;
        const unitViewport = page.getViewport({ scale: 1 });
        setBaseSize({ width: unitViewport.width, height: unitViewport.height });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pageNumber]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsVisible(true);
          }
        }
      },
      { rootMargin: '450px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible) return;
    let cancelled = false;
    let renderTask: RenderTask | null = null;
    let textLayerInstance: { cancel: () => void } | null = null;

    async function renderPage() {
      const page = await pdfDoc.getPage(pageNumber);
      if (cancelled) return;

      const unitViewport = page.getViewport({ scale: 1 });
      setBaseSize((prev) =>
        prev.width === unitViewport.width && prev.height === unitViewport.height
          ? prev
          : { width: unitViewport.width, height: unitViewport.height },
      );

      const viewport = page.getViewport({ scale });
      const canvas = canvasRef.current;
      const textLayerDiv = textLayerRef.current;
      if (!canvas || !textLayerDiv) return;

      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      renderTask = page.render({
        canvasContext: ctx,
        viewport,
      });

      await renderTask.promise;
      if (cancelled) return;

      textLayerDiv.innerHTML = '';
      textLayerDiv.style.width = `${viewport.width}px`;
      textLayerDiv.style.height = `${viewport.height}px`;
      textLayerDiv.style.setProperty('--scale-factor', String(scale));

      const textContent = await page.getTextContent();
      if (cancelled) return;

      const textLayer = new pdfjsLib.TextLayer({
        textContentSource: textContent,
        container: textLayerDiv,
        viewport,
      });
      textLayerInstance = textLayer;
      await textLayer.render();
    }

    renderPage().catch(() => {
      // Ignore cancellation errors during rapid zoom/scroll
    });

    return () => {
      cancelled = true;
      renderTask?.cancel();
      textLayerInstance?.cancel();
    };
  }, [pdfDoc, pageNumber, scale, isVisible]);

  return (
    <div
      ref={containerRef}
      data-page-number={pageNumber}
      style={{
        width: baseSize.width * scale,
        height: baseSize.height * scale,
      }}
      className={`relative mx-auto my-4 shrink-0 overflow-hidden rounded-none bg-white shadow-md transition-shadow duration-300 ${
        highlighted ? 'ring-2 ring-[var(--accent)] shadow-lg' : 'ring-1 ring-black/10'
      }`}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
      <div ref={textLayerRef} className="pdf-text-layer" />
    </div>
  );
}

interface ScrollAnchor {
  oldScale: number;
  newScale: number;
  scrollTop: number;
  scrollLeft: number;
  focalY: number;
  focalX: number;
}

interface PdfViewerProps {
  filePath: string;
}

export function PdfViewer({ filePath }: PdfViewerProps) {
  const { t } = useTranslation();
  const pdfJumpRequest = useMediaBridgeStore((s) => s.pdfJumpRequest);
  const clearPdfJumpRequest = useMediaBridgeStore((s) => s.clearPdfJumpRequest);
  const insertPdfQuoteIntoOpenNote = useMediaBridgeStore(
    (s) => s.insertPdfQuoteIntoOpenNote,
  );
  const showToast = useUiStore((s) => s.showToast);

  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [renderScale, setRenderScale] = useState(DEFAULT_SCALE);
  const [displayScale, setDisplayScale] = useState(DEFAULT_SCALE);
  const [highlightedPage, setHighlightedPage] = useState<number | null>(null);
  const [selectionPopup, setSelectionPopup] = useState<{
    x: number;
    y: number;
    pageNumber: number;
    quote: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const renderScaleRef = useRef(DEFAULT_SCALE);
  const displayScaleRef = useRef(DEFAULT_SCALE);
  const debounceTimerRef = useRef<number | null>(null);
  const scrollAnchorRef = useRef<ScrollAnchor | null>(null);
  const lastFocalRef = useRef<{ x: number; y: number } | null>(null);

  renderScaleRef.current = renderScale;
  displayScaleRef.current = displayScale;

  const registerPageRef = (pageNumber: number, el: HTMLDivElement | null) => {
    if (el) pageRefs.current.set(pageNumber, el);
    else pageRefs.current.delete(pageNumber);
  };

  useEffect(() => {
    let cancelled = false;
    let loadedDoc: PDFDocumentProxy | null = null;

    async function loadPdf() {
      setLoading(true);
      setError(null);
      setPdfDoc(null);
      setCurrentPage(1);

      try {
        const response = await fetch(toVaultUrl(filePath));
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const buffer = await response.arrayBuffer();
        const loadingTask = pdfjsLib.getDocument({
          data: new Uint8Array(buffer),
        });
        loadedDoc = await loadingTask.promise;
        if (cancelled) {
          await loadedDoc.destroy();
          return;
        }
        setPdfDoc(loadedDoc);
        setNumPages(loadedDoc.numPages);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : tGlobal('localPdf.loadError'),
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadPdf();

    return () => {
      cancelled = true;
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      if (loadedDoc) {
        void loadedDoc.destroy();
      }
    };
  }, [filePath]);

  const commitScale = (nextScale: number, focalPoint?: { x: number; y: number }) => {
    const container = scrollContainerRef.current;
    const oldScale = renderScaleRef.current;
    const clamped = clampScale(nextScale);

    if (container && oldScale !== clamped) {
      const focalX = focalPoint?.x ?? container.clientWidth / 2;
      const focalY = focalPoint?.y ?? container.clientHeight / 2;
      scrollAnchorRef.current = {
        oldScale,
        newScale: clamped,
        scrollTop: container.scrollTop,
        scrollLeft: container.scrollLeft,
        focalY,
        focalX,
      };
    }

    setDisplayScale(clamped);
    setRenderScale(clamped);
  };

  useLayoutEffect(() => {
    const anchor = scrollAnchorRef.current;
    const container = scrollContainerRef.current;
    if (!anchor || !container) return;
    scrollAnchorRef.current = null;

    const ratio = anchor.newScale / anchor.oldScale;
    container.scrollTop = Math.max(
      0,
      (anchor.scrollTop + anchor.focalY) * ratio - anchor.focalY,
    );
    container.scrollLeft = Math.max(
      0,
      (anchor.scrollLeft + anchor.focalX) * ratio - anchor.focalX,
    );
  }, [renderScale]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const handleWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      e.stopPropagation();

      // Adaptive sensitivity: smooth for touchpad pinch (small deltaY), responsive for mouse wheel
      const absDelta = Math.abs(e.deltaY);
      const factor =
        absDelta < 40
          ? Math.exp(-e.deltaY * 0.008)
          : Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0014);

      const nextScale = clampScale(displayScaleRef.current * factor);
      if (nextScale === displayScaleRef.current) return;

      const rect = container.getBoundingClientRect();
      lastFocalRef.current = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };

      displayScaleRef.current = nextScale;
      setDisplayScale(nextScale);

      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = window.setTimeout(() => {
        debounceTimerRef.current = null;
        commitScale(displayScaleRef.current, lastFocalRef.current ?? undefined);
      }, ZOOM_COMMIT_DEBOUNCE_MS);
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      container.removeEventListener('wheel', handleWheel);
    };
  }, []);

  const jumpToPage = (target: number) => {
    if (!numPages) return;
    const clamped = Math.max(1, Math.min(numPages, target));
    setCurrentPage(clamped);
    const el = pageRefs.current.get(clamped);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  useEffect(() => {
    if (!pdfJumpRequest || pdfJumpRequest.filePath !== filePath || numPages === 0) {
      return;
    }
    const targetPage = Math.max(1, Math.min(numPages, pdfJumpRequest.pageNumber));
    clearPdfJumpRequest();
    setCurrentPage(targetPage);
    setHighlightedPage(targetPage);

    const timer = window.setTimeout(() => {
      const el = pageRefs.current.get(targetPage);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
    const clearRing = window.setTimeout(() => {
      setHighlightedPage((prev) => (prev === targetPage ? null : prev));
    }, 1500);

    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(clearRing);
    };
  }, [pdfJumpRequest, filePath, numPages, clearPdfJumpRequest]);

  const handleTextSelectionCheck = () => {
    const container = scrollContainerRef.current;
    const selection = window.getSelection();
    if (!container || !selection || selection.isCollapsed) {
      setSelectionPopup(null);
      return;
    }
    const quote = selection.toString().replace(/\s+/g, ' ').trim();
    if (!quote) {
      setSelectionPopup(null);
      return;
    }

    const anchorNode = selection.anchorNode;
    const anchorEl =
      anchorNode instanceof HTMLElement ? anchorNode : anchorNode?.parentElement;
    if (!anchorEl || !container.contains(anchorEl)) {
      setSelectionPopup(null);
      return;
    }

    const pageEl = anchorEl.closest('[data-page-number]');
    const pageNumber = Number(pageEl?.getAttribute('data-page-number') || currentPage);
    const range = selection.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      setSelectionPopup(null);
      return;
    }

    setSelectionPopup({
      x: Math.min(window.innerWidth - 170, Math.max(12, rect.left + rect.width / 2 - 75)),
      y: Math.max(48, rect.top - 38),
      pageNumber,
      quote,
    });
  };

  const handleQuoteToNote = () => {
    if (!selectionPopup) return;
    const inserted = insertPdfQuoteIntoOpenNote({
      filePath,
      pageNumber: selectionPopup.pageNumber,
      quote: selectionPopup.quote,
    });
    if (inserted) {
      showToast(
        tGlobal('pdf.quoteInsertedToast', { page: selectionPopup.pageNumber }),
        'success',
      );
      window.getSelection()?.removeAllRanges();
      setSelectionPopup(null);
    } else {
      showToast(
        tGlobal('pdf.quoteNeedNoteToast'),
        'info',
      );
    }
  };

  const handleScroll = () => {
    const container = scrollContainerRef.current;
    if (!container || numPages === 0) return;
    const containerTop = container.getBoundingClientRect().top;

    let closestPage = 1;
    let closestDistance = Number.POSITIVE_INFINITY;
    for (const [pageNum, el] of pageRefs.current.entries()) {
      const dist = Math.abs(el.getBoundingClientRect().top - containerTop - 24);
      if (dist < closestDistance) {
        closestDistance = dist;
        closestPage = pageNum;
      }
    }
    setCurrentPage(closestPage);
  };

  const previewRatio = displayScale / renderScale;
  const isZoomPreviewing = Math.abs(previewRatio - 1) > 0.001;

  return (
    <div className="flex h-full flex-col bg-[var(--bg-primary)]">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-4 py-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-medium text-[var(--text-primary)]">
            {getBaseName(filePath)}
          </span>
          {numPages > 0 && (
            <span className="text-[var(--text-muted)]">{t('pdf.pagesCount', { count: numPages })}</span>
          )}
        </div>

        <div className="flex items-center gap-3">
          {/* Page navigation */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => jumpToPage(currentPage - 1)}
              className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-xs text-[var(--text-secondary)]">
              {t('pdf.pageLabel')}{' '}
              <strong className="font-medium text-[var(--text-primary)]">
                {currentPage}
              </strong>{' '}
              / {numPages || '-'}
            </span>
            <button
              type="button"
              disabled={currentPage >= numPages}
              onClick={() => jumpToPage(currentPage + 1)}
              className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="h-4 w-px bg-[var(--border-subtle)]" />

          {/* Zoom */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => commitScale(displayScale - 0.15)}
              title={t('pdf.zoomOutTooltip')}
              className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="min-w-[46px] text-center font-mono text-xs text-[var(--text-secondary)]">
              {Math.round(displayScale * 100)}%
            </span>
            <button
              type="button"
              onClick={() => commitScale(displayScale + 0.15)}
              title={t('pdf.zoomInTooltip')}
              className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => commitScale(DEFAULT_SCALE)}
              title={t('pdf.resetZoomTooltip')}
              className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Scrollable pages */}
      <div
        ref={scrollContainerRef}
        onScroll={() => {
          handleScroll();
          if (selectionPopup) setSelectionPopup(null);
        }}
        onMouseUp={handleTextSelectionCheck}
        onKeyUp={handleTextSelectionCheck}
        className="relative flex-1 overflow-auto bg-[var(--bg-secondary)]/50 px-4 py-2"
      >
        {loading && (
          <div className="flex h-full items-center justify-center text-sm text-[var(--text-muted)]">
            {t('pdf.loading')}
          </div>
        )}
        {error && (
          <div className="mx-auto mt-10 max-w-md rounded-lg border border-rose-500/30 bg-rose-500/10 p-4 text-center text-sm text-rose-500">
            {t('pdf.loadError', { error })}
          </div>
        )}
        {pdfDoc && (
          <div
            style={
              isZoomPreviewing
                ? {
                    transform: `scale(${previewRatio})`,
                    transformOrigin: 'top center',
                    willChange: 'transform',
                  }
                : undefined
            }
          >
            {Array.from({ length: numPages }, (_, idx) => (
              <PdfPageItem
                key={`${filePath}-${idx + 1}`}
                pdfDoc={pdfDoc}
                pageNumber={idx + 1}
                scale={renderScale}
                highlighted={highlightedPage === idx + 1}
                registerPageRef={registerPageRef}
              />
            ))}
          </div>
        )}

        {selectionPopup && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleQuoteToNote}
            style={{ left: selectionPopup.x, top: selectionPopup.y }}
            className="fixed z-50 flex items-center gap-1.5 rounded-md border border-[var(--accent)]/60 bg-[var(--bg-elevated)]/95 px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] shadow-xl backdrop-blur-md transition-transform hover:scale-105"
          >
            <Quote className="h-3.5 w-3.5 text-rose-500" />
            <span>{t('pdf.quoteBtn', { page: selectionPopup.pageNumber })}</span>
          </button>
        )}
      </div>
    </div>
  );
}
