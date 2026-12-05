import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildElectron } from './build-electron.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const require = createRequire(import.meta.url);

const DEV_SERVER_URL = 'http://127.0.0.1:5173';

function waitForServer(url, timeoutMs = 30000) {
  const startedAt = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve();
      });
      req.on('error', () => {
        if (Date.now() - startedAt > timeoutMs) {
          reject(new Error(`Timed out waiting for Vite dev server at ${url}`));
          return;
        }
        setTimeout(check, 250);
      });
      req.setTimeout(1500, () => {
        req.destroy();
      });
    };
    check();
  });
}

function killChild(child) {
  if (!child || child.killed) return;
  try {
    child.kill('SIGTERM');
  } catch {
    // Ignore errors when child already exited
  }
}

async function main() {
  const viteBin = path.resolve(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');
  const electronBinary = require('electron');
  const mainEntry = path.resolve(rootDir, 'dist-electron', 'main.cjs');

  console.log('[dev] Starting Vite dev server...');
  const viteProcess = spawn(
    process.execPath,
    [viteBin, '--host', '127.0.0.1', '--port', '5173', '--strictPort'],
    {
      cwd: rootDir,
      stdio: 'inherit',
      shell: false,
    },
  );

  let electronProcess = null;
  let electronWatcher = null;
  let shuttingDown = false;

  const shutdown = async (exitCode = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    killChild(electronProcess);
    killChild(viteProcess);
    if (electronWatcher) {
      await electronWatcher.dispose().catch(() => {});
    }
    process.exit(exitCode);
  };

  process.on('SIGINT', () => void shutdown(0));
  process.on('SIGTERM', () => void shutdown(0));

  viteProcess.on('exit', (code) => {
    if (!shuttingDown) {
      console.error(`[dev] Vite exited unexpectedly with code ${code ?? 1}`);
      void shutdown(code ?? 1);
    }
  });

  console.log('[dev] Building Electron main and preload...');
  try {
    electronWatcher = await buildElectron({ watch: true });
    await waitForServer(DEV_SERVER_URL);
  } catch (err) {
    console.error('[dev] Failed before Electron launch:', err);
    await shutdown(1);
    return;
  }

  console.log(`[dev] Vite ready at ${DEV_SERVER_URL}. Launching Electron...`);

  electronProcess = spawn(electronBinary, [mainEntry], {
    cwd: rootDir,
    stdio: 'inherit',
    shell: false,
    env: {
      ...process.env,
      VITE_DEV_SERVER_URL: DEV_SERVER_URL,
      NODE_ENV: 'development',
    },
  });

  electronProcess.on('error', (err) => {
    console.error('[dev] Failed to launch Electron:', err);
    void shutdown(1);
  });

  electronProcess.on('exit', (code) => {
    void shutdown(code ?? 0);
  });
}

main().catch((err) => {
  console.error('[dev] Fatal error:', err);
  process.exit(1);
});
