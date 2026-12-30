import { AUDIT } from './arabic.mjs';
import { checkMotion } from './motion.mjs';
import { linesProblem } from '../lines.mjs';
import { checkWriting, checkNumbers, checkHookSelf, checkHookWords, checkBrand, checkCta, checkLength, checkSentences, checkBeatImages } from './writing.mjs';

const GENRES = ['promo', 'devotional', 'adhkar', 'explainer', 'announcement', 'demo'];

export function checkSpec(spec) {
  const v = [];
  /* Genre and last frame are required input, not optional metadata: the genre
     decides which pacing rules apply, and the last frame is the only thing that
     answers "does this film end properly". Without them the merged pipeline
     keeps the DOM gates and loses the checks that need context. */
  if (!GENRES.includes(spec.genre)) {
    v.push({ rule: 'spec/genre', detail: `genre must be one of ${GENRES.join('|')}; it decides which pacing rules apply` });
  }
  if (typeof spec.last_frame !== 'string' || !spec.last_frame.trim()) {
    v.push({ rule: 'spec/last-frame', detail: 'last_frame is required: describe what the final frame shows (a brand lockup, a question card, a CTA)' });
  }
  const nums = ['arabic-indic', 'latin'];
  if (!nums.includes(spec.numerals || 'arabic-indic')) v.push({ rule: 'spec/numerals', detail: `numerals must be one of ${nums.join('|')}` });
  if (![24, 25, 30, 50, 60].includes(spec.fps || 30)) v.push({ rule: 'spec/fps', detail: 'fps must be 24, 25, 30, 50 or 60' });
  for (const b of spec.beats || []) {
    if (typeof b.dur !== 'number' || b.dur <= 0) v.push({ rule: 'spec/beat-dur', detail: `beat ${b.id || b.template} has no positive dur` });
    /* Break points are input. A renderer that wraps decides them itself, and
       then a font metric change moves every golden without the spec changing. */
    const lp = linesProblem(b);
    if (lp) v.push({ rule: 'spec/lines', beat: b.id || b.template, detail: `beat ${b.id || b.template}: ${lp}` });
  }
  return v;
}

import { existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';

/* A beat with a "say" line promises the viewer a voice. If the audio behind that
   promise is missing, the render used to succeed and the film simply went quiet:
   the one failure a viewer notices immediately and an agent never does. */
export function checkAudio(spec, specPath) {
  const v = [];
  const beats = spec.beats || [];
  const base = dirname(resolve(specPath));
  const dir = resolve(base, spec.voice_dir || 'assets/voice');
  const canSynth = Boolean(process.env.GEMINI_API_KEY);
  let t = 0;
  beats.forEach((b, i) => {
    if (b.say && !canSynth && !existsSync(join(dir, `b${i}.wav`))) {
      v.push({ rule: 'audio/missing-voice', beat: i,
        detail: `beat ${i} declares a spoken line but ${join(dir, `b${i}.wav`)} is missing and GEMINI_API_KEY is not set` });
    }
    t += b.dur || 0;
  });
  return v;
}

export { AUDIT, checkWriting, checkNumbers, checkMotion, checkHookSelf, checkHookWords, checkBrand, checkCta, checkLength, checkSentences, checkBeatImages };
