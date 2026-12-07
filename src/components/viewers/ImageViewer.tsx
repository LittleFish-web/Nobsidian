import { useRef, useState } from 'react';
import { Maximize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { getBaseName, toVaultUrl } from '../../lib/vaultUrl';
import { useTranslation } from '../../store/useLanguageStore';

interface ImageViewerProps {
  filePath: string;
}

export function ImageViewer({ filePath }: ImageViewerProps) {
  const { t } = useTranslation();
  const [scale, setScale] = useState(1);
  const [fitMode, setFitMode] = useState(true);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dimensions, setDimensions] = useState<{ w: number; h: number } | null>(null);
  const draggingRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(
    null,
  );

  const src = toVaultUrl(filePath);
  const fileName = getBaseName(filePath);

  const zoomIn = () => {
    setFitMode(false);
    setScale((prev) => Math.min(5, Number((prev + 0.25).toFixed(2))));
  };

  const zoomOut = () => {
    setFitMode(false);
    setScale((prev) => Math.max(0.25, Number((prev - 0.25).toFixed(2))));
  };

  const resetZoom = () => {
    setFitMode(false);
    setScale(1);
    setPan({ x: 0, y: 0 });
  };

  const setFitScreen = () => {
    setFitMode(true);
    setScale(1);
    setPan({ x: 0, y: 0 });
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    setFitMode(false);
    const delta = e.deltaY < 0 ? 0.15 : -0.15;
    setScale((prev) => Math.min(5, Math.max(0.25, Number((prev + delta).toFixed(2)))));
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (fitMode && scale === 1) return;
    draggingRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!draggingRef.current) return;
    setPan({
      x: draggingRef.current.origX + (e.clientX - draggingRef.current.startX),
      y: draggingRef.current.origY + (e.clientY - draggingRef.current.startY),
    });
  };

  const handleMouseUp = () => {
    draggingRef.current = null;
  };

  return (
    <div className="flex h-full flex-col bg-[var(--bg-primary)]">
      {/* Toolbar */}
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-4 py-2">
        <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
          <span className="font-medium text-[var(--text-primary)]">{fileName}</span>
          {dimensions && (
            <span className="rounded bg-[var(--bg-hover)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-muted)]">
              {dimensions.w} × {dimensions.h}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={zoomOut}
            title={t('image.zoomOutTooltip')}
            className="rounded p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="min-w-[52px] text-center font-mono text-xs text-[var(--text-secondary)]">
            {fitMode ? 'Fit' : `${Math.round(scale * 100)}%`}
          </span>
          <button
            type="button"
            onClick={zoomIn}
            title={t('image.zoomInTooltip')}
            className="rounded p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={setFitScreen}
            title={t('image.fitScreenTooltip')}
            className="rounded p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={resetZoom}
            title={t('image.resetZoomTooltip')}
            className="flex items-center gap-1 rounded px-2 py-1 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t('common.reset')}</span>
          </button>
        </div>
      </div>

      {/* Canvas */}
      <div
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className={`relative flex flex-1 items-center justify-center overflow-hidden bg-[var(--bg-primary)] p-6 select-none ${
          fitMode ? '' : 'cursor-grab active:cursor-grabbing'
        }`}
      >
        <img
          src={src}
          alt={fileName}
          draggable={false}
          onLoad={(e) => {
            const img = e.currentTarget;
            setDimensions({ w: img.naturalWidth, h: img.naturalHeight });
          }}
          style={{
            transform: fitMode
              ? 'none'
              : `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
            transformOrigin: 'center center',
          }}
          className={
            fitMode
              ? 'max-h-full max-w-full rounded-md object-contain shadow-sm'
              : 'max-w-none rounded-md shadow-sm transition-transform duration-75'
          }
        />
      </div>
    </div>
  );
}
