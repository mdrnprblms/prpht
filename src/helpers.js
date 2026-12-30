/* Shared by every file: finding elements, escaping text, prices, icons. */
import { kickoffParser } from './rules.js';
import { S } from './state.js';

/** @type {(selector: string, within?: any) => any} */
export const $ = (s, r = document) => r.querySelector(s);
/** @type {(selector: string, within?: any) => any[]} */
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s =>
  String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
/* Shown as the nearest price a bookmaker would quote. Returns are always worked out from the exact price. */
/** @type {[string, number][]} */
const PRICES = [
  '1/100',
  '1/50',
  '1/33',
  '1/25',
  '1/20',
  '1/16',
  '1/14',
  '1/12',
  '1/10',
  '1/9',
  '1/8',
  '1/7',
  '1/6',
  '1/5',
  '2/9',
  '1/4',
  '2/7',
  '3/10',
  '1/3',
  '4/11',
  '2/5',
  '4/9',
  '1/2',
  '8/15',
  '4/7',
  '8/13',
  '4/6',
  '8/11',
  '4/5',
  '5/6',
  '10/11',
  '1/1',
  '11/10',
  '6/5',
  '5/4',
  '11/8',
  '6/4',
  '13/8',
  '7/4',
  '15/8',
  '2/1',
  '9/4',
  '5/2',
  '11/4',
  '3/1',
  '10/3',
  '7/2',
  '4/1',
  '9/2',
  '5/1',
  '11/2',
  '6/1',
  '13/2',
  '7/1',
  '15/2',
  '8/1',
  '17/2',
  '9/1',
  '10/1',
  '11/1',
  '12/1',
  '14/1',
  '16/1',
  '18/1',
  '20/1',
  '22/1',
  '25/1',
  '28/1',
  '33/1',
  '40/1',
  '50/1',
  '66/1',
  '80/1',
  '100/1',
].map(s => {
  const [a, b] = s.split('/').map(Number);
  return [s, a / b];
});
export function frac(dec) {
  const p = dec - 1;
  if (!(p > 0)) return '1/1';
  if (p > 100) return `${Math.round(p)}/1`;
  return PRICES.reduce((best, x) => (Math.abs(Math.log(x[1] / p)) < Math.abs(Math.log(best[1] / p)) ? x : best))[0];
}
export const rnd = (a, b) => a + Math.floor(Math.random() * (b - a));
export const isDark = () =>
  document.documentElement.dataset.theme
    ? document.documentElement.dataset.theme === 'dark'
    : matchMedia('(prefers-color-scheme:dark)').matches;
export const reduceMotion = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const PHOTOS = {}; // lower-cased name -> picture
export const KICK = kickoffParser([]);

