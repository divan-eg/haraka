/* A golden set is only worth what its provenance is worth. This checks the two
   things that make it real: every beat has a frame a person approved, and those
   frames were cut from the encode the film is rendered with. Goldens from a
   different encode measure the encoder, not the film (the craft agent measured
   1.51 mean against a 2.0 ceiling from source PNGs alone). */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { probeEncode, checkGoldenEncode } from '../src/gates/golden.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FILM = join(ROOT, 'films/ajr-v2b');
const GOLD = join(FILM, 'golden');
const spec = JSON.parse(readFileSync(join(FILM, 'script-a.json'), 'utf8'));

let bad = 0;
const man = JSON.parse(readFileSync(join(GOLD, 'approved.json'), 'utf8'));
const approved = new Set(man.approved.map((a) => a.beat));
for (const b of spec.beats) {
  const n = Number(b.id.slice(1));
  if (!existsSync(join(GOLD, `${String(n).padStart(2, '0')}.png`))) { bad++; console.error(`✗ beat ${n} has no golden`); }
  if (!approved.has(n)) { bad++; console.error(`✗ beat ${n} has no approval`); }
}
const film = join(FILM, 'out/ajr-v2-a.mp4');
if (!existsSync(film)) {
  console.log('· no encode on disk, provenance check skipped (render first)');
} else {
  const v = checkGoldenEncode(man, probeEncode(film));
  if (v.length) { bad++; console.error(`✗ ${v[0].detail}`); }
  else console.log('✓ the goldens were cut from this encode');
}
const extra = readdirSync(GOLD).filter((f) => /^\d\d\.png$/.test(f)).length;
if (extra !== spec.beats.length) { bad++; console.error(`✗ ${extra} golden files for ${spec.beats.length} beats`); }
if (bad) process.exit(1);
console.log(`✓ ${spec.beats.length} goldens, all approved, provenance recorded`);
