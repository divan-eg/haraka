/* Two layers, one boundary.
   The DOM layer sees what the page computed: content, style intent, overflow,
   bidi order. The file layer sees what a page cannot: time, audio, and
   relationships between beats. They are not flattened into one list, because a
   single list quietly loses the audio half: a DOM check has no way to express
   "the caption starts 200ms after the voice", and a file check cannot see that
   letter-spacing pulled a word apart.

   Measured 2026-12-28, from the video-craft agent's own test: rebuilding a film
   with one beat's Arabic reversed left their DOM-and-CSS check returning the
   same 20 of 22. A layer that cannot see the difference is the weaker half for
   anything the pixels show. Hence: DOM for what the DOM can see, files for
   what only files can see, and every rule declared in exactly one layer. */

export const BOUNDARY = {
  dom: 'content, style intent, overflow, bidi order, what the rendered page computed',
  file: 'time, audio, cross-beat relationships, and anything that only exists after encoding'
};

export const LAYER = {
  // Arabic, measured on the live page
  'direction': 'dom',
  'negative-letter-spacing': 'dom',
  'line-height': 'dom',
  'font-fallback': 'dom',
  'font-loaded': 'dom',
  'presentation-forms': 'dom',
  'numerals': 'dom',
  'numerals-mixed': 'dom',
  'fragmentation': 'dom',
  'safe-area/overflow': 'dom',
  'safe-area/line-overflow': 'dom',

  // writing and structure: declared in the spec, checked before rendering
  'writing/hook-first': 'file',
  'writing/missing-question': 'file',
  'writing/turn-last': 'file',
  'writing/line-length': 'file',
  'writing/number-mismatch': 'file',
  'writing/number-unspoken': 'file',
  'writing/hook-no-self': 'file',
  'writing/hook-word-count': 'file',
  'writing/brand-twice': 'file',
  'writing/cta-spoken': 'file',
  'writing/length-default': 'file',
  'writing/sentence-length': 'file',
  'writing/beat-too-long': 'file',
  'writing/too-short': 'file',
  'writing/too-long': 'file',
  'writing/item-length': 'file',
  'writing/empty': 'file',
  'writing/hook-start': 'file',
  'writing/hook-window': 'file',
  'writing/hook-entrance': 'file',

  // motion: opening is a property of the template, the rest are pixels or time
  'motion/opening': 'dom',
  'motion/frame-zero': 'dom',
  'motion/static-hold': 'dom',
  'motion/beat-has-image': 'file',
  'motion/text-hold': 'file',
  'motion/caption-onset': 'file',

  // audio: nothing here exists until the mix does
  'audio/missing-voice': 'file',
  'audio/true-peak': 'file',
  'audio/loudness-range': 'file',
  'audio/mono-check': 'file',
  'audio/bass-roll': 'file',
  'audio/phone-test': 'file',

  // release: about the film's life, not its frames
  'data/variant-set': 'file',
  'data/four-metrics': 'file',

  // spec shape
  'spec/numerals': 'file',
  'spec/fps': 'file',
  'spec/beat-dur': 'file',
  'spec/genre': 'file',
  'spec/last-frame': 'file',
  'spec/lines': 'file',
  'raster/golden-encode': 'file'
};

export function layerOf(rule) {
  return LAYER[rule] || null;
}
