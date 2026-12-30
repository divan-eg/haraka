/* The comment-box unit: one dark input field held for the whole film, with the
   words changing inside it. This is the shape video 2 is built on, so it is a
   template rather than a one-off, and the field's geometry comes from
   templates/comment-box.json so the drawing and the layout cannot disagree.

   Two things are structural, not cosmetic:
   - the text sits inside the stroke, centred in the field. It used to straddle
     the top border, which reads as text spilling out of an input box.
   - the line and the caret are one flex row that cannot wrap. Their beat 8
     measured 564px of text in a 564px field and the caret wrapped alone onto a
     second line, which is why the beat looked like a bare cursor. A caret that
     does not fit overflows and the line-overflow gate fails the render; it can
     never be pushed onto its own line. */
import { readFileSync } from 'node:fs';
import { lineHtml, linesOf } from '../src/lines.mjs';

const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const BOX = JSON.parse(readFileSync(new URL('./comment-box.json', import.meta.url), 'utf8'));
const DEFAULT_UNIT = { font_px: 60, text_width_px: 564, sub_width_px: 632 };

export function comment(beat, ctx) {
  const src = ctx.asset(beat.image);
  const u = { ...DEFAULT_UNIT, ...(ctx.spec && ctx.spec.unit ? ctx.spec.unit : {}), ...(beat.unit || {}) };
  const f = BOX.field;
  const left = Math.round(f.x + (f.w - u.text_width_px) / 2);
  const caret = beat.caret ? '<span class="caret"></span>' : '';
  /* The caret rides inside the last declared line, so it is part of that line's
     nowrap box: it cannot be pushed onto a line of its own. */
  const fieldLines = linesOf(beat) || [beat.text || ''];
  const fieldHtml = fieldLines
    .map((l, i) => `<span class="ln">${esc(l)}${i === fieldLines.length - 1 ? caret : ''}</span>`)
    .join('');
  /* One brand, one colour. The corner mark and the end card are the same mark:
     grey on one beat and amber on another reads as two different brands. */
  const brand = beat.brand
    ? `<div class="brand ${beat.brand_slot === 'endcard' ? 'endcard' : 'corner'}" dir="rtl">${esc(beat.brand)}</div>`
    : '';
  /* The ask and the brand are one group directly under the field. They were
     280px apart, which read as two unrelated elements rather than an end card. */
  const cta = beat.cta_lines
    ? `<div class="endcard-group" dir="rtl" style="top:${f.y + f.h + 40}px;left:${Math.round(f.x + (f.w - u.sub_width_px) / 2)}px;width:${f.w - 160}px">
        <div class="cta-line" style="font-size:${u.font_px}px">${lineHtml({ template: 'title', text: beat.cta_line, lines: beat.cta_lines }, esc)}</div>
        ${beat.brand && beat.brand_slot === 'endcard' ? `<div class="brand-under">${esc(beat.brand)}</div>` : ''}
      </div>`
    : '';
  const html = `
  <div class="frame">
    <img class="shot" src="${src}" alt="">
    <div class="unit" style="left:${left}px;width:${u.text_width_px}px;top:${f.y}px;height:${f.h}px;font-size:${u.font_px}px">
      <div class="furniture" dir="rtl">
        <span class="avatar" aria-hidden="true">أ</span>
        <span class="meta">
          <span class="label-comment">تعليق</span>
          <span class="who">${esc((beat.brand || (ctx.spec && ctx.spec.brand) || ''))} · الآن</span>
        </span>
      </div>
      <div class="line" dir="rtl">${fieldHtml}</div>
      ${beat.sub ? `<div class="sub2" dir="rtl">${esc(beat.sub)}</div>` : ''}
    </div>
    ${cta}
    ${beat.brand && beat.brand_slot !== 'endcard' ? brand : ''}
  </div>`;
  const anim = [
    { sel: '.shot', from: { scale: 1.0 }, to: { scale: 1.02 }, start: 0, dur: beat.dur || 2200, ease: 'linear' },
    /* Frame zero shows the line. A 220ms fade from nothing means the first
       frame of the film carries no text at all, which is both a lie against
       "text at 0ms" and the reason frame zero had almost no edges. */
    { sel: '.line', from: { opacity: 1, y: 6 }, to: { opacity: 1, y: 0 }, start: 0, dur: 240, ease: 'outCubic' }
  ];
  if (beat.sub) anim.push({ sel: '.sub2', from: { opacity: 0, y: 8 }, to: { opacity: 1, y: 0 }, start: 240, dur: 300 });
  if (beat.cta_lines) anim.push({ sel: '.endcard-group', from: { opacity: 1, y: 8 }, to: { opacity: 1, y: 0 }, start: 0, dur: 300 });
  if (beat.brand) anim.push({ sel: '.brand', from: { opacity: 0 }, to: { opacity: beat.brand_slot === 'endcard' ? 0.95 : 0.45 }, start: 120, dur: 320 });
  return { html, anim };
}
