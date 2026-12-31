/* Beta only: a bet or your own story, sent to a friend in prpht, or out to Instagram, TikTok, Snapchat, Facebook and the rest.
   A website can only put a picture into those apps through the phone's own share menu, so that is what the button opens.
   Where there is no such menu the picture is saved instead, and there are links for the sites that take one.
   The picture is public once it is out, so it never carries the stake, what it returns, a friend's name or an invite code. */
import { BRAND } from './brand.js';
import { API } from './api.js';
import { addActions } from './hooks.js';
import { S } from './state.js';
import { esc, frac, photoBlob } from './helpers.js';
import { fault } from './dialogs.js';
import { avatar } from './page-foryou.js';
import { Social } from './server-social.js';
import { SHEETS, closeSheet, formSec, openSheet, renderSheet } from './sheets.js';
import { Install } from './install.js';

const W = 1080,
  H = 1920, // the shape of a story. Instagram and TikTok cover the top and bottom with their own buttons, so nothing goes there
  EDGE = 90,
  INK = '#111111';
const HOME = `https://${BRAND.site}`;

/* The date itself: "Today" would be wrong by the time most people see it. */
export const day = at =>
  new Date(at)
    .toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    .replace(/,/g, '');

/** @typedef {{ small: string, title: string, under: string, odds: string, legs: string[][], text: string, result?: string }} CardWords */
/** What goes on the picture, and the words that go with a link.
    @param {{ selection: string, match: string, league?: string, price: number, starts?: string, market?: string }} b */
export const betWords = b => {
  const title =
    b.market === 'Winner' ? b.selection : b.selection === 'Draw' ? 'It ends in a draw' : `${b.selection} to win`;
  return {
    small: [b.league, b.starts && day(b.starts)].filter(Boolean).join(' · '),
    title,
    under: b.match,
    odds: frac(Number(b.price)),
    legs: [],
    text: `${title} at ${frac(Number(b.price))}. ${b.match}.`,
  };
};
/** @param {{ title: string, legs: { selection: string, match: string, price: number }[] }} a */
export const accaWords = a => {
  const odds = frac(a.legs.reduce((all, l) => all * Number(l.price), 1));
  return {
    small: `${a.legs.length}-fold`,
    title: a.title,
    under: '',
    odds,
    legs: a.legs.map(l => [l.selection === 'Draw' ? `Draw: ${l.match}` : l.selection, frac(Number(l.price))]),
    text: `${a.title}: ${a.legs.length} picks at ${odds}.`,
  };
};
export const plainWords = text => ({ small: '', title: text, under: '', odds: '', legs: [], text });

