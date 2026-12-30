/* Goldens are cut from the same encode as the film under test, or they measure
   the encoder instead of the film.

   The craft agent's own numbers: goldens pulled from source PNGs scored 1.51
   mean against a ceiling of 2.0. Encode noise alone ate three quarters of the
   allowance, so a golden from a different encode leaves a threshold that
   cannot fail anything real. This gate compares the encode fingerprint the
   goldens were cut from against the film's own, and refuses the comparison
   when they differ. */

import { spawnSync } from 'node:child_process';

export function encodeFingerprint(e) {
  if (!e) return null;
  return [
    e.codec || '?',
    `${e.width || '?'}x${e.height || '?'}`,
    e.fps ? Number(e.fps).toFixed(3) : '?',
    e.pix_fmt || '?',
    e.encoder || '?'
  ].join('|');
}

/* Read the fingerprint off the file itself. Guessing it from the render
   settings is how the two drift apart: a preset or an ffmpeg bump changes the
   bytes without touching the spec. */
export function probeEncode(file) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0',
    '-show_entries', 'stream=codec_name,width,height,pix_fmt,r_frame_rate:stream_tags=encoder',
    '-of', 'json', file], { encoding: 'utf8' });
  if (r.status !== 0) return null;
  try {
    const s = (JSON.parse(r.stdout).streams || [])[0];
    if (!s) return null;
    const [n, d] = String(s.r_frame_rate || '0/1').split('/').map(Number);
    return { codec: s.codec_name, width: s.width, height: s.height,
      fps: d ? n / d : n, pix_fmt: s.pix_fmt, encoder: (s.tags || {}).encoder || 'unknown' };
  } catch { return null; }
}

export function checkGoldenEncode(manifest, film) {
  const v = [];
  const want = encodeFingerprint(manifest && manifest.encode);
  if (!want) {
    v.push({ rule: 'raster/golden-encode',
      detail: 'the golden manifest does not say which encode its frames were cut from; a golden with no provenance cannot be trusted against this film' });
    return v;
  }
  const got = encodeFingerprint(film);
  if (!got) {
    v.push({ rule: 'raster/golden-encode', detail: 'the film under test could not be probed, so its encode cannot be matched to the goldens' });
    return v;
  }
  if (want !== got) {
    v.push({ rule: 'raster/golden-encode',
      detail: `goldens were cut from ${want}; the film under test is ${got}. Re-cut the goldens from this encode or render this encode.` });
  }
  return v;
}
