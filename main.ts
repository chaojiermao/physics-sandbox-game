// Tumbleworks — the hand-in program (Node 22, standard library only).
// It stages the game for the grader: copy game/ and screenshots/ into
// the output directory, then write the dossier the judge reads, using
// the kit's vendored buildDossier. Outside the grader, point
// MAKEFUN_OUTPUT_DIR at a folder to try it locally:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Stage the deliverable: the whole game, then the screenshots.
mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), {
    recursive: true,
  });
}

// The gate's caps for this competition: text budget for the dossier,
// at most four screenshots of 256 KiB, and the game tree limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
  console.log(`Tumbleworks handed in: dossier.json written to ${outDir}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: dossier refused — ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
