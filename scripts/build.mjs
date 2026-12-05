import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildElectron } from './build-electron.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

function runNodeScript(scriptPath, args = []) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [scriptPath, ...args], {
      cwd: rootDir,
      stdio: 'inherit',
      shell: false,
    });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${path.basename(scriptPath)} exited with code ${code}`));
    });
  });
}

async function main() {
  const viteBin = path.resolve(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');
  console.log('[build] Building renderer with Vite...');
  await runNodeScript(viteBin, ['build']);

  console.log('[build] Building Electron main and preload...');
  await buildElectron();
  console.log('[build] Completed successfully.');
}

main().catch((err) => {
  console.error('[build] Failed:', err);
  process.exit(1);
});
