import { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Eye,
  EyeOff,
  FolderOpen,
  Globe,
  Link2,
  LogOut,
  Palette,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useGCalStore } from '../../store/useGCalStore';
import { useTranslation } from '../../store/useLanguageStore';
import { useSnippetStore } from '../../store/useSnippetStore';
import { useUiStore } from '../../store/useUiStore';

export function SettingsModal() {
  const { t, lang, setLanguage } = useTranslation();
  const open = useUiStore((s) => s.settingsModalOpen);
  const settingsTab = useUiStore((s) => s.settingsTab);
  const setSettingsTab = useUiStore((s) => s.setSettingsTab);
  const closeSettingsModal = useUiStore((s) => s.closeSettingsModal);
  const showToast = useUiStore((s) => s.showToast);

  const snippets = useSnippetStore((s) => s.snippets);
  const snippetsLoading = useSnippetStore((s) => s.loading);
  const loadSnippets = useSnippetStore((s) => s.loadSnippets);
  const toggleSnippet = useSnippetStore((s) => s.toggleSnippet);
  const openSnippetsFolder = useSnippetStore((s) => s.openSnippetsFolder);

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
    void loadSnippets();
    void initStatus().then(() => {
      const latest = useGCalStore.getState().status;
      setClientId(latest.clientId || '');
      setClientSecret('');
      setSelectedCalendarId(latest.selectedCalendarId || 'primary');
    });
  }, [open, initStatus, loadSnippets]);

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
      showToast(t('settings.gcalSavedToast'), 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t('settings.gcalSaveError'),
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
        t('settings.gcalConnectedToast', {
          email: next.email ? ` (${next.email})` : '',
        }),
        'success',
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t('settings.gcalConnectError'),
        'error',
      );
    }
  };

  const handleDisconnect = async () => {
    await disconnect();
    showToast(t('settings.gcalDisconnectedToast'), 'info');
  };

  const handleCalendarChange = async (calId: string) => {
    setSelectedCalendarId(calId);
    await saveCredentials({
      clientId: clientId || status.clientId,
      selectedCalendarId: calId,
    });
    showToast(t('settings.gcalCalendarUpdatedToast'), 'success');
  };

  return (
    <div
      className="nobsidian-animate-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closeSettingsModal();
      }}
    >
      <div className="nobsidian-animate-pop w-full max-w-xl overflow-hidden rounded-none border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {t('settings.title')}
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              {t('settings.subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={closeSettingsModal}
            aria-label={t('common.close')}
            className="rounded-none p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tab bar */}
        <div className="flex gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-5">
          <button
            type="button"
            onClick={() => setSettingsTab('general')}
            className={`flex items-center gap-2 border-b-2 px-1 py-2.5 text-xs font-semibold transition-colors ${
              settingsTab === 'general'
                ? 'border-[var(--accent)] text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Globe className="h-3.5 w-3.5 text-sky-500" />
            <span>{t('settings.tabGeneral')}</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsTab('gcal')}
            className={`flex items-center gap-2 border-b-2 px-1 py-2.5 text-xs font-semibold transition-colors ${
              settingsTab === 'gcal'
                ? 'border-[var(--accent)] text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Calendar className="h-3.5 w-3.5 text-emerald-500" />
            <span>{t('settings.tabGCal')}</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsTab('snippets')}
            className={`flex items-center gap-2 border-b-2 px-1 py-2.5 text-xs font-semibold transition-colors ${
              settingsTab === 'snippets'
                ? 'border-[var(--accent)] text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Palette className="h-3.5 w-3.5 text-violet-500" />
            <span>{t('settings.tabSnippets')}</span>
          </button>
        </div>

        {/* Content */}
        {settingsTab === 'general' ? (
          <div className="space-y-4 p-5 text-xs">
            <div className="border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-4">
              <div className="font-semibold text-[var(--text-primary)]">
                {t('settings.langTitle')}
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-muted)]">
                {t('settings.langDesc')}
              </p>

              <div className="mt-3 grid grid-cols-2 border border-[var(--border-strong)] bg-[var(--bg-primary)]">
                <button
                  type="button"
                  onClick={() => setLanguage('id')}
                  aria-pressed={lang === 'id'}
                  className={`rounded-none px-3 py-2 text-xs font-semibold transition-colors ${
                    lang === 'id'
                      ? 'bg-[var(--accent)] text-white'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t('settings.langId')} (ID)
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('en')}
                  aria-pressed={lang === 'en'}
                  className={`rounded-none border-l border-[var(--border-strong)] px-3 py-2 text-xs font-semibold transition-colors ${
                    lang === 'en'
                      ? 'bg-[var(--accent)] text-white'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t('settings.langEn')} (EN)
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-3">
              <div>
                <div className="font-semibold text-[var(--text-primary)]">
                  {t('settings.appInfoTitle')}
                </div>
                <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                  {t('settings.appInfoDesc')}
                </div>
              </div>
              <span className="rounded-none border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2.5 py-1 font-mono text-[11px] font-semibold text-[var(--text-primary)]">
                Nobsidian v1.1.0
              </span>
            </div>
          </div>
        ) : settingsTab === 'snippets' ? (
          <div className="space-y-4 p-5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-2.5">
              <div>
                <div className="font-semibold text-[var(--text-primary)]">
                  {t('settings.snippetsTitle')}
                </div>
                <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                  {t('settings.snippetsDesc')}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void loadSnippets()}
                  disabled={snippetsLoading}
                  className="inline-flex items-center gap-1.5 rounded-none border border-[var(--border-strong)] bg-[var(--bg-primary)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${snippetsLoading ? 'animate-spin' : ''}`}
                  />
                  <span>{t('common.refresh')}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void openSnippetsFolder().catch((err) => {
                      showToast(
                        err instanceof Error
                          ? err.message
                          : t('settings.openSnippetsError'),
                        'error',
                      );
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-none bg-[var(--accent)] px-3 py-1 text-[11px] font-medium text-white hover:opacity-90"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  <span>{t('settings.openSnippetsFolder')}</span>
                </button>
              </div>
            </div>

            {snippets.length === 0 ? (
              <div className="border border-dashed border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-8 text-center text-xs text-[var(--text-muted)]">
                {t('settings.snippetsEmpty')}
              </div>
            ) : (
              <div className="max-h-64 divide-y divide-[var(--border-subtle)] overflow-y-auto border border-[var(--border-subtle)] bg-[var(--bg-primary)]">
                {snippets.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-mono text-xs font-medium text-[var(--text-primary)]">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {item.enabled
                          ? t('settings.snippetEnabled')
                          : t('settings.snippetDisabled')}
                      </div>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={item.enabled}
                      onClick={() => void toggleSnippet(item.name, !item.enabled)}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                        item.enabled
                          ? 'border-[var(--accent)] bg-[var(--accent)]'
                          : 'border-[var(--border-strong)] bg-[var(--bg-secondary)]'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                          item.enabled ? 'translate-x-4' : 'translate-x-0.5'
                        }`}
                      />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
        <div className="space-y-4 p-5 text-xs">
          {/* Status Banner */}
          <div
            className={`flex items-center justify-between rounded-none border px-3.5 py-2.5 ${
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
                    ? t('settings.gcalConnected')
                    : t('settings.gcalDisconnected')}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  {status.connected
                    ? status.email || t('settings.gcalActiveAccount')
                    : t('settings.gcalPromptSecret')}
                </div>
              </div>
            </div>

            {status.connected ? (
              <button
                type="button"
                onClick={() => void handleDisconnect()}
                className="inline-flex items-center gap-1.5 rounded-none border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-medium text-rose-500 hover:bg-rose-500/20"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{t('settings.gcalDisconnect')}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={connecting || (!clientId.trim() && !status.clientId)}
                onClick={() => void handleConnect()}
                className="inline-flex items-center gap-1.5 rounded-none bg-[var(--accent)] px-3 py-1.5 text-[11px] font-medium text-white hover:opacity-90 disabled:opacity-50"
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>
                  {connecting
                    ? t('settings.gcalConnecting')
                    : t('settings.gcalConnect')}
                </span>
              </button>
            )}
          </div>

          {/* Credentials Form */}
          <form onSubmit={(e) => void handleSaveCredentials(e)} className="space-y-3">
            <div>
              <label className="mb-1 block font-medium text-[var(--text-secondary)]">
                {t('settings.gcalClientId')}
              </label>
              <input
                type="text"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                placeholder="1234567890-xxxx.apps.googleusercontent.com"
                className="w-full rounded-none border border-[var(--border-strong)] bg-[var(--bg-primary)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="font-medium text-[var(--text-secondary)]">
                  {t('settings.gcalClientSecret')}
                </label>
                {status.hasClientSecret && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-emerald-500">
                    <ShieldCheck className="h-3 w-3" />
                    {t('settings.gcalEncrypted')}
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
                      ? t('settings.gcalSecretPlaceholderSaved')
                      : 'GOCSPX-...'
                  }
                  className="w-full rounded-none border border-[var(--border-strong)] bg-[var(--bg-primary)] px-3 py-1.5 pr-9 font-mono text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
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
                className="rounded-none border border-[var(--border-strong)] bg-[var(--bg-secondary)] px-3 py-1.5 font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-50"
              >
                {saving ? t('common.saving') : t('settings.gcalSaveBtn')}
              </button>
            </div>
          </form>

          {/* Calendar Picker */}
          {status.connected && (
            <div className="border-t border-[var(--border-subtle)] pt-3">
              <div className="mb-1.5 flex items-center justify-between">
                <label className="font-medium text-[var(--text-secondary)]">
                  {t('settings.gcalTargetCalendar')}
                </label>
                <button
                  type="button"
                  onClick={() => void loadCalendars()}
                  className="text-[11px] text-[var(--accent)] hover:underline"
                >
                  {t('settings.gcalReloadCalendars')}
                </button>
              </div>
              <select
                value={selectedCalendarId}
                onChange={(e) => void handleCalendarChange(e.target.value)}
                className="w-full rounded-none border border-[var(--border-strong)] bg-[var(--bg-primary)] px-3 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
              >
                {calendars.length === 0 ? (
                  <option value="primary">{t('settings.gcalPrimaryDefault')}</option>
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
        )}
      </div>
    </div>
  );
}
