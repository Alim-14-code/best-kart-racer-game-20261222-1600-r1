// SAMBAL GP - make.fun entry hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ from this repository into the output directory
// (MAKEFUN_OUTPUT_DIR outside the grader, /output inside it) and writes
// dossier.json with the kit's buildDossier from vendor/makefun-game.ts.
// Preflight mirrors the gate caps so a broken tree fails here, not at grading:
// game file count/bytes/path length, screenshot count/size/magic bytes, and
// every script index.html references must exist under game/.
import {
  cpSync, existsSync, mkdirSync, readFileSync, readdirSync,
  rmSync, statSync, writeFileSync,
} from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// Caps named by the competition gate: dossier text, screenshots, game tree.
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

interface TreeStats { files: number; bytes: number; paths: string[] }

function walkGameTree(dir: string, root: string, stats: TreeStats): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walkGameTree(full, root, stats);
    } else if (entry.isFile()) {
      const rel = relative(root, full).split('\\').join('/');
      if (Buffer.byteLength(rel, 'utf8') > CAPS.game_path_max_bytes) {
        fail(`game path over ${CAPS.game_path_max_bytes} bytes: ${rel}`);
      }
      stats.files += 1;
      stats.bytes += statSync(full).size;
      stats.paths.push(rel);
    }
  }
}

function preflightGameTree(): TreeStats {
  const gameDir = join(repoRoot, 'game');
  const indexHtml = join(gameDir, 'index.html');
  if (!existsSync(indexHtml)) fail('game/index.html is missing');
  if (statSync(indexHtml).size === 0) fail('game/index.html is empty');
  const stats: TreeStats = { files: 0, bytes: 0, paths: [] };
  walkGameTree(gameDir, gameDir, stats);
  if (stats.files > CAPS.game_max_files) {
    fail(`game/ holds ${stats.files} files, over the ${CAPS.game_max_files} cap`);
  }
  if (stats.bytes > CAPS.game_max_bytes) {
    fail(`game/ is ${stats.bytes} bytes, over the ${CAPS.game_max_bytes} cap`);
  }
  // No network: every src/href in index.html must be a local file that exists.
  const html = readFileSync(indexHtml, 'utf8');
  const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]!);
  for (const ref of refs) {
    if (/^(https?:)?\/\//i.test(ref)) fail(`index.html loads a network resource: ${ref}`);
    if (!existsSync(join(gameDir, ref))) fail(`index.html references missing file: ${ref}`);
  }
  return stats;
}

function preflightScreenshots(): string[] {
  const shotsDir = join(repoRoot, 'screenshots');
  if (!existsSync(shotsDir)) fail('screenshots/ is missing');
  const shots = readdirSync(shotsDir)
    .filter((name) => /\.(png|jpe?g)$/i.test(name))
    .sort();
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
    // Magic bytes must match the extension (real PNG/JPEG renders only).
    const head = readFileSync(full).subarray(0, 8);
    const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (/\.png$/i.test(shot) && !isPng) fail(`screenshot ${shot} is not really a PNG`);
    if (/\.jpe?g$/i.test(shot) && !isJpeg) fail(`screenshot ${shot} is not really a JPEG`);
  }
  return shots;
}

function copyEntryTree(): void {
  mkdirSync(outputDir, { recursive: true });
  // Clear stale copies first so removed files never linger in the hand-in.
  rmSync(join(outputDir, 'game'), { recursive: true, force: true });
  rmSync(join(outputDir, 'screenshots'), { recursive: true, force: true });
  cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

function main(): void {
  const stats = preflightGameTree();
  const shots = preflightScreenshots();
  copyEntryTree();
  const dossier = buildDossier(outputDir, CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  const bytes = dossier instanceof Uint8Array ? dossier.byteLength : Buffer.byteLength(String(dossier), 'utf8');
  console.log(`SAMBAL GP: game/ ${stats.files} files, ${stats.bytes} bytes; ${shots.length} screenshots`);
  console.log(`SAMBAL GP: copied game/ + screenshots/ to ${outputDir}`);
  console.log(`SAMBAL GP: wrote dossier.json (${bytes} bytes)`);
}

main();
