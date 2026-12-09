// Task 54b: builds public/games3d/snakes.glb + preview renders (board drawn from the game logic).
//   node scripts/3d/build-snakes.mjs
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
// Snakes and ladders come from the game logic, so the 3D board always matches it.
const src = fs.readFileSync(path.join(root, 'src/lib/boardgames/snakes.ts'), 'utf8');
const rec = (name) => Object.fromEntries([...src.split(name)[1].split("}")[0].matchAll(/(\d+)\s*:\s*(\d+)/g)].map((m) => [m[1], +m[2]]));
const layout = path.join(work, 'snakes-layout.json');
fs.writeFileSync(layout, JSON.stringify({ ladders: rec('LADDERS'), snakes: rec('SNAKES') }));
const raw = path.join(work, 'snakes-raw.glb');
const out = path.join(root, 'public/games3d/snakes.glb');
execFileSync(BLENDER, ['-b', '--factory-startup', '--python', path.join(root, 'scripts/3d/snakes_build.py'), '--',
  layout, raw, work, path.join(shots, 'snakes-preview.png'), path.join(shots, 'snakes-topdown.png')], { stdio: 'inherit' });
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const q = (s) => (process.platform === 'win32' ? `"${s}"` : s);
execFileSync(npx, ['-y', '@gltf-transform/cli@4', 'optimize', q(raw), q(out), '--compress', 'meshopt', '--texture-compress', 'webp',
  '--texture-size', '1024', '--simplify', 'false', '--join', 'false', '--instance', 'false', '--flatten', 'false'], { stdio: 'inherit', shell: process.platform === 'win32' });
console.log('snakes.glb', fs.statSync(out).size);