/* ---- The picture ---- */
const font = (weight, px) => `${weight} ${px}px 'Zalando Sans Expanded', system-ui, sans-serif`;
/** @type {Promise<Path2D[]> | null} */
let logo = null; // its shapes, so it can be drawn in white
const loadLogo = () =>
  (logo ??= fetch('../logo.svg')
    .then(r => r.text())
    .then(t => [...t.matchAll(/ d="([^"]+)"/g)].map(m => new Path2D(m[1])))
    .catch(() => {
      logo = null;
      return [];
    }));

/* The words cut into rows that fit, at the largest size that takes no more than `most` of them. */
function fit(g, text, weight, px, least, most) {
  for (; ; px -= 4) {
    g.font = font(weight, px);
    const rows = [''];
    for (const word of text.split(/\s+/)) {
      const next = rows.at(-1) ? `${rows.at(-1)} ${word}` : word;
      if (!rows.at(-1) || g.measureText(next).width <= W - EDGE * 2) rows[rows.length - 1] = next;
      else rows.push(word);
    }
    if (px <= least || (rows.length <= most && rows.every(r => g.measureText(r).width <= W - EDGE * 2)))
      return { rows, px, weight, high: rows.length * px * 1.15 };
  }
}
/* What the card needs before it can be drawn. */
export const cardParts = async () => {
  const [shapes] = await Promise.all([
    loadLogo(),
    ...[400, 600, 900].map(w => document.fonts?.load(font(w, 60)).catch(() => {})),
  ]);
  return shapes;
};
async function draw(words) {
  const shapes = await cardParts();
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  paintCard(canvas.getContext('2d'), words, shapes);
  return photoBlob(canvas);
}
/** The card, 1080 by 1920. `result` is only for a bet on a profile: how it came out.
    @param {CanvasRenderingContext2D} g @param {CardWords} words @param {Path2D[]} shapes */
export function paintCard(g, words, shapes) {
  // the app icon's colours: pale at the top left, dark at the bottom right
  g.fillStyle = '#a6c154';
  g.fillRect(0, 0, W, H);
  /** @type {[number, number, string[]][]} */
  const glows = [
    [0, 0, ['#e0e8b8', '#dadfab', '#c2bc86', '#a6c16c', '#a6c15400']],
    [W, H, ['#6f7a4e', '#7f8152', '#939c52', '#a8ab50', '#a6c15400']],
  ];
  for (const [x, y, stops] of glows) {
    const glow = g.createRadialGradient(x, y, 0, x, y, 1150);
    stops.forEach((c, i) => glow.addColorStop([0, 0.22, 0.5, 0.75, 1][i], c));
    g.fillStyle = glow;
    g.fillRect(0, 0, W, H);
  }
  g.save();
  g.translate(W / 2 - 216 * 1.1, 290);
  g.scale(2.2, 2.2);
  g.fillStyle = '#ffffff';
  for (const s of shapes) g.fill(s);
  g.restore();

  // everything between the logo and the foot, set as one block in the middle
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = INK;
  const { legs } = words;
  const title = fit(g, words.title, 900, 112, 72, 1); // on one line if it can be, a little smaller
  const parts = [
    words.small && fit(g, words.small, 600, 38, 28, 1),
    title.rows.length === 1 ? title : fit(g, words.title, 900, legs.length ? 88 : 112, 44, legs.length ? 2 : 5),
    words.under && fit(g, words.under, 600, 46, 30, 2),
  ].filter(Boolean);
  const leg = legs.length > 12 ? 744 / legs.length : legs.length > 8 ? 62 : 80,
    oddsPx = legs.length ? 120 : 190;
  const high =
    parts.reduce((all, p) => all + p.high + 34, 0) +
    (legs.length ? legs.length * leg + 34 : 0) +
    (words.odds ? oddsPx * 1.3 : 0) +
    (words.result ? 90 : 0);
  let y = 1000 - high / 2;
  for (const p of parts) {
    g.font = font(p.weight, p.px);
    p.rows.forEach((row, i) => g.fillText(row, W / 2, y + (i + 0.5) * p.px * 1.15));
    y += p.high + 34;
  }
  for (const [name, odds] of legs) {
    g.textAlign = 'right';
    g.font = font(900, leg * 0.5);
    g.fillText(odds, W - EDGE, y + leg / 2);
    const room = W - EDGE * 2 - g.measureText(odds).width - 40;
    g.textAlign = 'left';
    g.font = font(600, leg * 0.5);
    g.fillText(name, EDGE, y + leg / 2, room);
    y += leg;
  }
  if (legs.length) y += 34;
  if (words.odds) {
    g.textAlign = 'center';
    g.font = font(900, oddsPx);
    g.fillText(words.odds, W / 2, y + oddsPx * 0.65);
    y += oddsPx * 1.3;
  }
  if (words.result) {
    g.textAlign = 'center';
    g.font = font(900, 64);
    g.fillText(words.result, W / 2, y + 45, W - EDGE * 2);
  }
  g.textAlign = 'center';
  g.font = font(600, 40);
  g.fillText(`${BRAND.site} · 18+`, W / 2, 1540);
}

/* ---- The sheet ---- */
/** @typedef {{ key: string, path: string, state: 'sending' | 'sent' | 'failed' }} Sending one friend's copy */
/** @typedef {{ event: string, selection: string }[]} Legs what a friend can put on their own slip */
/** @type {{ words: ReturnType<typeof plainWords>, legs: Legs, file: File | null, url: string, sent: Map<string, Sending> } | null} */
let now = null;
let busy = false;
const canSend = file => {
  try {
    return !!navigator.canShare?.({ files: [file] });
  } catch {
    return false;
  }
};
/** Opens the sheet for a bet, or for a picture that already exists. The picture is made before the button can be
    pressed: a phone only opens its share menu straight from a tap.
    @param {ReturnType<typeof plainWords>} words
    @param {{ legs?: Legs | null, picture?: () => Promise<Blob> }} [more] legs: the bet, while it is still open */
export async function openShare(words, { legs, picture = () => draw(words) } = {}) {
  if (now?.url) URL.revokeObjectURL(now.url);
  const mine = (now = { words, legs: legs || [], file: null, url: '', sent: new Map() });
  openSheet('social');
  try {
    const blob = await picture();
    if (now !== mine) return;
    mine.file = new File([blob], `${BRAND.name}.jpg`, { type: 'image/jpeg' });
    mine.url = URL.createObjectURL(mine.file);
    if (S.sheet?.type === 'social') renderSheet();
  } catch {
    if (now === mine && S.sheet?.type === 'social') fault('The picture could not be made. Close this and try again.');
  }
}
/** @type {[string, (text: string) => string][]} */
const LINKS = [
  ['WhatsApp', text => `https://wa.me/?text=${encodeURIComponent(`${text} ${HOME}`)}`],
  ['Facebook', () => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(HOME)}`],
  ['X', text => `https://x.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(HOME)}`],
];
/* Friends in prpht, sent it as a photo message. A bet goes with its selections, for them to copy. */
const STATES = { sending: 'Sending…', sent: 'Sent', failed: 'Try again' };
function friends() {
  const { file, sent } = now,
    list = Social.box.friends;
  if (!list.length) return '';
  return `<div class="sec-h">Send in ${BRAND.name}</div><div class="socialto">${list
    .map(f => {
      const state = sent.get(f.id)?.state,
        done = state === 'sending' || state === 'sent';
      return `<button data-key="${esc(f.id)}" data-act="social.friend" data-id="${esc(f.id)}" ${file && !done ? '' : 'disabled'} class="${state || ''}" aria-label="${esc(`Send to ${f.name}${state ? `: ${STATES[state]}` : ''}`)}">${avatar(f.name, 54)}<span>${esc(state ? STATES[state] : f.name)}</span></button>`;
    })
    .join('')}</div>`;
}
async function sendTo(id) {
  const job = now;
  if (!job?.file) return;
  /** @type {Sending} */
  const one = job.sent.get(id) || { key: crypto.randomUUID(), path: '', state: 'failed' };
  if (one.state !== 'failed') return;
  one.state = 'sending';
  job.sent.set(id, one);
  const redraw = () => {
    if (now === job && S.sheet?.type === 'social') renderSheet();
  };
  redraw();
  try {
    if (!one.path) {
      // each friend has their own copy, and trying again does not upload it twice
      const path = `${await API.userId()}/${crypto.randomUUID()}.jpg`;
      await API.upload(path, job.file, 'message-photos');
      one.path = path;
    }
    const to = { p_to: id, p_photo: one.path, p_key: one.key };
    if (job.legs.length)
      await API.sure('send_bet', { ...to, p_legs: job.legs.map(({ event, selection }) => ({ event, selection })) });
    else await API.sure('send_photo', { ...to, p_once: false });
    one.state = 'sent';
    Social.update?.().catch(() => {}); // the chat list; it catches up by itself if this fails
  } catch (e) {
    one.state = 'failed';
    fault(API.why(e));
  }
  redraw();
}
function body() {
  if (!now) return '';
  const { file, url, words } = now;
  const picture = url
    ? `<img src="${esc(url)}" alt="${esc(`The picture to share: ${words.text}`)}">`
    : '<div class="wait" role="img" aria-label="Making the picture"></div>';
  const row = (act, label, cls = '') =>
    `<button class="rw ${cls}" data-act="social.${act}" ${file ? '' : 'disabled'}>${label}</button>`;
  const send = !file || canSend(file);
  return `<div class="socialpic">${picture}</div>${friends()}${
    send
      ? formSec(
          'Other apps',
          // an iPhone's own menu already has Save Image
          row('send', 'Share picture', 'cta') + (Install.ios ? '' : row('save', 'Save picture')),
          "Pick Instagram, TikTok, Snapchat, Facebook, WhatsApp or anything else in your phone's share menu.",
        )
      : formSec(
          'Other apps',
          row('save', 'Save picture', 'cta'),
          'Then add it to a post on Instagram, TikTok or Snapchat.',
        ) +
        formSec(
          'Post a link instead',
          LINKS.map(
            ([name, to]) =>
              `<a class="rw inv" href="${esc(to(words.text))}" target="_blank" rel="noopener"><span>${name}</span></a>`,
          ).join(''),
          `The link is to ${BRAND.site}, without the picture.`,
        )
  }`;
}

export function useShare() {
  SHEETS.social = { title: 'Share', right: 'Done', label: 'Share', body };
  addActions('social', {
    friend: ({ id }) => sendTo(id),
    async send() {
      if (!now?.file || busy) return;
      busy = true;
      try {
        // the picture alone: with words beside it, some apps drop out of the menu
        await navigator.share({ files: [now.file] });
        closeSheet();
      } catch (e) {
        // AbortError: they closed the menu without choosing
        if (e.name !== 'AbortError') fault('Your phone would not open its share menu. Try again.');
      } finally {
        busy = false;
      }
    },
    save() {
      if (!now?.url) return;
      const a = document.createElement('a');
      a.href = now.url;
      a.download = `${BRAND.name}.jpg`;
      a.click();
    },
  });
}
