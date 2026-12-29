// Abyss Glass Curling entrypoint: stage game/ and screenshots/ into the output
// folder, then let the vendored builder describe that staged copy as
// dossier.json for the judges.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const entryDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outputDir, { recursive: true });
for (const part of ['game', 'screenshots']) {
  const from = join(entryDir, part);
  if (existsSync(from)) cpSync(from, join(outputDir, part), { recursive: true });
}

const limits = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(outputDir, limits);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`Abyss Glass Curling dossier written: ${dossier.length} bytes`);
} catch (err) {
  console.error(`Abyss Glass Curling dossier refused: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
}
