import { useEffect } from 'react';
import { AppShell } from './components/layout/AppShell';
import { WelcomeVaultScreen } from './components/layout/WelcomeVaultScreen';
import { useVaultStore } from './store/useVaultStore';

export function App() {
  const vault = useVaultStore((s) => s.vault);
  const initialized = useVaultStore((s) => s.initialized);
  const initVault = useVaultStore((s) => s.initVault);

  useEffect(() => {
    void initVault();
  }, [initVault]);

  if (!initialized) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[var(--bg-primary)] text-sm text-[var(--text-muted)]">
        Memuat Nobsidian...
      </div>
    );
  }

  if (!vault) {
    return <WelcomeVaultScreen />;
  }

  return <AppShell />;
}
export default App;
