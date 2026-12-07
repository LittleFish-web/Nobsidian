import { spawn } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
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

async function copyPackagedRuntimeAssets() {
  const katexSrc = path.resolve(rootDir, 'node_modules', 'katex', 'dist');
  const katexDest = path.resolve(rootDir, 'dist', 'katex');
  const katexFontsSrc = path.join(katexSrc, 'fonts');
  const katexFontsDest = path.join(katexDest, 'fonts');

  if (fs.existsSync(path.join(katexSrc, 'katex.min.css'))) {
    await fsp.mkdir(katexFontsDest, { recursive: true });
    await fsp.copyFile(
      path.join(katexSrc, 'katex.min.css'),
      path.join(katexDest, 'katex.min.css'),
    );
    if (fs.existsSync(katexFontsSrc)) {
      const fontFiles = await fsp.readdir(katexFontsSrc);
      for (const file of fontFiles) {
        if (file.toLowerCase().endsWith('.woff2')) {
          await fsp.copyFile(
            path.join(katexFontsSrc, file),
            path.join(katexFontsDest, file),
          );
        }
      }
    }
  }

  const excalidrawAssetsSrc = path.resolve(
    rootDir,
    'node_modules',
    '@excalidraw',
    'excalidraw',
    'dist',
    'excalidraw-assets',
  );
  const excalidrawAssetsDest = path.resolve(rootDir, 'dist', 'excalidraw-assets');
  if (fs.existsSync(excalidrawAssetsSrc)) {
    await fsp.cp(excalidrawAssetsSrc, excalidrawAssetsDest, { recursive: true });
  }
}

async function main() {
  const viteBin = path.resolve(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');
  console.log('[build] Building renderer with Vite...');
  await runNodeScript(viteBin, ['build']);

  console.log('[build] Copying KaTeX & Excalidraw production assets...');
  await copyPackagedRuntimeAssets();

  console.log('[build] Building Electron main and preload...');
  await buildElectron();
  console.log('[build] Completed successfully.');
}

main().catch((err) => {
  console.error('[build] Failed:', err);
  process.exit(1);
});
