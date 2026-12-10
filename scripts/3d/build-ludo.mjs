// Task 54b: builds public/games3d/ludo.glb + preview renders (board drawn on the track of the game logic).
//   node scripts/3d/build-ludo.mjs
// Env: BLENDER (path to blender.exe). One Blender process at a time (low-memory PC).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BLENDER = process.env.BLENDER ?? 'D:/claude/RadiusMeet/tools/blender-5.3.0-windows-x64/blender.exe';
const work = path.join(root, 'assets-src/3d/games3d');
const shots = path.join(root, 'assets-src/screens/games3d');
for (const d of [work, shots, path.join(root, 'public/games3d')]) fs.mkdirSync(d, { recursive: true });
// Track + safe squares come from the game code (TRACK in ludo-path.ts, SAFE in ludo.ts).
const pathSrc = fs.readFileSync(path.join(root, 'src/lib/boardgames/ludo-path.ts'), 'utf8');
const body = pathSrc.split('const t: RC[] = [];')[1].split('return t;')[0].replace(/:\s*RC\[\]/g, '');
const TRACK = new Function(`const t = []; ${body}; return t;`)();
const SAFE = JSON.parse(fs.readFileSync(path.join(root, 'src/lib/boardgames/ludo.ts'), 'utf8').match(/SAFE = (\[[^\]]*\])/)[1]);
if (TRACK.length !== 52) throw new Error('track parse failed');
const layout = path.join(work, 'ludo-layout.json');
fs.writeFileSync(layout, JSON.stringify({ track: TRACK, safe: SAFE }));
const raw = path.join(work, 'ludo-raw.glb');
const out = path.join(root, 'public/games3d/ludo.glb');
execFileSync(BLENDER, ['-b', '--factory-startup', '--python', path.join(root, 'scripts/3d/ludo_build.py'), '--',
  layout, raw, work, path.join(shots, 'ludo-preview.png'), path.join(shots, 'ludo-topdown.png')], { stdio: 'inherit' });
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const q = (s) => (process.platform === 'win32' ? `"${s}"` : s);
execFileSync(npx, ['-y', '@gltf-transform/cli@4', 'optimize', q(raw), q(out), '--compress', 'meshopt', '--texture-compress', 'webp',
  '--texture-size', '1024', '--simplify', 'false', '--join', 'false', '--instance', 'false', '--flatten', 'false'], { stdio: 'inherit', shell: process.platform === 'win32' });
console.log('ludo.glb', fs.statSync(out).size);
