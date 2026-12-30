/* Render a frame range without re-running the gate set and the pixel probe.
   `haraka render` is the gate-first path and it re-probes before every chunk,
   which is right for a build and wrong for filling in frames across calls.
   usage: node scripts/frames-range.mjs <script.json> <from> <to> */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { openScene, renderFrames } from '../src/render.mjs';

const [specPath, fromArg, toArg] = process.argv.slice(2);
const spec = JSON.parse(readFileSync(specPath, 'utf8'));
const fps = spec.fps || 30;
spec._dir = dirname(specPath.startsWith('/') ? specPath : process.cwd() + '/' + specPath);
spec._w = 1080; spec._h = 1920;
const { browser, page } = await openScene(spec);
const { frames, ms } = await renderFrames({ page, spec, outDir: join(dirname(specPath), 'out'), fps, from: +fromArg, to: toArg === 'end' ? null : +toArg });
await browser.close();
console.log(`✓ frames ${fromArg}..${frames} in ${(ms / 1000).toFixed(1)}s`);
