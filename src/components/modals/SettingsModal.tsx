import { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Eye,
  EyeOff,
  Link2,
  LogOut,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useGCalStore } from '../../store/useGCalStore';
import { useUiStore } from '../../store/useUiStore';

export function SettingsModal() {
  const open = useUiStore((s) => s.settingsModalOpen);
  const closeSettingsModal = useUiStore((s) => s.closeSettingsModal);
  const showToast = useUiStore((s) => s.showToast);

  const status = useGCalStore((s) => s.status);
  const calendars = useGCalStore((s) => s.calendars);
  const connecting = useGCalStore((s) => s.connecting);
  const initStatus = useGCalStore((s) => s.initStatus);
  const saveCredentials = useGCalStore((s) => s.saveCredentials);
  const connect = useGCalStore((s) => s.connect);
  const disconnect = useGCalStore((s) => s.disconnect);
  const loadCalendars = useGCalStore((s) => s.loadCalendars);

  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [selectedCalendarId, setSelectedCalendarId] = useState('primary');
  const [showSecret, setShowSecret] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    void initStatus().then(() => {
      const latest = useGCalStore.getState().status;
      setClientId(latest.clientId || '');
      setClientSecret('');
      setSelectedCalendarId(latest.selectedCalendarId || 'primary');
    });
  }, [open, initStatus]);

  useEffect(() => {
    setClientId(status.clientId || '');
    setSelectedCalendarId(status.selectedCalendarId || 'primary');
  }, [status.clientId, status.selectedCalendarId]);

  if (!open) return null;

  const handleSaveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveCredentials({
        clientId,
        ...(clientSecret ? { clientSecret } : {}),
        selectedCalendarId,
      });
      setClientSecret('');
      showToast('Kredensial Google Calendar disimpan aman.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menyimpan kredensial.',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConnect = async () => {
    try {
      if (clientId.trim() && (clientId.trim() !== status.clientId || clientSecret)) {
        await saveCredentials({
          clientId,
          ...(clientSecret ? { clientSecret } : {}),
          selectedCalendarId,
        });
        setClientSecret('');
      }
      const next = await connect();
      showToast(
        `Terhubung ke Google Calendar${next.email ? ` (${next.email})` : ''}.`,
        'success',
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menghubungkan Google Calendar.',
        'error',
      );
    }
  };

  const handleDisconnect = async () => {
    await disconnect();
    showToast('Koneksi Google Calendar diputuskan.', 'info');
  };

  const handleCalendarChange = async (calId: string) => {
    setSelectedCalendarId(calId);
    await saveCredentials({
      clientId: clientId || status.clientId,
      selectedCalendarId: calId,
    });
    showToast('Kalender aktif diperbarui.', 'success');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closeSettingsModal();
      }}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Pengaturan Nobsidian
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Konfigurasi integrasi lokal & layanan eksternal
            </p>
          </div>
          <button
            type="button"
            onClick={closeSettingsModal}
            className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tab bar */}
        <div className="flex border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-5">
          <div className="flex items-center gap-2 border-b-2 border-[var(--accent)] px-1 py-2.5 text-xs font-semibold text-[var(--text-primary)]">
            <Calendar className="h-3.5 w-3.5 text-emerald-500" />
            <span>Google Calendar</span>
          </div>
        </div>

        {/* Content */}
        <div className="space-y-4 p-5 text-xs">
          {/* Status Banner */}
          <div
            className={`flex items-center justify-between rounded-md border px-3.5 py-2.5 ${
              status.connected
                ? 'border-emerald-500/30 bg-emerald-500/10'
                : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {status.connected ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
              ) : (
                <Link2 className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
              )}
              <div>
                <div className="font-semibold text-[var(--text-primary)]">
                  {status.connected
                    ? 'Terhubung ke Google Calendar'
                    : 'Belum Terhubung'}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  {status.connected
                    ? status.email || 'Akun Google aktif'
                    : 'Masukkan OAuth Client ID & Secret (Desktop App) dari Google Cloud Console'}
                </div>
              </div>
            </div>

            {status.connected ? (
              <button
                type="button"
                onClick={() => void handleDisconnect()}
                className="inline-flex items-center gap-1.5 rounded border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-medium text-rose-500 hover:bg-rose-500/20"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Putuskan</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={connecting || (!clientId.trim() && !status.clientId)}
                onClick={() => void handleConnect()}
                className="inline-flex items-center gap-1.5 rounded bg-[var(--accent)] px-3 py-1.5 text-[11px] font-medium text-white hover:opacity-90 disabled:opacity-50"
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>
                  {connecting ? 'Menunggu Browser...' : 'Hubungkan Google Calendar'}
                </span>
              </button>
            )}
          </div>

          {/* Credentials Form */}
          <form onSubmit={(e) => void handleSaveCredentials(e)} className="space-y-3">
            <div>
              <label className="mb-1 block font-medium text-[var(--text-secondary)]">
                OAuth Client ID
              </label>
              <input
                type="text"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                placeholder="1234567890-xxxx.apps.googleusercontent.com"
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-primary)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="font-medium text-[var(--text-secondary)]">
                  OAuth Client Secret
                </label>
                {status.hasClientSecret && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-emerald-500">
                    <ShieldCheck className="h-3 w-3" />
                    Tersimpan terenkripsi (safeStorage)
                  </span>
                )}
              </div>
              <div className="relative">
                <input
                  type={showSecret ? 'text' : 'password'}
                  value={clientSecret}
                  onChange={(e) => setClientSecret(e.target.value)}
                  placeholder={
                    status.hasClientSecret
                      ? '•••••••••••••••• (kosongkan jika tidak ingin mengganti)'
                      : 'GOCSPX-...'
                  }
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-primary)] px-3 py-1.5 pr-9 font-mono text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
                <button
                  type="button"
                  onClick={() => setShowSecret((s) => !s)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  {showSecret ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-[var(--text-muted)]">
                OAuth PKCE loopback: <code className="font-mono">http://127.0.0.1</code>
              </span>
              <button
                type="submit"
                disabled={saving}
                className="rounded border border-[var(--border-strong)] bg-[var(--bg-secondary)] px-3 py-1.5 font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : 'Simpan Kredensial'}
              </button>
            </div>
          </form>

          {/* Calendar Picker */}
          {status.connected && (
            <div className="border-t border-[var(--border-subtle)] pt-3">
              <div className="mb-1.5 flex items-center justify-between">
                <label className="font-medium text-[var(--text-secondary)]">
                  Kalender Tujuan
                </label>
                <button
                  type="button"
                  onClick={() => void loadCalendars()}
                  className="text-[11px] text-[var(--accent)] hover:underline"
                >
                  Muat Ulang Daftar
                </button>
              </div>
              <select
                value={selectedCalendarId}
                onChange={(e) => void handleCalendarChange(e.target.value)}
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-primary)] px-3 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
              >
                {calendars.length === 0 ? (
                  <option value="primary">Primary Calendar (primary)</option>
                ) : (
                  calendars.map((cal) => (
                    <option key={cal.id} value={cal.id}>
                      {cal.summary} {cal.primary ? '(Primary)' : ''}
                    </option>
                  ))
                )}
              </select>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
