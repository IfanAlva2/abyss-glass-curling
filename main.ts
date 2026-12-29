// Abyss Glass Curling — entry runner.
//
// What the judges receive is a self-contained folder, so this script does
// three small jobs in order:
//   1. decide where that folder lives (env override, else /output),
//   2. stage the playable game and its screenshots into it,
//   3. ask the vendored dossier builder to describe the staged copy and
//      persist its verdict as dossier.json next to the game.
//
// If the builder refuses the staged copy (oversized screenshot, too many
// files, ...), the refusal is printed and the process exits non-zero so
// the failure is loud instead of shipping a half-described entry.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

/** Directory this file sits in; game/ and screenshots/ live beside it. */
const HERE = dirname(fileURLToPath(import.meta.url));

/** Subfolders that make up the submitted entry, copied verbatim. */
const STAGED_PARTS = ['game', 'screenshots'] as const;

/**
 * Size budget handed to the dossier builder. Screenshots are capped at
 * four images of at most 256 KiB each; the remaining numbers bound the
 * text payload and the game tree so a stray asset cannot bloat the entry.
 */
const DOSSIER_LIMITS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Output location: MAKEFUN_OUTPUT_DIR when set, otherwise /output. */
function outputDirectory(): string {
  const fromEnv = process.env.MAKEFUN_OUTPUT_DIR;
  return fromEnv ? resolve(fromEnv) : '/output';
}

/** Copy one staged subfolder into the output tree, if it exists. */
function stagePart(part: string, destinationRoot: string): void {
  const source = join(HERE, part);
  if (!existsSync(source)) return;
  cpSync(source, join(destinationRoot, part), { recursive: true });
}

function main(): void {
  const out = outputDirectory();
  mkdirSync(out, { recursive: true });

  for (const part of STAGED_PARTS) {
    stagePart(part, out);
  }

  const dossier = buildDossier(out, DOSSIER_LIMITS);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`Abyss Glass Curling: dossier.json ready (${dossier.length} bytes) in ${out}`);
}

try {
  main();
} catch (error) {
  const reason = error instanceof Error ? error.message : String(error);
  console.error(`Abyss Glass Curling: dossier build failed — ${reason}`);
  process.exit(1);
}
