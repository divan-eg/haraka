/* The image and human template.
   Every other template is type on a ground, which meant the repo enforced
   motion/beat-has-image while having no way to satisfy it. This is the way:
   a full-bleed image or portrait, an optional caption band, and a slow push so
   the first frame is never static. */
import { lineHtml } from '../src/lines.mjs';

const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function media(beat, ctx) {
  const src = ctx.asset(beat.image || beat.human);
  const focus = beat.focus || '50% 40%';
  const caption = beat.text
    ? `<div class="band"><div class="cap" dir="rtl">${lineHtml(beat, esc)}</div></div>`
    : '';
  const kicker = beat.kicker ? `<div class="kicker over" dir="rtl">${esc(beat.kicker)}</div>` : '';
  const html = `
  <div class="frame">
    <img class="shot" src="${src}" style="object-position:${focus}" alt="">
    <div class="scrim"></div>
    ${kicker}
    ${caption}
  </div>`;
  // the push runs the whole beat, so frame 0 differs from frame 1 and the beat
  // never sits still; the caption rises inside the first 500ms
  const anim = [
    { sel: '.shot', from: { scale: 1.02 }, to: { scale: 1.09 }, start: 0, dur: beat.dur || 4000, ease: 'linear' }
  ];
  if (beat.text) anim.push({ sel: '.band', from: { opacity: 0, y: 26 }, to: { opacity: 1, y: 0 }, start: 80, dur: 420, ease: 'outCubic' });
  if (beat.kicker) anim.push({ sel: '.kicker', from: { opacity: 0, y: 10 }, to: { opacity: 1, y: 0 }, start: 40, dur: 360 });
  return { html, anim };
}
