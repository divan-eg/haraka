/* A gate that has never blocked a bad render is not a gate.
   Each rule below is broken on purpose on a real page, and the gate must fire.
   Run: node bin/haraka.mjs prove */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openScene, runGates } from '../src/render.mjs';
import { AUDIT } from '../src/gates/arabic.mjs';
import { checkWriting, checkNumbers } from '../src/gates/writing.mjs';
import { checkMotion } from '../src/gates/motion.mjs';
import { checkFrameZero, checkStaticHold, holdLimit } from '../src/gates/film.mjs';
import { checkSpec } from '../src/gates/index.mjs';
import { checkPhoneTest, checkVariantSet, checkMetrics } from '../src/gates/release.mjs';
import { checkGoldenEncode } from '../src/gates/golden.mjs';
import { checkMono, checkBassRoll, checkLra, checkTruePeak } from '../src/gates/audio.mjs';
import { spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DEMO = join(ROOT, 'examples/demo/script.json');

const load = () => {
  const spec = JSON.parse(readFileSync(DEMO, 'utf8'));
  spec._w = 1080; spec._h = 1920;
  return spec;
};

const DOM_BREAKS = [
  ['direction', 'computed direction ltr on an Arabic run', `el.style.direction='ltr'`],
  ['negative-letter-spacing', 'letter-spacing -0.02em', `el.style.letterSpacing='-0.02em'`],
  ['line-height', 'line-height 1.1', `el.style.lineHeight='1.1'`],
  ['font-fallback', 'single-family stack, no Latin fallback', `el.style.fontFamily='Alexandria'`],
  ['presentation-forms', 'pre-shaped text (U+FE8F U+FEF1 U+FE95)', `el.textContent=String.fromCharCode(0xFE8F,0xFEF1,0xFE95)`],
  ['numerals', 'Latin digits while the film declares arabic-indic', `el.textContent='375 مشاهدة'`],
  ['fragmentation', 'Arabic split into one span per letter', `el.innerHTML=[...'بيتك'].map(c=>'<span class="hk-word">'+c+'</span>').join('')`]
];

export async function proveAll() {
  const rows = [];
  for (const [rule, what, js] of DOM_BREAKS) {
    const spec = load();
    const { browser, page } = await openScene(spec);
    await page.evaluate((ms) => window.__haraka.seek(ms), 200);
    await page.evaluate((code) => { const el = document.querySelector('.hk-scene .head') || document.querySelector('.hk-scene .q') || document.querySelector('.hk-scene .item-text'); eval(code); }, js);
    const found = await page.evaluate(AUDIT);
    await browser.close();
    rows.push({ gate: 'arabic', rule, what, caught: found.some((f) => f.rule === rule), n: found.length });
  }

  // safe area: the failure our own first render hit
  {
    const spec = load();
    const { browser, page } = await openScene(spec);
    await page.evaluate(() => window.__haraka.seek(300));
    await page.evaluate(() => {
      const el = document.querySelector('.hk-scene .head');
      el.style.fontSize = '300px'; el.style.width = '180%';
    });
    const over = await page.evaluate(() => window.__haraka.auditSafeArea());
    await browser.close();
    rows.push({ gate: 'safe-area', rule: 'safe-area/overflow', what: 'title at 300px wide past the safe box', caught: over.length > 0, n: over.length });
  }

  // a declared line that does not fit: nowrap makes it overflow instead of re-breaking
  {
    const spec = load();
    const { browser, page } = await openScene(spec);
    await page.evaluate(() => window.__haraka.seek(200));
    await page.evaluate(() => {
      const long = 'كلمة '.repeat(24).trim();
      let ln = document.querySelector('.hk-scene .ln') || document.querySelector('.hk-scene .line');
      if (!ln) {
        /* Not every template has a declared line at this moment; put one where
           a line would live rather than skipping the case, because a case that
           silently skips is the same lie as a gate that never fires. */
        const host = document.querySelector('.hk-scene .head') || document.querySelector('.hk-scene .q') || document.querySelector('.hk-scene');
        ln = document.createElement('span');
        ln.className = 'ln';
        host.appendChild(ln);
      }
      ln.textContent = long;
    });
    const found = await page.evaluate(AUDIT);
    await browser.close();
    rows.push({ gate: 'safe-area', rule: 'safe-area/line-overflow', what: 'a declared line 24 words long, no wrap allowed', caught: found.some((f) => f.rule === 'safe-area/line-overflow'), n: found.length });
  }

  // writing layer: no browser needed
  const writingCases = [
    ['writing/hook-first', 'hook not first', (s) => { s.beats.reverse(); }],
    ['writing/missing-question', 'no question beat', (s) => { s.beats = s.beats.filter((b) => b.role !== 'question'); }],
    ['writing/turn-last', 'turn moved off the end', (s) => { const t = s.beats.pop(); s.beats.unshift(t); }],
    ['writing/line-length', 'title of 90 characters', (s) => { s.beats[0].text = 'ا'.repeat(90); }]
  ];
  for (const [rule, what, mutate] of writingCases) {
    const spec = JSON.parse(readFileSync(DEMO, 'utf8'));
    mutate(spec);
    const v = checkWriting(spec);
    rows.push({ gate: 'writing', rule, what, caught: v.some((x) => x.rule === rule), n: v.length });
  }

  // numbers: the gate that catches a figure the voice never says
  {
    const spec = JSON.parse(readFileSync(DEMO, 'utf8'));
    spec.beats[4].spoken_digits = '0.048';
    const v = checkNumbers(spec);
    rows.push({ gate: 'numbers', rule: 'writing/number-mismatch', what: 'screen 0.9s, voice says 0.048', caught: v.some((x) => x.rule === 'writing/number-mismatch'), n: v.length });
  }
  {
    const spec = JSON.parse(readFileSync(DEMO, 'utf8'));
    delete spec.beats[4].spoken_digits;
    spec.beats[4].say = 'المشكلة مش في الفيديو، المشكلة في أول تمنية وأربعين جزء من الثانية';
    const v = checkNumbers(spec);
    rows.push({ gate: 'numbers', rule: 'writing/number-unspoken', what: 'screen has a figure, voice has none', caught: v.some((x) => x.rule === 'writing/number-unspoken'), n: v.length });
  }

  // spec: genre and last frame are required input
  {
    const spec = load();
    delete spec.genre;
    delete spec.last_frame;
    const v = [...checkSpec(spec)];
    rows.push({ gate: 'spec', rule: 'spec/genre', what: 'no genre declared', caught: v.some((x) => x.rule === 'spec/genre'), n: v.length });
    rows.push({ gate: 'spec', rule: 'spec/last-frame', what: 'no last_frame declared', caught: v.some((x) => x.rule === 'spec/last-frame'), n: v.length });
  }

  // audio band rules: proven on synthetic audio, because a rule that needs a mix
  // to measure must still be shown to fire on a bad mix.
  {
    const dir = mkdtempSync(join(tmpdir(), 'haraka-prove-'));
    const ff = (args) => spawnSync('ffmpeg', ['-hide_banner', '-v', 'error', '-y', ...args], { encoding: 'utf8' });
    const stereo = join(dir, 'stereo.wav');
    const bassy = join(dir, 'bass.wav');
    const bed = join(dir, 'bed.wav');
    ff(['-f', 'lavfi', '-i', 'sine=frequency=440:duration=2', '-af', 'pan=stereo|c0=c0|c1=-1*c0', stereo]);
    ff(['-f', 'lavfi', '-i', 'sine=frequency=60:duration=2', bassy]);
    ff(['-i', bassy, '-af', 'highpass=f=200', bed]);
    const quiet = join(dir, 'q.wav'), loud = join(dir, 'l.wav'), wide = join(dir, 'wide.wav');
    ff(['-f', 'lavfi', '-i', 'sine=frequency=300:duration=2', '-af', 'volume=0.02', quiet]);
    ff(['-f', 'lavfi', '-i', 'sine=frequency=300:duration=2', '-af', 'volume=0.9', loud]);
    ff(['-i', quiet, '-i', loud, '-filter_complex', '[0][1]concat=n=2:v=0:a=1', wide]);
    const hot = join(dir, 'hot.wav');
    ff(['-f', 'lavfi', '-i', 'sine=frequency=500:duration=2', '-af', 'volume=20dB', '-c:a', 'pcm_f32le', hot]);
    const peak = checkTruePeak(hot);
    rows.push({ gate: 'audio', rule: 'audio/true-peak', what: 'a sine pushed past full scale', caught: peak.some((x) => x.rule === 'audio/true-peak'), n: peak.length });
    const lra = checkLra(wide);
    rows.push({ gate: 'audio', rule: 'audio/loudness-range', what: 'two seconds quiet then two seconds loud', caught: lra.some((x) => x.rule === 'audio/loudness-range'), n: lra.length });
    const mono = checkMono(stereo);
    const roll = checkBassRoll(bassy, bassy);   // nothing was rolled off
    rows.push({ gate: 'audio', rule: 'audio/mono-check', what: 'a right channel inverted against the left', caught: mono.some((x) => x.rule === 'audio/mono-check'), n: mono.length });
    rows.push({ gate: 'audio', rule: 'audio/bass-roll', what: 'a 60 Hz bed with no high-pass applied', caught: roll.some((x) => x.rule === 'audio/bass-roll'), n: roll.length });
    if (checkBassRoll(bassy, bed).length) { console.error('✗ audio/bass-roll fires when the bed was actually rolled off'); process.exit(1); }
  }

  // spec shape: the three fields a render cannot proceed without
  {
    const spec = load();
    spec.fps = 23;
    spec.numerals = 'roman';
    spec.beats[0].dur = 0;
    const v = checkSpec(spec);
    rows.push({ gate: 'spec', rule: 'spec/fps', what: 'fps 23', caught: v.some((x) => x.rule === 'spec/fps'), n: v.length });
    rows.push({ gate: 'spec', rule: 'spec/numerals', what: 'numerals "roman"', caught: v.some((x) => x.rule === 'spec/numerals'), n: v.length });
    rows.push({ gate: 'spec', rule: 'spec/beat-dur', what: 'a beat with dur 0', caught: v.some((x) => x.rule === 'spec/beat-dur'), n: v.length });
  }

  // lines: break points are input, not the renderer's decision
  {
    const spec = load();
    delete spec.beats[0].lines;
    const v = checkSpec(spec);
    rows.push({ gate: 'spec', rule: 'spec/lines', what: 'a text beat with no lines array', caught: v.some((x) => x.rule === 'spec/lines'), n: v.length });
  }
  {
    const spec = load();
    spec.beats[0].lines = ['الفيديو بتاعك', 'بيتشاف ثانيتين'];
    const v = checkSpec(spec);
    rows.push({ gate: 'spec', rule: 'spec/lines', what: 'lines rejoin to different words than text', caught: v.some((x) => x.rule === 'spec/lines'), n: v.length });
  }

  // goldens: a golden cut from another encode measures the encoder
  {
    const manifest = { encode: { codec: 'h264', width: 1080, height: 1920, fps: 30, pix_fmt: 'yuv420p', encoder: 'Lavf59' } };
    const film = { codec: 'h264', width: 1080, height: 1920, fps: 30, pix_fmt: 'yuv444p', encoder: 'Lavf60' };
    const v = checkGoldenEncode(manifest, film);
    rows.push({ gate: 'raster', rule: 'raster/golden-encode', what: 'goldens from yuv420p/Lavf59, film is yuv444p/Lavf60', caught: v.some((x) => x.rule === 'raster/golden-encode'), n: v.length });
    const same = checkGoldenEncode(manifest, { ...manifest.encode });
    if (same.length) { console.error('✗ raster/golden-encode fires on a matching encode'); process.exit(1); }
  }

  // motion: a template that holds still for the first half second
  {
    const spec = load();
    const v = checkMotion(spec, () => [{ sel: '.head', start: 900, dur: 400, from: { opacity: 0 }, to: { opacity: 1 } }]);
    rows.push({ gate: 'motion', rule: 'motion/opening', what: 'first motion at 900ms instead of inside 500ms', caught: v.some((x) => x.rule === 'motion/opening'), n: v.length });
  }

  // pixels: an empty frame 0, measured against a ground frame
  {
    const W = 96, H = 170;
    const ground = new Uint8Array(W * H).fill(18);
    const empty = new Uint8Array(W * H).fill(18);
    const v = checkFrameZero([empty], ground);
    rows.push({ gate: 'motion', rule: 'motion/frame-zero', what: 'frame 0 identical to the empty ground', caught: v.some((x) => x.rule === 'motion/frame-zero'), n: v.length });
  }

  // pixels: a static hold, with different ceilings for a text card and footage
  {
    const W = 96, H = 170;
    const still = new Uint8Array(W * H).fill(18);
    const frames = Array.from({ length: 40 }, () => still);
    const textBeats = [{ start: 0, dur: 10000, text: 'كلمة كلمة' }];
    const mediaBeats = [{ start: 0, dur: 10000, text: 'كلمة كلمة', image: 'shot.jpg' }];
    const vText = checkStaticHold(frames, 4, textBeats);
    const vMedia = checkStaticHold(frames, 4, mediaBeats);
    rows.push({ gate: 'motion', rule: 'motion/static-hold', what: 'text card holds 9s, read-twice limit applies', caught: vText.some((x) => x.rule === 'motion/static-hold' && /text card/.test(x.detail)), n: vText.length });
    rows.push({ gate: 'motion', rule: 'motion/static-hold', what: 'footage holds 9s, 3000ms ceiling applies', caught: vMedia.some((x) => /footage/.test(x.detail)), n: vMedia.length });
  }

  // release: the three checks that are not render gates
  {
    const spec = JSON.parse(readFileSync(DEMO, 'utf8'));
    const phone = checkPhoneTest(spec);
    const variants = checkVariantSet(DEMO, spec);
    const metrics = checkMetrics(DEMO);
    rows.push({ gate: 'release', rule: 'audio/phone-test', what: 'no phone test recorded', caught: phone.some((x) => x.rule === 'audio/phone-test'), n: phone.length });
    rows.push({ gate: 'release', rule: 'data/variant-set', what: 'no family id, no three hooks', caught: variants.some((x) => x.rule === 'data/variant-set'), n: variants.length });
    rows.push({ gate: 'release', rule: 'data/four-metrics', what: 'no metrics.json', caught: metrics.some((x) => x.rule === 'data/four-metrics'), n: metrics.length });
  }

  const pad = (s, n) => String(s).padEnd(n);
  console.log('\n  gate rule'.padEnd(34) + 'broken on purpose'.padEnd(52) + 'result');
  console.log('  ' + '-'.repeat(100));
  let bad = 0;
  for (const r of rows) {
    if (!r.caught) bad++;
    console.log(`  ${pad(r.rule, 32)}${pad(r.what, 52)}${r.caught ? 'BLOCKED (' + r.n + ')' : 'NOT CAUGHT'}`);
  }
  console.log('');
  if (bad) { console.error(`✗ ${bad} rule(s) did not fire. The gate is lying.\n`); process.exit(1); }
  console.log(`✓ ${rows.length} rules, all fired. The gate blocks renders.\n`);
}
