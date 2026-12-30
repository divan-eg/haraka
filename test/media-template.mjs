/* motion/beat-has-image was a gate no film could satisfy, because every template
   was type on a ground. This asserts the media template closes that: a film made
   of image beats passes beat-has-image, has motion in the first 500ms, and opens
   on a frame with content. */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkBeatImages } from '../src/gates/writing.mjs';
import { checkMotion } from '../src/gates/motion.mjs';
import { checkFrameZero, probeStrip } from '../src/gates/film.mjs';
import { openScene } from '../src/render.mjs';
import { SIZES } from '../src/themes.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const path = join(ROOT, 'examples/media/script.json');
const spec = JSON.parse(readFileSync(path, 'utf8'));
spec._dir = dirname(path);
spec._w = SIZES[spec.size].w;
spec._h = SIZES[spec.size].h;

const problems = [];
for (const v of checkBeatImages(spec)) problems.push(`beat-has-image: ${v.detail}`);
for (const v of checkMotion(spec)) problems.push(`motion/opening: ${v.detail}`);

const { browser, page } = await openScene(spec);
const { frames, ground } = await probeStrip(page, spec, 4);
await browser.close();
for (const v of checkFrameZero(frames, ground)) problems.push(`frame-zero: ${v.detail}`);

if (problems.length) {
  console.error('✗ the media fixture does not satisfy the gates it exists for:');
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log('✓ image beats satisfy beat-has-image, motion/opening and frame-zero');
