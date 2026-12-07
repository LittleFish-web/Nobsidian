import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

function runNodeScript(scriptPath, args = []) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [scriptPath, ...args], {
      cwd: rootDir,
      stdio: 'inherit',
      shell: false,
      env: {
        ...process.env,
        CSC_IDENTITY_AUTO_DISCOVERY: 'false',
      },
    });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${path.basename(scriptPath)} exited with code ${code}`));
    });
  });
}

function getTargetArg() {
  const idx = process.argv.indexOf('--target');
  if (idx !== -1 && process.argv[idx + 1]) {
    const val = process.argv[idx + 1].trim().toLowerCase();
    if (val === 'portable' || val === 'nsis') return val;
  }
  return 'nsis';
}

async function main() {
  const target = getTargetArg();
  const iconPng = path.resolve(rootDir, 'build', 'icon.png');
  const iconIco = path.resolve(rootDir, 'build', 'icon.ico');

  if (!fs.existsSync(iconPng) || !fs.existsSync(iconIco)) {
    console.log('[dist] Generating app icons...');
    await runNodeScript(path.resolve(rootDir, 'scripts', 'generate-icons.mjs'));
  }

  console.log('[dist] Building application (Vite + Electron)...');
  await runNodeScript(path.resolve(rootDir, 'scripts', 'build.mjs'));

  const builderCli = path.resolve(rootDir, 'node_modules', 'electron-builder', 'cli.js');
  if (!fs.existsSync(builderCli)) {
    throw new Error('electron-builder tidak ditemukan di node_modules.');
  }

  console.log(`[dist] Packaging Windows (${target}, x64)...`);
  await runNodeScript(builderCli, ['--win', target, '--x64']);
  console.log(`[dist] Packaging selesai di folder release/.`);
}

main().catch((err) => {
  console.error('[dist] Failed:', err);
  process.exit(1);
});
