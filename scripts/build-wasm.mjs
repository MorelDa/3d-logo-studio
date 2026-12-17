#!/usr/bin/env node
/**
 * Rebuilds the Rust/WASM contour engine into src/wasm/pkg.
 *
 * The compiled output (JS glue + .wasm binary) is committed to the repository,
 * so neither `npm run build` nor Vercel need Rust or wasm-pack at deploy time.
 * Run this script only when wasm/src/lib.rs changes:
 *
 *   npm run build:wasm
 *
 * wasm-pack resolution order:
 *   1. WASM_PACK_BIN environment variable
 *   2. tools/wasm-pack-<target>/wasm-pack(.exe) (local toolchain, git-ignored)
 *   3. wasm-pack on PATH (cargo install wasm-pack)
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const wasmDir = join(root, 'wasm');
const outDir = join(root, 'src', 'wasm', 'pkg');
const exeName = process.platform === 'win32' ? 'wasm-pack.exe' : 'wasm-pack';

function findInTools() {
  const toolsDir = join(root, 'tools');
  if (!existsSync(toolsDir)) return null;
  const direct = join(toolsDir, `wasm-pack-${process.env.TARGET ?? ''}`);
  // Prefer the versioned folder matching the current platform, then any folder containing wasm-pack.
  if (process.env.TARGET && existsSync(join(direct, exeName))) return join(direct, exeName);
  for (const entry of readdirSync(toolsDir)) {
    if (!entry.startsWith('wasm-pack')) continue;
    const candidate = join(toolsDir, entry, exeName);
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

function resolveWasmPack() {
  if (process.env.WASM_PACK_BIN && existsSync(process.env.WASM_PACK_BIN)) {
    return process.env.WASM_PACK_BIN;
  }
  const local = findInTools();
  if (local) return local;
  const probe = spawnSync(exeName, ['--version'], { stdio: 'ignore', shell: process.platform === 'win32' });
  if (probe.status === 0) return exeName;
  return null;
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: 'inherit', cwd: root, ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`Command failed (${result.status}): ${command} ${args.join(' ')}`);
  }
}

const wasmPack = resolveWasmPack();
if (!wasmPack) {
  console.error('wasm-pack was not found.');
  console.error('Install it with:  cargo install wasm-pack');
  console.error('or download a release into tools/wasm-pack-<target>/ or set WASM_PACK_BIN.');
  process.exit(1);
}

console.log(`[build-wasm] using ${wasmPack}`);
console.log('[build-wasm] building wasm/ -> src/wasm/pkg (target web, release)');

try {
  run(wasmPack, [
    'build',
    'wasm',
    '--target',
    'web',
    '--out-dir',
    '../src/wasm/pkg',
    '--out-name',
    'logo_engine',
    '--release',
  ]);

  // wasm-pack writes a .gitignore inside pkg/ that excludes the compiled files.
  // The WASM output is committed on purpose so builds never need Rust.
  const ignored = join(outDir, '.gitignore');
  if (existsSync(ignored)) rmSync(ignored);

  for (const file of ['logo_engine.js', 'logo_engine_bg.wasm', 'logo_engine.d.ts']) {
    if (!existsSync(join(outDir, file))) {
      throw new Error(`Expected build artifact is missing: src/wasm/pkg/${file}`);
    }
  }
  console.log('[build-wasm] done. Output committed in src/wasm/pkg');
  console.log('[build-wasm] verify with: node scripts/verify-wasm.mjs');
} catch (error) {
  console.error('[build-wasm] failed:', error instanceof Error ? error.message : error);
  process.exit(1);
}
