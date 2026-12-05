import { useEffect, useState } from 'react';
import { FileText, LayoutTemplate, Sparkles, X } from 'lucide-react';
import { stripKnownExtension } from '../../lib/vaultUrl';
import { useUiStore } from '../../store/useUiStore';
import { useVaultStore } from '../../store/useVaultStore';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';

export function TemplatePickerModal() {
  const open = useUiStore((s) => s.templateModalOpen);
  const targetDir = useUiStore((s) => s.templateTargetDir);
  const closeTemplateModal = useUiStore((s) => s.closeTemplateModal);
  const showToast = useUiStore((s) => s.showToast);

  const templates = useVaultStore((s) => s.templates);
  const createNoteFromTemplate = useVaultStore((s) => s.createNoteFromTemplate);
  const seedStarterTemplates = useVaultStore((s) => s.seedStarterTemplates);
  const openFile = useWorkspaceStore((s) => s.openFile);

  const [selectedTemplate, setSelectedTemplate] = useState<string>('');
  const [title, setTitle] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle('');
      setSelectedTemplate(templates[0]?.path || '');
    }
  }, [open, templates]);

  if (!open) return null;

  const handleSeed = async () => {
    await seedStarterTemplates();
    showToast('Contoh template dibuat di folder _templates/', 'success');
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTemplate) return;
    setCreating(true);
    try {
      const noteTitle =
        title.trim() ||
        stripKnownExtension(
          templates.find((t) => t.path === selectedTemplate)?.name || 'Catatan Baru',
        );
      const createdPath = await createNoteFromTemplate(
        selectedTemplate,
        noteTitle,
        targetDir,
      );
      openFile(createdPath, 'note');
      closeTemplateModal();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal membuat catatan dari template.',
        'error',
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closeTemplateModal();
      }}
    >
      <div className="w-full max-w-lg rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5 shadow-2xl">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-500/15 text-violet-500">
              <LayoutTemplate className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Buat Halaman dari Template
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Membaca file .note.json dari folder _templates/
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeTemplateModal}
            className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {templates.length === 0 ? (
          <div className="mt-5 rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-secondary)] p-6 text-center">
            <p className="text-sm text-[var(--text-secondary)]">
              Belum ada template di folder <code className="font-mono">_templates/</code>.
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Anda bisa membuat catatan di dalam <code className="font-mono">_templates/</code>{' '}
              dengan placeholder <code className="font-mono">{'{{title}}'}</code> atau{' '}
              <code className="font-mono">{'{{date}}'}</code>.
            </p>
            <button
              type="button"
              onClick={() => void handleSeed()}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-medium text-white hover:opacity-90"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Buat 2 Contoh Template</span>
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleCreate(e)} className="mt-4 space-y-4">
            <div className="max-h-52 space-y-1 overflow-y-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-1.5">
              {templates.map((tpl) => {
                const active = tpl.path === selectedTemplate;
                return (
                  <button
                    key={tpl.path}
                    type="button"
                    onClick={() => setSelectedTemplate(tpl.path)}
                    className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm transition-colors ${
                      active
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                        : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <FileText className="h-4 w-4 shrink-0" />
                    <span className="truncate">{stripKnownExtension(tpl.name)}</span>
                    <span className="ml-auto truncate text-[11px] text-[var(--text-muted)]">
                      {tpl.path}
                    </span>
                  </button>
                );
              })}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                Judul Catatan Baru
              </label>
              <input
                autoFocus
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Misal: Rapat Sprint Mingguan"
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-primary)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={closeTemplateModal}
                className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={creating || !selectedTemplate}
                className="rounded-lg bg-[var(--accent)] px-4 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
              >
                {creating ? 'Membuat...' : 'Buat dari Template'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
