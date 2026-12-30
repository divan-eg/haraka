/* Break points come from the spec. This test is the one that makes the rule
   real: a renderer that wraps re-breaks when a metric changes, every golden
   cut from the old render stops matching, and nobody sees it because the
   threshold still says pass. */
import { linesProblem, linesOf, lineHtml } from '../src/lines.mjs';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const cases = [
  [{ template: 'title', text: 'الفيديو بتاعك بيتشاف ٤ ثواني', lines: ['الفيديو بتاعك', 'بيتشاف ٤ ثواني'] }, null, 'explicit lines that rejoin to the sentence'],
  [{ template: 'title', text: 'الفيديو بتاعك بيتشاف ٤ ثواني' }, 'no lines', 'no lines array'],
  [{ template: 'comment', text: 'ذكر صغير وأجر كبير', lines: ['ذكر صغير', 'وأجر كبير'] }, null, 'a comment beat with two lines'],
  [{ template: 'quote', text: 'المشكلة مش في الفيديو', lines: ['المشكلة مش في الفيديو', ''] }, 'empty', 'an empty line entry'],
  [{ template: 'title', text: 'المشكلة مش في الفيديو', lines: ['المشكلة', 'مش فالفيديو'] }, 'rejoin', 'lines that rejoin to different words'],
  [{ template: 'counter', text: null, lines: null }, null, 'a counter needs no lines'],
  [{ template: 'list', text: null, items: ['أ', 'ب'] }, null, 'a list carries its own array']
];

let bad = 0;
for (const [beat, want, what] of cases) {
  const got = linesProblem(beat);
  const ok = want === null ? got === null : got !== null && got.includes(want);
  if (!ok) { bad++; console.error(`✗ ${what}: expected ${want || 'no problem'}, got ${got || 'no problem'}`); }
  else console.log(`✓ ${what}`);
}

const html = lineHtml({ template: 'title', text: 'أ ب', lines: ['أ', 'ب'] }, esc);
if (!/class="ln"/.test(html) || html.split('class="ln"').length - 1 !== 2) {
  bad++; console.error('✗ each declared line must render as its own .ln span');
} else console.log('✓ each declared line renders as its own span');
if (linesOf({ lines: ['  أ  ', 'ب '] }).join('|') !== 'أ|ب') {
  bad++; console.error('✗ lines are normalised before use');
} else console.log('✓ lines are normalised before use');

if (bad) process.exit(1);
console.log(`✓ ${cases.length} line cases, the renderer never chooses a break point`);
