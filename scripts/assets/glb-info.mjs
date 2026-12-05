// Prints the materials and nodes JSON of one or more .glb files.
import fs from 'node:fs';
for (const f of process.argv.slice(2)) {
  const b = fs.readFileSync(f);
  const len = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + len).toString());
  console.log(f, JSON.stringify(j.materials), JSON.stringify(j.nodes));
}
