import { Shapes } from 'lucide-react';
import { getBaseName } from '../../lib/vaultUrl';

interface CanvasPlaceholderProps {
  filePath: string;
}

export function CanvasPlaceholder({ filePath }: CanvasPlaceholderProps) {
  return (
    <div className="flex h-full items-center justify-center bg-[var(--bg-primary)] p-8">
      <div className="max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-7 text-center">
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/15 text-violet-500">
          <Shapes className="h-5 w-5" />
        </div>
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          {getBaseName(filePath)}
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
          File <code className="font-mono">.canvas.json</code> terdeteksi. Kanvas
          gambar interaktif berbasis Excalidraw akan hadir di Fase 3.
        </p>
      </div>
    </div>
  );
}
