// Rebuilds public/gifts/<id>.glb + <id>.webp from the git-ignored originals.
//   node scripts/assets/build-gifts.mjs [gift-id ...]
// Env: BLENDER (path to blender.exe), GIFT_SRC (originals dir), GIFT_CMP (dir for comparison PNGs)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BLENDER = process.env.BLENDER ?? 'D:/claude/RadiusMeet/tools/blender-5.3.0-windows-x64/blender.exe';
const SRC = process.env.GIFT_SRC ?? 'D:/chat app/RadiusMeet-app/assets-src/3d/models2';
const CMP = process.env.GIFT_CMP ?? path.join(root, 'assets-src/3d/compare');
const TMP = process.env.GIFT_TMP ?? path.join(root, 'assets-src/3d/graded');
const OUT = path.join(root, 'public/gifts');

export const GIFTS = {
  'rose-bouquet': { glb: 'rose_boquet 50coins.glb', photo: 'rose boquet.png', crop: null },
  'heart-balloon': { glb: 'heart balloon 250 coins.glb', photo: 'heart balloon.png', crop: [0.2, 0.12, 0.6] },
  'diamond-ring': { glb: 'diamond ring 500coins.glb', photo: 'diamond ring.png', crop: null },
  'royal-crown': { glb: 'royalcrown 1000coins.glb', photo: 'royal crown.png', crop: null, simplifyError: 0.0003 }, // BUG-078: 0.0008 opened holes/flipped faces in the thin filigree
};

const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(GIFTS);
for (const d of [CMP, TMP, OUT]) fs.mkdirSync(d, { recursive: true });
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const run = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' && cmd === npx });
const q = (s) => (process.platform === 'win32' ? `"${s}"` : s);

for (const id of ids) {
  const g = GIFTS[id];
  if (!g) throw new Error(`unknown gift ${id}`);
  const graded = path.join(TMP, `${id}.glb`);
  run(BLENDER, ['-b', '--factory-startup', '--python', path.join(root, 'scripts/assets/gift_grade.py'), '--',
    id, path.join(SRC, g.glb), path.join(SRC, g.photo), graded, path.join(CMP, `${id}.png`), path.join(OUT, `${id}.webp`), (g.crop ?? []).join(',') || 'center']);
  const out = path.join(OUT, `${id}.glb`);
  run(npx, ['-y', '@gltf-transform/cli@4', 'optimize', q(graded), q(out),
    '--compress', 'meshopt', '--texture-compress', 'webp', '--texture-size', '1024',
    '--simplify', 'true', '--simplify-ratio', '0.5', '--simplify-error', String(g.simplifyError ?? 0.0008)]);
  console.log(id, fs.statSync(out).size, fs.statSync(path.join(OUT, `${id}.webp`)).size);
}
