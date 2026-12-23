// SAMBAL GP hand-in: copies game/ and screenshots/ into the output directory
// (MAKEFUN_OUTPUT_DIR when set, /output otherwise) and writes dossier.json
// beside them with the kit's buildDossier from vendor/makefun-game.ts.
// Node 22, standard library only, erasable TypeScript: runs as `node main.ts`.
import {
  cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync,
} from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// The gate's caps, passed to buildDossier as-is.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`SAMBAL GP hand-in failed: ${message}`);
  process.exit(1);
}

interface TreeStats { files: number; bytes: number }

function walk(dir: string, root: string, stats: TreeStats): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, root, stats);
    } else if (entry.isFile()) {
      const rel = relative(root, full).split('\\').join('/');
      if (Buffer.byteLength(rel, 'utf8') > CAPS.game_path_max_bytes) {
        fail(`game path over ${CAPS.game_path_max_bytes} bytes: ${rel}`);
      }
      stats.files += 1;
      stats.bytes += statSync(full).size;
    } else {
      fail(`game/ holds a symbolic link or special file: ${relative(root, full)}`);
    }
  }
}

// Fail here, not at grading: local files only, every referenced file present.
function checkGame(): TreeStats {
  const gameDir = join(repoRoot, 'game');
  if (!existsSync(gameDir)) fail('game/ is missing');
  const stats: TreeStats = { files: 0, bytes: 0 };
  walk(gameDir, gameDir, stats);
  if (stats.files > CAPS.game_max_files) {
    fail(`game/ holds ${stats.files} files, over the ${CAPS.game_max_files} cap`);
  }
  if (stats.bytes > CAPS.game_max_bytes) {
    fail(`game/ is ${stats.bytes} bytes, over the ${CAPS.game_max_bytes} cap`);
  }
  const indexHtml = join(gameDir, 'index.html');
  if (!existsSync(indexHtml) || statSync(indexHtml).size === 0) fail('game/index.html is missing or empty');
  const html = readFileSync(indexHtml, 'utf8');
  for (const [, ref] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (/^(?:[A-Za-z][A-Za-z0-9+.-]*:)?\/\//.test(ref)) fail(`index.html loads a network resource: ${ref}`);
    if (!existsSync(join(gameDir, ref))) fail(`index.html references a missing file: ${ref}`);
  }
  return stats;
}

function checkScreenshots(): string[] {
  const shotsDir = join(repoRoot, 'screenshots');
  if (!existsSync(shotsDir)) fail('screenshots/ is missing');
  const shots = readdirSync(shotsDir).filter((name) => /\.(png|jpe?g)$/i.test(name)).sort();
  if (shots.length < 3 || shots.length > CAPS.screenshots.max) {
    fail(`expected 3-${CAPS.screenshots.max} screenshots, found ${shots.length}`);
  }
  for (const shot of shots) {
    const full = join(shotsDir, shot);
    const bytes = statSync(full).size;
    if (bytes === 0) fail(`screenshot ${shot} is empty`);
    if (bytes > CAPS.screenshots.max_bytes) {
      fail(`screenshot ${shot} is ${bytes} bytes, over the ${CAPS.screenshots.max_bytes} cap`);
    }
    const head = readFileSync(full).subarray(0, 8);
    const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (/\.png$/i.test(shot) && !isPng) fail(`screenshot ${shot} is not really a PNG`);
    if (/\.jpe?g$/i.test(shot) && !isJpeg) fail(`screenshot ${shot} is not really a JPEG`);
  }
  return shots;
}

function main(): void {
  const game = checkGame();
  const shots = checkScreenshots();

  mkdirSync(outputDir, { recursive: true });
  // Clear stale copies so files removed from the repo never linger in the hand-in.
  for (const dir of ['game', 'screenshots']) {
    rmSync(join(outputDir, dir), { recursive: true, force: true });
    cpSync(join(repoRoot, dir), join(outputDir, dir), { recursive: true });
  }

  const dossier = buildDossier(outputDir, CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`SAMBAL GP: game/ ${game.files} files, ${game.bytes} bytes; ${shots.length} screenshots`);
  console.log(`SAMBAL GP: copied game/ + screenshots/ to ${outputDir}`);
  console.log(`SAMBAL GP: wrote dossier.json (${dossier.byteLength} bytes)`);
}

main();
