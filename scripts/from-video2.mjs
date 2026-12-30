/* Their build spec is the input format. This reads video-2's script and writes
   a haraka script, one per hook variant, without inventing anything: the lines
   are the spec's `display` arrays, the timings are its start_ms/end_ms, and the
   field's type size and width are its unit block. If a value is missing here,
   it is missing there.

   usage: node scripts/from-video2.mjs <their-script.json> <out-dir> */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [src, outDir] = process.argv.slice(2);
const spec = JSON.parse(readFileSync(src, 'utf8'));
mkdirSync(outDir, { recursive: true });

const variantOf = (b, variant) => {
  const entry = (b.lines || []).find((l) => l.variant_source === 'beat1_lines');
  if (!entry) return b;
  const v = (spec.variants || []).find((x) => x.id === variant);
  if (!v) return b;
  return { ...b, lines: b.lines.map((l) => (l.variant_source === 'beat1_lines' ? { ...l, display: v.beat1_lines } : l)) };
};

const build = (variant) => {
  const beats = spec.beats.map((raw) => {
    const b = variantOf(raw, variant);
    const inField = (b.lines || []).filter((l) => l.place !== 'under_field');
    const under = (b.lines || []).find((l) => l.place === 'under_field');
    const lines = inField.flatMap((l) => l.display || []);
    const beat = {
      id: `b${b.n}`,
      role: b.role === 'hook' ? 'hook' : b.role === 'turn' ? 'turn' : 'example',
      template: 'comment',
      dur: b.end_ms - b.start_ms,
      image: b.asset,
      text: lines.join(' '),
      lines
    };
    if (b.n === 1) beat.hook = true;
    if (b.role === 'turn') beat.cta = spec.cta.text;
    if (b.say) beat.say = b.say;
    if (b.say_start_ms != null) beat.say_ms = b.say_end_ms - b.say_start_ms;
    if (under) { beat.cta_line = under.display.join(' '); beat.cta_lines = under.display; }
    /* The caret is the conceit: the box reads as a comment being typed. It is
       on unless the spec says otherwise, and it is drawn in its on phase. */
    beat.caret = b.caret !== false;
    for (const occ of spec.brand.occurrences) {
      if (occ.start_ms >= b.start_ms && occ.start_ms < b.end_ms) {
        beat.brand = spec.brand.string;
        beat.brand_slot = /end card/i.test(occ.place) ? 'endcard' : 'corner';
        beat.brand_ms = [occ.start_ms - b.start_ms, Math.min(occ.end_ms, b.end_ms) - b.start_ms];
      }
    }
    return beat;
  });
  return {
    slug: `${spec.id}-${variant}`,
    family: spec.id,
    genre: spec.genre,
    job: spec.job,
    last_frame: 'the ask اكتب ذكرك في كومنت under the comment field, the brand beneath it',
    brand: spec.brand.string,
    cta: spec.cta.text,
    size: '1080x1920',
    fps: 30,
    theme: 'midnight',
    numerals: 'arabic-indic',
    voice_dir: 'assets/voice',
    unit: spec.unit,
    beats
  };
};

for (const v of spec.variants) {
  const out = join(outDir, `script-${v.id}.json`);
  writeFileSync(out, JSON.stringify(build(v.id), null, 2) + '\n');
  console.log(`wrote ${out}`);
}
