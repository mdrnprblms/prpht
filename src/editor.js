/* The story editor: a photo or a colour behind, and words on top that can be dragged, pinched, turned and restyled.
   Drawing goes over the photo and under the words. What is on the canvas is exactly what gets posted. */
import { addActions } from './hooks.js';
import { $, I, esc, openPhoto, photoBlob, svg, takeFile } from './helpers.js';
import { ask, fault } from './dialogs.js';
import { STYLES } from './fancy.js';
import { STICKERS } from './stickers.js';
import { DESIGNS, betOdds, betResult, betTitle, drawBubble, legName } from './bet-art.js';

const W = 1080,
  H = 1920,
  SIZE = 84; // of words at their ordinary size, in picture pixels
const BACKGROUNDS = [
  ['#1f3a24', '#0b0f0b'],
  ['#a5bf47', '#3f6b2a'],
  ['#3b2a7a', '#130c2e'],
  ['#ff8a3d', '#b51f5b'],
  ['#1e78c8', '#0a2342'],
  ['#161616', '#161616'],
];
const COLOURS = [
  ['White', '#ffffff'],
  ['Black', '#111111'],
  ['Green', '#a5bf47'],
  ['Red', '#ff4d4f'],
  ['Yellow', '#ffd23f'],
  ['Blue', '#4db2ff'],
  ['Pink', '#ff6fb5'],
];
const FONTS = [
  ['Bold', "900 %px 'Zalando Sans Expanded', system-ui, sans-serif"],
  ['Classic', 'italic 700 %px Georgia, serif'],
  ['Typewriter', "700 %px 'Courier New', monospace"],
];
const font = (i, px) => FONTS[i][1].replace('%', px);
const STICKER = 320; // across, at its ordinary size, in picture pixels
const art = slug => `../stickers/${slug}.png`;
const SPOTS = [
  [0, 0],
  [-260, -340],
  [260, -340],
  [-260, 340],
  [260, 340],
];
const ICONS = {
  image: svg(
    '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m4 18 5-5 4 4 3-3 4 4"/>',
  ),
  pen: svg('<path d="M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3"/>'),
  sticker: svg(
    '<path d="M20 13 13 20H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3zM20 13h-4a3 3 0 0 0-3 3v4M9 9h.01M15 9h.01M9 13c1 1 2 1 3 .8"/>',
  ),
  bin: svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
};

/** A post for your profile: a photo with bets on it. The bubbles go separately, in `marks`, and are not in the picture.
    @typedef {import('./bet-art.js').PlacedBet} PlacedBet
    @typedef {{ picture: Blob, thumb: Blob, marks: { bet: number, look: import('./bet-art.js').Look }[], words: string, key: string }} Made
    @typedef {{ image: any, bets: PlacedBet[], chosen: PlacedBet[], send: (made: Made) => Promise<void> }} BetPost */
/** It makes a story, or a photo to send someone in a private message (open it with where that one goes).
    @typedef {(picture: Blob, once: boolean, key: string) => Promise<void>} Send
    @param {{ post: (picture: Blob, words: string, key: string) => Promise<void>, other: () => void }} ctx */
