// Deep Space Scavenger v2 — Entrypoint Packager (Node 22, standard library only)
// Copies static game/ and screenshots/ into MAKEFUN_OUTPUT_DIR (default /output)
// and generates canonical dossier.json via the vendored makefun-game library.

import {
  copyFileSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const ROOT_DIR = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTreeDeterministic(srcDir: string, dstDir: string): void {
  mkdirSync(dstDir, { recursive: true });
  const entries = readdirSync(srcDir, { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith('.'))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

  for (const entry of entries) {
    const srcPath = join(srcDir, entry.name);
    const dstPath = join(dstDir, entry.name);
    const stat = lstatSync(srcPath);
    if (stat.isDirectory()) {
      copyTreeDeterministic(srcPath, dstPath);
    } else if (stat.isFile()) {
      copyFileSync(srcPath, dstPath);
    }
  }
}

function main(): void {
  mkdirSync(OUTPUT_DIR, { recursive: true });

  const outGameDir = join(OUTPUT_DIR, 'game');
  const outShotsDir = join(OUTPUT_DIR, 'screenshots');
  rmSync(outGameDir, { recursive: true, force: true });
  rmSync(outShotsDir, { recursive: true, force: true });

  copyTreeDeterministic(join(ROOT_DIR, 'game'), outGameDir);
  copyTreeDeterministic(join(ROOT_DIR, 'screenshots'), outShotsDir);

  const dossierBytes = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
  writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossierBytes);
}

main();
