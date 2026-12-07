import { useMemo, useState } from 'react';
import { FileText, Image as ImageIcon, Search, Upload, X } from 'lucide-react';
import { useUiStore } from '../../store/useUiStore';
import { useVaultStore } from '../../store/useVaultStore';
import { useTranslation } from '../../store/useLanguageStore';

interface VaultAssetPickerModalProps {
  open: boolean;
  kind: 'image' | 'pdf';
  onClose: () => void;
  onSelect: (relativePath: string) => void;
}

export function VaultAssetPickerModal({
  open,
  kind,
  onClose,
  onSelect,
}: VaultAssetPickerModalProps) {
  const flatFiles = useVaultStore((s) => s.flatFiles);
  const refreshTree = useVaultStore((s) => s.refreshTree);
  const showToast = useUiStore((s) => s.showToast);
  const { t } = useTranslation();

  const [query, setQuery] = useState('');
  const [uploading, setUploading] = useState(false);

  const matchingFiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return flatFiles.filter((file) => {
      if (file.kind !== kind) return false;
      if (!q) return true;
      return (
        file.name.toLowerCase().includes(q) || file.path.toLowerCase().includes(q)
      );
    });
  }, [flatFiles, kind, query]);

  if (!open) return null;

  const handleUploadFile = async (file: File) => {
    setUploading(true);
    try {
      const arrayBuf = await file.arrayBuffer();
      const saved = await window.nobsidian.saveAsset(
        file.name,
        new Uint8Array(arrayBuf),
      );
      await refreshTree();
      onSelect(saved.relativePath);
      onClose();
      showToast(t('assetPicker.savedToast', { path: saved.relativePath }), 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t('assetPicker.saveError'),
        'error',
      );
    } finally {
      setUploading(false);
    }
  };

  const accept =
    kind === 'image' ? 'image/png,image/jpeg,image/webp,image/svg+xml,image/gif' : 'application/pdf';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-none border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {kind === 'image' ? (
              <ImageIcon className="h-4 w-4 text-emerald-500" />
            ) : (
              <FileText className="h-4 w-4 text-rose-500" />
            )}
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              {kind === 'image'
                ? t('assetPicker.titleImage')
                : t('assetPicker.titlePdf')}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-none p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <label className="mt-4 flex cursor-pointer items-center justify-center gap-2 rounded-none border border-dashed border-[var(--border-strong)] bg-[var(--bg-secondary)] px-4 py-3 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]">
          <Upload className="h-4 w-4" />
          <span>
            {uploading
              ? t('common.saving')
              : kind === 'image'
                ? t('assetPicker.uploadLabelImage')
                : t('assetPicker.uploadLabelPdf')}
          </span>
          <input
            type="file"
            accept={accept}
            className="hidden"
            disabled={uploading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleUploadFile(file);
            }}
          />
        </label>

        <div className="mt-4 flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-1.5">
          <Search className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              kind === 'image'
                ? t('assetPicker.searchImage')
                : t('assetPicker.searchPdf')
            }
            className="flex-1 bg-transparent text-xs text-[var(--text-primary)] outline-none"
          />
        </div>

        <div className="mt-2 max-h-56 overflow-y-auto rounded-none border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-1">
          {matchingFiles.length === 0 ? (
            <div className="py-6 text-center text-xs text-[var(--text-muted)]">
              {kind === 'image'
                ? t('assetPicker.emptyImage')
                : t('assetPicker.emptyPdf')}
            </div>
          ) : (
            matchingFiles.map((file) => (
              <button
                key={file.path}
                type="button"
                onClick={() => {
                  onSelect(file.path);
                  onClose();
                }}
                className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-xs hover:bg-[var(--bg-hover)]"
              >
                {kind === 'image' ? (
                  <ImageIcon className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                ) : (
                  <FileText className="h-3.5 w-3.5 shrink-0 text-rose-500" />
                )}
                <span className="truncate font-medium text-[var(--text-primary)]">
                  {file.name}
                </span>
                <span className="ml-auto truncate text-[11px] text-[var(--text-muted)]">
                  {file.path}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
