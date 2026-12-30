/* Explicit lines, never auto-wrap.
   The spec names the break points. A renderer that wraps for you re-breaks the
   moment a font metric, a width or a fallback changes, and every golden cut from
   the old render silently stops matching while the threshold stays green.
   Measured on the craft agent's own set: goldens pulled from source PNGs scored
   1.51 mean against a 2.0 ceiling, so encode noise alone ate three quarters of
   the allowance before any layout change was involved. */

const norm = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

/* Templates that put a sentence on screen. A counter has no sentence; a list
   has items, and its items are already an explicit array. */
export const TEXT_TEMPLATES = ['title', 'quote', 'comment', 'media'];

export function linesOf(beat) {
  if (!Array.isArray(beat.lines) || !beat.lines.length) return null;
  return beat.lines.map(norm);
}

/* What is wrong with this beat's lines, or null when they are usable. The
   second case matters as much as the first: lines that rejoin to different
   words mean the break points were edited without the sentence, and the film
   would say something the spec does not. */
export function linesProblem(beat) {
  if (!TEXT_TEMPLATES.includes(beat.template)) return null;
  if (beat.text == null || !norm(beat.text)) return null;
  const lines = linesOf(beat);
  if (!lines) return 'no lines array: the spec names the break points, the renderer does not wrap';
  if (lines.some((l) => !l)) return 'a lines entry is empty';
  const joined = norm(lines.join(' '));
  if (norm(beat.text) !== joined) return `lines rejoin to "${joined}" but text is "${norm(beat.text)}"`;
  return null;
}

/* One span per declared line. Nothing here decides where a line ends. */
export function lineHtml(beat, esc) {
  const lines = linesOf(beat);
  if (!lines) return esc(beat.text);
  return lines.map((l) => `<span class="ln">${esc(l)}</span>`).join('');
}