export function useEditor(ctx) {
  const layer = document.createElement('div');
  layer.className = 'ed';
  layer.hidden = true;
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-modal', 'true');
  layer.setAttribute('aria-label', 'Make a story');
  layer.innerHTML = `<div class="edtop">
      <button data-act="editor.close" aria-label="Close">${I.x}</button><span class="grow"></span>
      <button data-act="editor.bets" aria-label="Bets on this photo">${I.ticket}</button>
      <button data-act="editor.stickers" aria-label="Add a sticker">${ICONS.sticker}</button>
      <button data-act="editor.pen" aria-label="Draw">${ICONS.pen}</button>
      <button data-act="editor.background" aria-label="Change the background colour"><i class="edswatch"></i></button>
      <label aria-label="Choose a photo">${ICONS.image}<input type="file" accept="image/*"></label>
      <button data-act="editor.add" aria-label="Add words"><b>Aa</b></button></div>
    <div class="edpen" hidden><button data-act="editor.undo">Undo</button><span class="grow"></span><button data-act="editor.pendone">Done</button></div>
    <div class="edstage"><canvas width="${W}" height="${H}" role="img" aria-label="Your story"></canvas>
      <p class="edhint">Add a photo, or tap to type</p><div class="edbin" hidden>${ICONS.bin}</div></div>
    <div class="edbrush" hidden><input type="range" min="6" max="70" step="2" value="18" aria-label="Thickness of the pen">
      <div class="edcolours">${COLOURS.map(([name, hex], i) => `<button data-act="editor.ink" data-v="${i}" style="background:${hex}" aria-label="${name}"></button>`).join('')}</div></div>
    <div class="edfoot"><button class="quiet" data-act="editor.other">Share a bet instead</button><button class="go" data-act="editor.post">Post to your story</button>
      <button class="go" data-act="editor.profile">Post to your profile</button>
      <button class="go alt" data-act="editor.once">View once</button><button class="go" data-act="editor.keep">Keep in chat</button></div>
    <div class="edtray betlist" hidden role="group" aria-label="Your bets">
      <div class="edtools"><span class="grow"></span><button data-act="editor.betsdone">Done</button></div><div class="edbets"></div>
    </div>
    <div class="edtray stickers" hidden role="group" aria-label="Stickers">
      <div class="edtools"><span class="grow"></span><button data-act="editor.traydone">Done</button></div>
      <div class="edgrid">${STICKERS.map(s => `<button data-act="editor.sticker" data-v="${s}" aria-label="${s.replace(/-/g, ' ')}"><img src="${art(s)}" alt="" loading="lazy" width="64" height="64"></button>`).join('')}</div>
    </div>
    <div class="edtype" hidden role="group" aria-label="Words">
      <div class="edtools"><button data-act="editor.font"></button><button data-act="editor.boxed" aria-label="Background behind the words"><b>A</b></button><span class="grow"></span><button data-act="editor.done">Done</button></div>
      <textarea maxlength="200" rows="3" aria-label="Words on your story" placeholder="Type something"></textarea>
      <p class="edpreview" aria-hidden="true"></p>
      <div class="edstyles">${STYLES.map(([name, style], i) => `<button data-act="editor.style" data-v="${i}" aria-label="${name}">${style('Abc')}</button>`).join('')}</div>
      <input type="range" min="0.5" max="3" step="0.05" aria-label="Size of the words">
      <div class="edcolours">${COLOURS.map(([name, hex], i) => `<button data-act="editor.colour" data-v="${i}" style="background:${hex}" aria-label="${name}"></button>`).join('')}</div>
    </div>`;
  $('.device').appendChild(layer);

  const canvas = $('canvas', layer),
    g = canvas.getContext('2d'),
    bin = $('.edbin', layer),
    panel = $('.edtype', layer),
    tray = $('.edtray.stickers', layer),
    betTray = $('.edtray.betlist', layer),
    words = $('textarea', layer),
    size = $('.edtype input[type=range]', layer),
    nib = $('.edbrush input', layer),
    preview = $('.edpreview', layer),
    file = $('input[type=file]', layer),
    post = $('[data-act="editor.post"]', layer),
    once = $('[data-act="editor.once"]', layer),
    keep = $('[data-act="editor.keep"]', layer),
    profile = $('[data-act="editor.profile"]', layer);

  const blank = () => ({ back: 0, photo: null, strokes: [], texts: [], key: crypto.randomUUID() });
  let drawing = false,
    ink = 0,
    stroke = null; // the line being drawn
  /* What is being made is kept for each place it is going: your story, or one person. */
  const drafts = new Map();
  /** @type {BetPost | null} */
  let betting = null; // set while making a post for your profile
  let to = null, // who a message photo is for; null for your story
    doc = blank(),
    typing = null, // the words being typed
    busy = false;
  const dirty = () => !!(doc.photo || doc.texts.length || doc.strokes.length);

  /* ---- Drawing ---- */
  /* Widths are measured as they will look, in the chosen style. Cuts are made between whole characters. */
  function lines(text, max, style) {
    const width = s => g.measureText(style(s)).width;
    const out = [];
    for (const para of text.split('\n')) {
      let line = '';
      for (const word of para.split(' ')) {
        const next = line ? `${line} ${word}` : word;
        if (width(next) <= max) line = next;
        else {
          if (line) out.push(line);
          line = word;
          let left = [...line];
          while (width(left.join('')) > max && left.length > 1) {
            let n = left.length - 1;
            while (n > 1 && width(left.slice(0, n).join('')) > max) n--;
            out.push(left.slice(0, n).join(''));
            left = left.slice(n);
          }
          line = left.join('');
        }
      }
      out.push(line);
    }
    return out.map(style);
  }
  function drawText(t) {
    g.save();
    g.translate(t.x, t.y);
    g.rotate(t.r);
    g.scale(t.k, t.k);
    g.font = font(t.font, SIZE);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const rows = lines(t.text, W - 140, STYLES[t.style][1]),
      gap = SIZE * 1.25;
    t.w = Math.max(...rows.map(r => g.measureText(r).width)) + 60;
    t.h = rows.length * gap + 30;
    const colour = COLOURS[t.colour][1];
    rows.forEach((row, i) => {
      const y = (i - (rows.length - 1) / 2) * gap;
      if (t.boxed && row) {
        const width = g.measureText(row).width + 48;
        g.fillStyle = colour;
        g.beginPath();
        g.rect(-width / 2, y - gap / 2 - 1, width, gap + 2);
        g.fill();
        g.shadowBlur = 0;
        g.fillStyle = t.colour === 1 ? '#ffffff' : '#111111';
      } else {
        g.shadowColor = t.colour === 1 ? 'rgba(255,255,255,.5)' : 'rgba(0,0,0,.5)';
        g.shadowBlur = 14;
        g.fillStyle = colour;
      }
      g.fillText(row, 0, y);
    });
    g.restore();
  }
  /* A smooth line through the points; a single touch is a dot. */
  function drawStroke(s) {
    const [first, ...rest] = s.points;
    g.strokeStyle = COLOURS[s.colour][1];
    g.lineWidth = s.width;
    g.lineCap = g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(first.x, first.y);
    let was = first;
    for (const p of rest) {
      g.quadraticCurveTo(was.x, was.y, (was.x + p.x) / 2, (was.y + p.y) / 2);
      was = p;
    }
    g.lineTo(was.x + 0.01, was.y);
    g.stroke();
  }
  function drawSticker(t) {
    g.save();
    g.translate(t.x, t.y);
    g.rotate(t.r);
    g.scale(t.k, t.k);
    g.drawImage(t.image, -STICKER / 2, -STICKER / 2, STICKER, STICKER);
    g.restore();
  }
  function addSticker(slug) {
    tray.hidden = true;
    const image = new Image();
    image.onload = () => {
      // each lands a little along from the last, so one never hides another
      const n = doc.texts.filter(t => t.image).length;
      const [dx, dy] = SPOTS[n % SPOTS.length];
      const at = { x: W / 2 + dx, y: H / 2 + dy, k: 1, r: 0, w: STICKER, h: STICKER };
      doc.texts.push({ ...at, image, text: '' });
      draw();
    };
    image.onerror = () => fault("That sticker didn't load. Check your connection.");
    image.src = art(slug);
  }
  /* Bets go over everything else, as they do on the finished post. */
  const bubbles = () => doc.texts.filter(t => t.bet);
  const stack = () => [...doc.texts.filter(t => !t.bet), ...bubbles()];
  function draw(plain = false) {
    const [top, bottom] = BACKGROUNDS[doc.back],
      fill = g.createLinearGradient(0, 0, W * 0.4, H);
    fill.addColorStop(0, top);
    fill.addColorStop(1, bottom);
    g.fillStyle = fill;
    g.fillRect(0, 0, W, H);
    const p = doc.photo;
    if (p)
      g.drawImage(
        p.image,
        p.x - (p.image.width * p.k) / 2,
        p.y - (p.image.height * p.k) / 2,
        p.image.width * p.k,
        p.image.height * p.k,
      );
    for (const s of doc.strokes) drawStroke(s);
    for (const t of stack())
      if (t.bet) {
        if (!plain) Object.assign(t, drawBubble(g, t, t.bet));
      } else if (t.image) drawSticker(t);
      else if (t !== typing) drawText(t);
    $('.edhint', layer).hidden = dirty() || drawing;
    $('.edtop', layer).hidden = $('.edfoot', layer).hidden = drawing;
    $('.edpen', layer).hidden = $('.edbrush', layer).hidden = !drawing;
    for (const b of layer.querySelectorAll('[data-act="editor.ink"]'))
      b.setAttribute('aria-pressed', String(+b.getAttribute('data-v') === ink));
    $('.edswatch', layer).style.background = `linear-gradient(160deg, ${top}, ${bottom})`;
    post.disabled = once.disabled = keep.disabled = busy || !dirty();
    post.textContent = busy ? 'Posting…' : 'Post to your story';
    keep.textContent = busy ? 'Sending…' : 'Keep in chat';
    post.hidden = $('[data-act="editor.other"]', layer).hidden = !!to || !!betting;
    once.hidden = keep.hidden = !to;
    profile.hidden = $('[data-act="editor.bets"]', layer).hidden = !betting;
    profile.disabled = busy || !bubbles().length;
    profile.textContent = busy ? 'Posting…' : 'Post to your profile';
  }

  /* ---- Typing ---- */
  function restyle() {
    const t = typing,
      colour = COLOURS[t.colour][1];
    words.style.font = font(t.font, 30);
    words.style.color = t.boxed ? (t.colour === 1 ? '#fff' : '#111') : colour;
    words.style.background = t.boxed ? colour : 'transparent';
    $('[data-act="editor.font"]', layer).textContent = FONTS[t.font][0];
    $('[data-act="editor.boxed"]', layer).setAttribute('aria-pressed', String(t.boxed));
    for (const b of panel.querySelectorAll('[data-act="editor.colour"]'))
      b.setAttribute('aria-pressed', String(+b.getAttribute('data-v') === t.colour));
    for (const b of panel.querySelectorAll('[data-act="editor.style"]'))
      b.setAttribute('aria-pressed', String(+b.getAttribute('data-v') === t.style));
    show();
  }
  /* The box being typed in keeps plain letters; this shows how they will come out. */
  function show() {
    preview.textContent = typing.style ? STYLES[typing.style][1](words.value) : '';
  }
  function edit(t) {
    typing = t;
    words.value = t.text;
    size.value = String(t.k);
    panel.hidden = false;
    restyle();
    draw();
    words.focus();
  }
  function add(y = H / 2) {
    const t = { text: '', x: W / 2, y, k: 1, r: 0, colour: 0, font: 0, style: 0, boxed: false, w: 0, h: 0 };
    doc.texts.push(t);
    edit(t);
  }
  function done() {
    if (!typing) return;
    typing.text = words.value.trim();
    typing.k = +size.value;
    if (!typing.text) doc.texts.splice(doc.texts.indexOf(typing), 1);
    typing = null;
    panel.hidden = true;
    draw();
  }

  /* ---- Fingers: one moves, two also resize and turn ---- */
  const fingers = new Map();
  let held = null, // what is being moved: words or the photo
    start = null,
    moved = 0,
    since = 0;
  const point = e => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };
  const hit = p =>
    stack().findLast(t => {
      const dx = p.x - t.x,
        dy = p.y - t.y,
        cos = Math.cos(-t.r),
        sin = Math.sin(-t.r);
      return (
        Math.abs(dx * cos - dy * sin) <= (t.w / 2) * t.k + 30 && Math.abs(dx * sin + dy * cos) <= (t.h / 2) * t.k + 30
      );
    });
  const spread = () => {
    const [a, b = a] = [...fingers.values()];
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      far: Math.hypot(b.x - a.x, b.y - a.y),
      turn: Math.atan2(b.y - a.y, b.x - a.x),
    };
  };
  const grip = () => {
    start = held && { ...spread(), item: { x: held.x, y: held.y, k: held.k, r: held.r || 0 } };
  };
  const overBin = e => {
    const r = bin.getBoundingClientRect();
    return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  };
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, point(e));
    if (drawing) {
      if (fingers.size === 1) {
        stroke = { colour: ink, width: +nib.value, points: [point(e)] };
        doc.strokes.push(stroke);
        draw();
      }
      return;
    }
    if (fingers.size === 1) {
      held = hit(point(e)) || doc.photo;
      moved = 0;
      since = performance.now();
    }
    grip();
  });
  canvas.addEventListener('pointermove', e => {
    const was = fingers.get(e.pointerId);
    if (!was) return;
    const now = point(e);
    moved += Math.hypot(now.x - was.x, now.y - was.y);
    fingers.set(e.pointerId, now);
    if (drawing) {
      // the first finger draws; any other is ignored
      if (stroke && e.pointerId === fingers.keys().next().value) {
        stroke.points.push(now);
        draw();
      }
      return;
    }
    if (!start) return;
    const s = spread(),
      it = start.item;
    held.x = it.x + s.x - start.x;
    held.y = it.y + s.y - start.y;
    if (fingers.size > 1 && start.far) {
      held.k = Math.min(Math.max(it.k * (s.far / start.far), it.k * 0.2), it.k * 6);
      if (held !== doc.photo) held.r = it.r + s.turn - start.turn;
    }
    if (held.bet) {
      // what the server keeps a bubble to, so it is never shown anywhere but where it was put
      held.x = Math.min(Math.max(held.x, 0), W);
      held.y = Math.min(Math.max(held.y, 0), H);
      held.k = Math.min(Math.max(held.k, 0.3), 3);
    }
    if (held !== doc.photo && moved > 30) {
      bin.hidden = false;
      bin.classList.toggle('over', overBin(e));
    }
    draw();
  });
  const lift = e => {
    if (!fingers.delete(e.pointerId)) return;
    if (drawing) {
      if (!fingers.size) stroke = null;
      return;
    }
    if (fingers.size) return grip();
    const tap = e.type === 'pointerup' && moved < 25 && performance.now() - since < 500;
    if (!bin.hidden && overBin(e) && held !== doc.photo) doc.texts.splice(doc.texts.indexOf(held), 1);
    bin.hidden = true;
    if (tap) {
      const t = hit(point(e));
      if (t?.bet) t.style = (t.style + 1) % DESIGNS.length;
      else if (t && !t.image) edit(t);
      else if (!t && !doc.photo) add(point(e).y);
    }
    held = start = null;
    draw();
  };
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
  // nothing underneath should take these fingers for a swipe
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'touchstart', 'touchmove'])
    layer.addEventListener(type, e => e.stopPropagation(), { passive: true });

  function placed(image) {
    // a tall photo fills the screen; a wide one is shown whole, to be pinched larger if wanted
    const k = image.width / image.height < 0.75 ? Math.max(W / image.width, H / image.height) : W / image.width;
    return { image, x: W / 2, y: H / 2, k };
  }
  file.addEventListener('change', async () => {
    if (!file.files[0]) return;
    try {
      doc.photo = placed(await openPhoto(takeFile(file)));
      draw();
    } catch (e) {
      fault(e.message);
    }
  });
  words.addEventListener('input', () => {
    if (!typing) return;
    typing.text = words.value;
    show();
  });
  size.addEventListener('input', () => {
    if (typing) typing.k = +size.value;
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || layer.hidden || $('.ask')) return;
    if (typing) done();
    else if (!tray.hidden) tray.hidden = true;
    else if (!betTray.hidden) betTray.hidden = true;
    else if (drawing) pen(false);
    else close();
  });

  function pen(on) {
    drawing = on;
    stroke = null;
    draw();
  }

  function hide() {
    layer.hidden = true;
  }
  async function close() {
    if (typing) return done();
    if (drawing) return pen(false);
    if (!tray.hidden) return void (tray.hidden = true);
    if (!betTray.hidden) return void (betTray.hidden = true);
    const what = betting ? 'Discard this post?' : to ? 'Discard this photo?' : 'Discard this story?';
    if (dirty() && !(await ask({ title: what, action: 'Discard', destructive: true }))) return;
    doc = blank();
    hide();
  }

  const said = () =>
    doc.texts
      .map(t => t.text)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 300);
  /* Posts or sends the picture as it stands. It stays on screen until that has worked. */
  async function finish(go, make = () => photoBlob(canvas)) {
    done();
    if (busy || !dirty()) return;
    busy = true;
    draw();
    try {
      await go(await make());
      doc = blank();
      hide();
    } catch (e) {
      fault(e.message.charAt(0).toUpperCase() + e.message.slice(1));
    }
    busy = false;
    draw();
  }

  /* ---- Bets, on a photo for your profile ---- */
  function putBet(bet, x = W / 2, y = 1380, k = 1) {
    doc.texts.push({ bet, text: '', x, y, k, r: 0, style: 0, w: 0, h: 0 });
  }
  /* One sits low, clear of a face. A few go down the page, and more than four in two columns. */
  function putAll(bets) {
    const two = bets.length > 4,
      rows = Math.ceil(bets.length / (two ? 2 : 1));
    bets.forEach((bet, i) => {
      const row = two ? Math.floor(i / 2) : i;
      if (bets.length === 1) putBet(bet);
      else
        putBet(
          bet,
          two ? W * (i % 2 ? 0.75 : 0.25) : W / 2,
          (H * (row + 0.5)) / rows,
          Math.min(two ? 0.7 : 0.9, 3.4 / rows),
        );
    });
  }
  function listBets() {
    const on = new Set(bubbles().map(t => t.bet.id));
    $('.edbets', layer).innerHTML = betting.bets
      .map(
        b =>
          `<button data-act="editor.bet" data-v="${b.id}" aria-pressed="${on.has(b.id)}"><b>${esc(b.legs.length > 1 ? b.legs.map(legName).join(' / ') : betTitle(b))}</b><small>${esc(b.legs.length > 1 ? betTitle(b) : b.legs[0].match)} at ${betOdds(b)} · ${betResult(b)}</small></button>`,
      )
      .join('');
  }
  /* The photo without its bubbles, and a small copy for the board. */
  async function shoot() {
    draw(true);
    const little = document.createElement('canvas');
    little.width = W / 3;
    little.height = H / 3;
    little.getContext('2d').drawImage(canvas, 0, 0, little.width, little.height);
    const both = Promise.all([photoBlob(canvas), photoBlob(little)]);
    draw();
    const [picture, thumb] = await both;
    return { picture, thumb };
  }

  addActions('editor', {
    close,
    done,
    add: () => add(),
    stickers() {
      tray.hidden = false;
    },
    traydone() {
      tray.hidden = true;
    },
    sticker: ({ v }) => addSticker(v),
    pen: () => pen(true),
    pendone: () => pen(false),
    undo() {
      doc.strokes.pop();
      draw();
    },
    ink({ v }) {
      ink = +v;
      draw();
    },
    style({ v }) {
      typing.style = +v;
      restyle();
    },
    background() {
      doc.back = (doc.back + 1) % BACKGROUNDS.length;
      draw();
    },
    font() {
      typing.font = (typing.font + 1) % FONTS.length;
      restyle();
    },
    boxed() {
      typing.boxed = !typing.boxed;
      restyle();
    },
    colour({ v }) {
      typing.colour = +v;
      restyle();
    },
    other() {
      done();
      hide();
      ctx.other();
    },
    post: () => finish(blob => ctx.post(blob, said(), doc.key)),
    profile: () => {
      const { send } = betting,
        marks = bubbles().map(({ bet, x, y, k, r, style }) => ({ bet: bet.id, look: { x, y, k, r, style } }));
      if (marks.length) finish(made => send({ ...made, marks, words: said(), key: doc.key }), shoot);
    },
    bets() {
      listBets();
      betTray.hidden = false;
    },
    betsdone() {
      betTray.hidden = true;
    },
    bet({ v }) {
      const has = doc.texts.findIndex(t => t.bet?.id === +v),
        n = bubbles().length;
      if (has >= 0) doc.texts.splice(has, 1);
      else {
        const [dx, dy] = SPOTS[n % SPOTS.length];
        putBet(
          betting.bets.find(b => b.id === +v),
          W / 2 + dx * 0.6,
          H / 2 + dy,
          0.8,
        );
      }
      listBets();
      draw();
    },
    once: () => finish(blob => to.send(blob, true, `${doc.key}-once`)),
    keep: () => finish(blob => to.send(blob, false, doc.key)),
  });

  return {
    /** @param {{ id: string, send: Send } | null} [whom] */
    open(whom = null) {
      if (!betting) drafts.set(to?.id ?? '', doc);
      betting = null;
      to = whom;
      layer.setAttribute('aria-label', 'Make a story');
      doc = drafts.get(to?.id ?? '') || blank();
      layer.hidden = false;
      draw();
      document.fonts?.load(font(0, SIZE)).then(
        () => draw(),
        () => {},
      );
    },
    /** A photo with bets on it, for your profile.
        @param {BetPost} what */
    openBets(what) {
      if (!betting) drafts.set(to?.id ?? '', doc);
      to = null;
      betting = what;
      doc = blank();
      doc.photo = placed(what.image);
      putAll(what.chosen);
      layer.setAttribute('aria-label', 'Make a post');
      layer.hidden = false;
      draw();
      document.fonts?.load("600 40px 'Zalando Sans Expanded'").then(
        () => draw(),
        () => {},
      );
    },
  };
}
