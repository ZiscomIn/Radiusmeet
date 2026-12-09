// Task 54b: rebuilds public/games3d/chess.glb + the preview render from the git-ignored original.
//   node scripts/3d/build-chess.mjs
// Env: BLENDER (path to blender.exe). One Blender process at a time (low-memory PC).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BLENDER = process.env.BLENDER ?? 'D:/claude/RadiusMeet/tools/blender-5.3.0-windows-x64/blender.exe';
const src = path.join(root, 'assets-src/3d/models2/chess_game.glb');
const work = path.join(root, 'assets-src/3d/games3d');
const shots = path.join(root, 'assets-src/screens/games3d');
for (const d of [work, shots, path.join(root, 'public/games3d')]) fs.mkdirSync(d, { recursive: true });
const albedo = path.join(work, 'chess-albedo.png');
const raw = path.join(work, 'chess-raw.glb');
const out = path.join(root, 'public/games3d/chess.glb');
const blender = (script, ...args) => execFileSync(BLENDER, ['-b', '--factory-startup', '--python', path.join(root, 'scripts/3d', script), '--', ...args], { stdio: 'inherit' });
if (!fs.existsSync(albedo)) blender('chess_albedo.py', src, albedo);
blender('chess_build.py', src, albedo, raw, path.join(shots, 'chess-preview.png'));
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const q = (s) => (process.platform === 'win32' ? `"${s}"` : s);
execFileSync(npx, ['-y', '@gltf-transform/cli@4', 'optimize', q(raw), q(out), '--compress', 'meshopt', '--texture-compress', 'webp',
  '--texture-size', '1024', '--simplify', 'true', '--simplify-ratio', '0.6', '--simplify-error', '0.0005',
  '--join', 'false', '--instance', 'false', '--flatten', 'false'], { stdio: 'inherit', shell: process.platform === 'win32' });
console.log('chess.glb', fs.statSync(out).size);