/* ===== Icons (SF Symbol stand-ins) ===== */
export const svg = (d, w = 2) => `<svg class="i s" viewBox="0 0 24 24" stroke-width="${w}">${d}</svg>`;
export const I = {
  person: svg(
    '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="10" r="3.2"/><path d="M5.8 18.6c1.6-2.5 3.9-3.6 6.2-3.6s4.6 1.1 6.2 3.6"/>',
  ),
  trend: svg('<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>', 2.4),
  heart: svg('<path d="M12 20.3S3.5 15.4 3.5 9.4A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8.5 2.4c0 6-8.5 10.9-8.5 10.9z"/>'),
  heartf:
    '<svg class="i" viewBox="0 0 24 24"><path d="M12 20.3S3.5 15.4 3.5 9.4A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8.5 2.4c0 6-8.5 10.9-8.5 10.9z" fill="currentColor"/></svg>',
  plus: svg('<path d="M12 4.5v15M4.5 12h15"/>', 2.8),
  pluscirc: svg('<circle cx="12" cy="12" r="10"/><path d="M12 7.5v9M7.5 12h9"/>'),
  docsrch: svg(
    '<path d="M13 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4M13 3l6 6v2M13 3v5a1 1 0 0 0 1 1h5"/><circle cx="16" cy="16.5" r="3"/><path d="M18.3 18.8L21 21.5"/>',
    1.6,
  ),
  xfill:
    '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="currentColor" mask="url(#mx)"/></svg>',
  chkfill:
    '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="currentColor" mask="url(#mc)"/></svg>',
  circle: svg('<circle cx="12" cy="12" r="10.2"/>', 1.8),
  check: svg('<path d="M4.5 12.5l5 5L19.5 7"/>', 2.6),
  copy: svg(
    '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8"/>',
  ),
  chevR: svg('<path d="M9 5l7 7-7 7"/>', 3),
  chevL: svg('<path d="M15 4.5L7.5 12l7.5 7.5"/>', 2.8),
  chevD: svg('<path d="M5 9l7 7 7-7"/>', 3),
  chevU: svg('<path d="M5 15l7-7 7 7"/>', 3),
  updown: svg('<path d="M7 9.5l5-5 5 5M7 14.5l5 5 5-5"/>', 2.4),
  trophy: svg(
    '<path d="M7 4h10v6a5 5 0 0 1-10 0V4zM7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5M12 15v3M8.5 20h7"/>',
    1.8,
  ),
  target: svg(
    '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/>',
  ),
  phone: svg(
    '<path d="M6.6 3.5l2.2-.3 1.8 4.2-1.9 1.4a11 11 0 0 0 5.5 5.5l1.4-1.9 4.2 1.8-.3 2.2a2.5 2.5 0 0 1-2.5 2.1A15.5 15.5 0 0 1 4.5 6a2.5 2.5 0 0 1 2.1-2.5z"/>',
    1.8,
  ),
  seal: '<svg class="i" viewBox="0 0 24 24"><path d="M12 1.5l2.6 2 3.3-.3 1.1 3.1 2.8 1.8-.9 3.2.9 3.2-2.8 1.8-1.1 3.1-3.3-.3-2.6 2-2.6-2-3.3.3-1.1-3.1-2.8-1.8.9-3.2-.9-3.2 2.8-1.8L6.1 3.2l3.3.3z" fill="currentColor" mask="url(#mc)"/></svg>',
  tap: svg(
    '<path d="M9.5 12V5.5a1.6 1.6 0 0 1 3.2 0V11l4.2.9a2.2 2.2 0 0 1 1.7 2.3l-.4 3.3a3 3 0 0 1-3 2.6H11a3 3 0 0 1-2.5-1.3L5.6 14a1.2 1.2 0 0 1 1.7-1.6z"/>',
    1.8,
  ),
  share: svg(
    '<path d="M12 15V3.5M8 7l4-4 4 4M7 10.5H6a2 2 0 0 0-2 2V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6.5a2 2 0 0 0-2-2h-1"/>',
  ),
  up: svg('<path d="M12 19V5M6 11l6-6 6 6"/>', 2.8),
  dots: '<svg class="i" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2.200"/><circle cx="12" cy="12" r="2.200"/><circle cx="19" cy="12" r="2.200"/></svg>',
  x: svg('<path d="M6 6l12 12M18 6L6 18"/>', 3.2),
  pound: svg(
    '<circle cx="12" cy="12" r="10"/><path d="M15 8.5c-.6-1-1.5-1.5-2.6-1.5-1.7 0-2.7 1.2-2.7 2.9 0 2 .5 3.2.3 4.8-.1.8-.5 1.6-1.2 2.3H15.5M8.3 12.300h5.200"/>',
    1.7,
  ),
  ticket: svg(
    '<path d="M5.5 3.500h13v17l-2.200-1.500-2.200 1.500-2.100-1.500-2.100 1.500-2.200-1.500-2.200 1.500zM9 8.500h6M9 12.500h6"/>',
    1.8,
  ),
  cal: svg(
    '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M12 12.5v5M9.5 15h5"/>',
    1.8,
  ),
  month: svg(
    '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M9.200 10v10.500M14.800 10v10.500M3.5 15.200h17"/>',
    1.7,
  ),
  video: svg(
    '<rect x="2.5" y="6.5" width="13" height="11" rx="2.5"/><path d="M15.5 10.500l6-3v9l-6-3M9 9.500v5M6.500 12h5"/>',
    1.8,
  ),
};
const SYM = {
  'For You':
    '<path d="M10 3l2 5.5L17.500 10 12 12l-2 5.500L8 12l-5.500-2L8 8.500zM18 14l1 2.500 2.500 1-2.500 1L18 21l-1-2.500-2.500-1 2.500-1z"/>',
  Politics: '<path d="M3 9l9-5 9 5zM5 11v7M10 11v7M14 11v7M19 11v7M3 20.500h18"/>',
  Gaming:
    '<rect x="2.500" y="7" width="19" height="11" rx="5.500"/><path d="M7.500 10.500v4M5.500 12.500h4M16 11.500h.01M18 14h.01"/>',
  Energy: '<path d="M13 2L4.500 14H11l-1 8 8.500-12H12z"/>',
  Tech: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2.500V6M15 2.500V6M9 18v3.500M15 18v3.500M2.500 9H6M2.500 15H6M18 9h3.500M18 15h3.500"/>',
  Crypto:
    '<circle cx="12" cy="12" r="10"/><path d="M9.500 7.500h4a2.200 2.200 0 0 1 0 4.500h-4zm0 4.500h4.500a2.200 2.200 0 0 1 0 4.500H9.500zM11 5.500v2M11 16.500v2"/>',
  'Mini Games':
    '<rect x="3" y="8" width="12" height="12" rx="3"/><path d="M9 8l3-4.500 9 4-3.500 9-2.500-1M7 12h.01M11 16h.01"/>',
};
export const SPORT_ASSET = {
  Football: 'football',
  Basketball: 'basketball',
  Cricket: 'cricket',
  Racing: 'racing',
  Tennis: 'tennis',
  'Love Island': 'love-island',
};
export const MINI = 'Mini Games';
export const sportIcon = s =>
  SPORT_ASSET[s]
    ? `<span class="sico" style="--src:url(../icon-${SPORT_ASSET[s]}.svg)"></span>`
    : SYM[s]
      ? svg(SYM[s])
      : S.markets.includes(s)
        ? I.trend
        : '';
