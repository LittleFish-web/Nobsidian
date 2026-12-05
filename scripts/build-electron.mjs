import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

/**
 * Bundles Electron main and preload scripts into CommonJS outputs in dist-electron/.
 * Uses esbuild directly in-process so paths with spaces never pass through a shell.
 */
export async function buildElectron({ watch = false } = {}) {
  const sharedOptions = {
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node20',
    sourcemap: true,
    external: ['electron'],
    logLevel: 'info',
  };

  const mainOptions = {
    ...sharedOptions,
    entryPoints: [path.resolve(rootDir, 'electron', 'main.ts')],
    outfile: path.resolve(rootDir, 'dist-electron', 'main.cjs'),
  };

  const preloadOptions = {
    ...sharedOptions,
    entryPoints: [path.resolve(rootDir, 'electron', 'preload.ts')],
    outfile: path.resolve(rootDir, 'dist-electron', 'preload.cjs'),
  };

  if (watch) {
    const [mainCtx, preloadCtx] = await Promise.all([
      esbuild.context(mainOptions),
      esbuild.context(preloadOptions),
    ]);
    await Promise.all([mainCtx.watch(), preloadCtx.watch()]);
    return {
      dispose: async () => {
        await Promise.all([mainCtx.dispose(), preloadCtx.dispose()]);
      },
    };
  }

  await Promise.all([
    esbuild.build(mainOptions),
    esbuild.build(preloadOptions),
  ]);
  return null;
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectRun) {
  buildElectron({ watch: process.argv.includes('--watch') }).catch((err) => {
    console.error('[build-electron] Failed:', err);
    process.exit(1);
  });
}
