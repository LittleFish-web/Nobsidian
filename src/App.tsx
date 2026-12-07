import { useEffect } from 'react';
import { AppShell } from './components/layout/AppShell';
import { WelcomeVaultScreen } from './components/layout/WelcomeVaultScreen';
import { QuickCaptureWindow } from './components/quickcapture/QuickCaptureWindow';
import { initLanguageSync, useTranslation } from './store/useLanguageStore';
import { useVaultStore } from './store/useVaultStore';

const IS_QUICK_CAPTURE =
  typeof window !== 'undefined' &&
  (window.location.hash.startsWith('#/quick-capture') ||
    window.location.hash === '#quick-capture' ||
    new URLSearchParams(window.location.search).get('window') === 'quick-capture');

export function App() {
  const { t } = useTranslation();
  const vault = useVaultStore((s) => s.vault);
  const initialized = useVaultStore((s) => s.initialized);
  const initVault = useVaultStore((s) => s.initVault);

  useEffect(() => {
    const cleanup = initLanguageSync();
    return cleanup;
  }, []);

  useEffect(() => {
    if (!IS_QUICK_CAPTURE) {
      void initVault();
    }
  }, [initVault]);

  if (IS_QUICK_CAPTURE) {
    return <QuickCaptureWindow />;
  }

  if (!initialized) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[var(--bg-primary)] text-sm text-[var(--text-muted)]">
        {t('app.loading')}
      </div>
    );
  }

  if (!vault) {
    return <WelcomeVaultScreen />;
  }

  return <AppShell />;
}

export default App;