/* Opens a chosen photo. Some iPhones refuse the quick way for photos they can still show
   (Live Photos, HEIC, older versions of iOS), so a refusal is tried again as an ordinary picture. */
const UNREADABLE = 'That photo could not be read. Try another one, or a screenshot of it.';
export async function openPhoto(file) {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    const image = new Image(),
      url = URL.createObjectURL(file);
    try {
      await new Promise((ok, no) => {
        image.onload = ok;
        image.onerror = no;
        image.src = url;
      });
      if (!image.width || !image.height) throw new Error('empty');
      return image;
    } catch {
      throw new Error(UNREADABLE);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}
export const photoBlob = canvas =>
  new Promise((ok, no) => canvas.toBlob(b => (b ? ok(b) : no(new Error(UNREADABLE))), 'image/jpeg', 0.85));
/* The file from a photo picker. Emptied each time, or choosing the same photo again would do nothing. */
export function takeFile(input) {
  const file = input.files[0];
  input.value = '';
  return file;
}
/* A square cut from the middle, small. Redrawing it also drops where it was taken. */
export async function squarePhoto(file) {
  const image = await openPhoto(file);
  const side = Math.min(image.width, image.height),
    canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.min(512, side);
  canvas
    .getContext('2d')
    .drawImage(
      image,
      (image.width - side) / 2,
      (image.height - side) / 2,
      side,
      side,
      0,
      0,
      canvas.width,
      canvas.height,
    );
  return photoBlob(canvas);
}
