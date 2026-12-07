// Senja Cup — the hand-in program for the best-soccer-game bounty.
// It copies this repository's game/ and screenshots/ beside this file into
// the output directory (MAKEFUN_OUTPUT_DIR, or /output in the grader) and
// writes /output/dossier.json with the kit's vendored library, so the judge
// can read the game and its screenshots. Node 22 standard library only.
//
// Check it locally first:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { closeSync, cpSync, existsSync, lstatSync, mkdirSync, openSync, readdirSync, readSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES, buildDossier, type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outDir, { recursive: true });
cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// The caps the scorer itself enforces: the dossier text stays under 160 KiB,
// at most 4 screenshots of 256 KiB each, and game/ stays under 993 entries
// and 48 MiB with no path over 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier reports only the first refusal it meets, so re-walk the
  // output ourselves and print every problem before giving up.
  console.error(refusalSummary(outDir, caps, err));
  process.exitCode = 1;
}

// ---- refusal reporting: a fresh walk of the output, listing each cap or
// rule the entry breaks, so a local run shows everything at once ----

type WalkedFile = { path: string; bytes: number };

function readDir(path: string, shown: string, problems: string[]): import('node:fs').Dirent[] {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    problems.push(`dossier: ${shown} cannot be read`);
    return [];
  }
}

function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

function checkGameTree(dir: string, caps: DossierCaps, problems: string[]): void {
  const tree = join(dir, 'game');
  const maxEntries = caps.game_max_files ?? Infinity;
  const maxBytes = caps.game_max_bytes ?? Infinity;
  const maxPath = caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;
  if (!isDir(tree)) {
    problems.push('dossier: game/ is missing or not a directory (the playable game lives there, index.html at its root)');
    return;
  }
  const files: WalkedFile[] = [];
  const dirs: string[] = [];
  const longPaths: string[] = [];
  const perTop = new Map<string, number>();
  let entries = 0;
  const stack = [''];
  while (stack.length > 0) {
    const rel = stack.pop()!;
    const shown = rel === '' ? 'game/' : `game/${rel}/`;
    for (const entry of readDir(rel === '' ? tree : join(tree, rel), shown, problems)) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      if (Buffer.byteLength(path) > maxPath) {
        longPaths.push(`dossier cap: game/${path} is a path of ${Buffer.byteLength(path).toLocaleString('en-US')} bytes (max ${maxPath.toLocaleString('en-US')})`);
      }
      entries++;
      const top = path.split('/')[0]!;
      const stat = lstatSync(join(tree, path));
      if (stat.isDirectory()) {
        dirs.push(path);
        stack.push(path);
      } else if (stat.isFile()) {
        files.push({ path, bytes: stat.size });
      } else {
        problems.push(`dossier: game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
      }
      if (rel !== '') perTop.set(top, (perTop.get(top) ?? 0) + 1);
    }
  }
  problems.push(...longPaths.slice(0, 5));
  if (longPaths.length > 5) {
    problems.push(`dossier cap: ... and ${(longPaths.length - 5).toLocaleString('en-US')} more paths under game/ over ${maxPath.toLocaleString('en-US')} bytes`);
  }
  if (entries > maxEntries) {
    const biggest = [...perTop].sort((a, b) => b[1] - a[1]).slice(0, 3)
      .map(([top, count]) => `game/${top}/ (${count.toLocaleString('en-US')})`);
    problems.push(`dossier cap: game/ has ${entries.toLocaleString('en-US')} files and directories (max ${maxEntries.toLocaleString('en-US')})${biggest.length > 0 ? `; the most in ${biggest.join(', ')}` : ''}`);
  }
  const total = files.reduce((sum, f) => sum + f.bytes, 0);
  if (total > maxBytes) {
    const largest = [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 3)
      .map((f) => `game/${f.path} (${f.bytes.toLocaleString('en-US')} bytes)`);
    problems.push(`dossier cap: game/'s files come to ${total.toLocaleString('en-US')} bytes (max ${maxBytes.toLocaleString('en-US')}); the largest: ${largest.join(', ')}`);
  }
  const index = files.find((f) => f.path === 'index.html');
  if (dirs.includes('index.html')) problems.push('dossier: game/index.html is a directory, not the page');
  else if (index === undefined) problems.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
  else if (index.bytes > INDEX_HTML_MAX_BYTES) problems.push(`dossier cap: game/index.html is ${index.bytes.toLocaleString('en-US')} bytes (max ${INDEX_HTML_MAX_BYTES.toLocaleString('en-US')})`);
}

function checkScreenshots(dir: string, caps: DossierCaps, problems: string[]): void {
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    problems.push('dossier: screenshots/ is missing or not a directory (it holds the game screenshots, the first by name the cover)');
    return;
  }
  const shots = readDir(shotsDir, 'screenshots/', problems)
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  if (shots.length === 0) problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > maxShots) problems.push(`dossier cap: screenshots/ has ${shots.length.toLocaleString('en-US')} files (max ${maxShots}): ${shots.join(', ')}`);
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    const path = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      problems.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const bytes = lstatSync(path).size;
    if (bytes > maxShotBytes) {
      problems.push(`dossier cap: screenshots/${name} is ${bytes.toLocaleString('en-US')} bytes (max ${maxShotBytes.toLocaleString('en-US')})`);
    }
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    const isPng = head.equals(pngMagic);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) {
      problems.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
    }
  }
}

function refusalSummary(dir: string, caps: DossierCaps, err: Error): string {
  let problems: string[] = [];
  try {
    checkGameTree(dir, caps, problems);
    checkScreenshots(dir, caps, problems);
  } catch {
    // A file that vanished mid-walk: buildDossier's own words still apply.
  }
  if (problems.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${problems.length === 1 ? '1 reason' : `${problems.length} reasons`}):`,
    ...problems.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
