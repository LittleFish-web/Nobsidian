import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

function runTsc(tsconfigName) {
  const tscBin = path.resolve(rootDir, 'node_modules', 'typescript', 'bin', 'tsc');
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [tscBin, '-p', tsconfigName, '--noEmit'], {
      cwd: rootDir,
      stdio: 'inherit',
      shell: false,
    });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`tsc -p ${tsconfigName} exited with code ${code}`));
    });
  });
}

async function main() {
  console.log('[typecheck] Checking renderer (tsconfig.json)...');
  await runTsc('tsconfig.json');
  console.log('[typecheck] Checking Electron (tsconfig.electron.json)...');
  await runTsc('tsconfig.electron.json');
  console.log('[typecheck] All checks passed.');
}

main().catch((err) => {
  console.error('[typecheck] Failed:', err.message);
  process.exit(1);
});
