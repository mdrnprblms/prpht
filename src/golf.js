/* Beta only, on trial: mini golf on your own, three holes a round and nothing staked. Everyone gets the same course each
   day, and there is always a fresh one. The holes and the ball are golf-course.js; this is the aiming, the picture and
   the scorecard. */
import { addActions } from './hooks.js';
import { $, reduceMotion } from './helpers.js';
import { finale } from './finale.js';
import { GameWindow } from './window.js';
import { BALL, CELL, CUP, HZ, KERB, MOST, gateAt, makeHole, putt, step } from './golf-course.js';
import { atTable, dress, undress, woodLight } from './tavern.js';
import { accentHex } from './accent.js';

const HOLES = 3,
  PULL = 60, // how far to drag for a full putt, in course units
  KEY = 'prpht-golf';
const NAMES = { '-3': 'Albatross', '-2': 'Eagle', '-1': 'Birdie', 0: 'Par', 1: 'Bogey', 2: 'Double bogey' };
const today = () => new Date().toLocaleDateString('en-CA'); // 2026-12-31, by this phone's clock
const over = n => (n > 0 ? `${n} over par` : n < 0 ? `${-n} under par` : 'Level par');

export function useGolf() {
  let win = null,
    canvas,
    g,
    seed = '',
    holes = [],
    scores = [],
    n = 0; // which hole
  let phase = 'aim', // 'aim', 'roll', 'sunk' or 'card'
    ball = null,
    from = null, // where this putt was taken
    putts = 0,
    tick = 0,
    owed = 0, // seconds of movement still to play out
    then = 0,
    raf = 0;
  let pull = null, // { x, y, id }: where the finger went down, and the push so far
    keys = { turn: 0, power: 0.5, on: false }, // aiming from a keyboard
    trail = [],
    ripple = null,
    sunkAt = 0;
  let view = { k: 1, x: 0, y: 0, w: 0, h: 0, dpr: 1 },
    ground = null; // the hole without anything that moves, drawn once

  const hole = () => holes[n];
  const say = text => {
    $('.golf-say', win.el).textContent = text;
  };

  /* ---- A round ---- */
  function round(name) {
    seed = name;
    holes = Array.from({ length: HOLES }, (_, i) => makeHole(seed, i));
    scores = [];
    begin(0);
  }
  function begin(which) {
    n = which;
    putts = 0;
    phase = 'aim';
    ball = { ...hole().tee, vx: 0, vy: 0 };
    trail = [];
    ripple = pull = null;
    keys = { turn: 0, power: 0.5, on: false };
    measure();
    head();
    foot();
    say(n ? '' : 'Drag back anywhere, aim, then let go.');
  }
  function head() {
    $('.golf-head', win.el).innerHTML =
      `<span>Hole <b>${n + 1}</b> of ${HOLES}</span><span>Par <b>${hole().par}</b></span><span>Putts <b>${putts}</b></span>`;
  }
  function foot() {
    const row = $('.golf-foot', win.el);
    row.innerHTML =
      phase === 'sunk'
        ? `<button class="gbtn primary" data-golf="next">${n + 1 < HOLES ? 'Next hole' : 'See the scorecard'}</button>`
        : '';
  }
  function hit(x, y) {
    from = { x: ball.x, y: ball.y };
    ball = putt(ball, x, y);
    putts++;
    phase = 'roll';
    owed = 0;
    trail = [];
    say('');
    head();
  }
  function finish(holed) {
    phase = 'sunk';
    sunkAt = performance.now();
    scores[n] = putts;
    const diff = putts - hole().par,
      word = !holed ? 'Picked up' : putts === 1 ? 'Hole in one' : NAMES[diff] || `${diff} over`;
    say(holed ? `${word}. In the cup in ${putts}.` : `${MOST} putts is the most for one hole.`);
    foot();
    $('.golf-foot button', win.el).focus({ preventScroll: true });
    if (holed && diff <= 0) finale({ result: diff < 0 ? 'won' : 'tie', word, coins: false });
  }
  function rest(how) {
    if (how === 'cup') return finish(true);
    if (how === 'water') {
      ripple = { x: ball.x, y: ball.y, at: performance.now() };
      ball = { ...from, vx: 0, vy: 0 };
      putts++;
      trail = [];
      say('In the water. That costs one more putt.');
      head();
    }
    if (putts >= MOST) {
      putts = MOST;
      return finish(false);
    }
    phase = 'aim';
  }

  /* ---- The scorecard ---- */
  function card() {
    phase = 'card';
    const par = holes.reduce((t, h) => t + h.par, 0),
      total = scores.reduce((t, s) => t + s, 0),
      daily = seed === today();
    let best = null;
    if (daily) {
      try {
        const kept = JSON.parse(localStorage.getItem(KEY) || 'null');
        best = kept?.day === seed ? Math.min(kept.best, total) : total;
        localStorage.setItem(KEY, JSON.stringify({ day: seed, best }));
      } catch {} // private browsing: nothing kept
    }
    const cells = list => list.map(v => `<td>${v}</td>`).join('');
    $('.golf-card', win.el).innerHTML = `<h2>${over(total - par)}</h2>
      <table><tr><th scope="row">Hole</th>${cells(holes.map((_, i) => i + 1))}<td>Total</td></tr>
      <tr><th scope="row">Par</th>${cells(holes.map(h => h.par))}<td>${par}</td></tr>
      <tr class="yours"><th scope="row">You</th>${cells(scores)}<td>${total}</td></tr></table>
      <p>${daily ? `Today’s course${best === null ? '' : `. Your best today: ${best}`}` : 'A course of your own'}</p>
      <button class="gbtn primary" data-golf="new">New course</button>
      <button class="gbtn secondary" data-golf="again">Play this one again</button>
      ${daily ? '' : '<button class="gbtn secondary" data-golf="today">Today’s course</button>'}`;
    win.el.classList.add('done');
    say('');
    foot();
  }
  function press(what) {
    if (what === 'next') return n + 1 < HOLES ? begin(n + 1) : card();
    win.el.classList.remove('done');
    round(what === 'today' ? today() : what === 'again' ? seed : 'c' + crypto.randomUUID());
  }

  /* ---- Aiming ---- */
  const point = e => {
    const r = canvas.getBoundingClientRect(),
      zoom = r.width / canvas.offsetWidth || 1; // the app is scaled to fit on a computer
    return { x: (e.clientX - r.left) / zoom / view.k, y: (e.clientY - r.top) / zoom / view.k };
  };
  /* The push for a drag, in thousandths, so a putt can be sent and played again exactly. */
  function push(x, y) {
    const d = Math.sqrt(x * x + y * y),
      s = d > PULL ? 1 / d : 1 / PULL;
    return { x: Math.trunc(x * s * 1000) / 1000, y: Math.trunc(y * s * 1000) / 1000 };
  }
  const aiming = () => {
    if (phase !== 'aim') return null;
    if (pull) return push(pull.x - pull.to.x, pull.y - pull.to.y);
    if (keys.on) return push(Math.cos(keys.turn) * keys.power * PULL, Math.sin(keys.turn) * keys.power * PULL);
    return null;
  };
  const enough = p => p && p.x * p.x + p.y * p.y > 0.0025;

  function down(e) {
    if (phase !== 'aim' || pull) return;
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    const p = point(e);
    keys.on = false;
    pull = { ...p, to: p, id: e.pointerId };
  }
  function move(e) {
    if (pull?.id === e.pointerId) pull.to = point(e);
  }
  function up(e) {
    if (pull?.id !== e.pointerId) return;
    const p = e.type === 'pointerup' && aiming();
    pull = null;
    if (enough(p)) hit(p.x, p.y);
  }
  function key(e) {
    if (phase !== 'aim') return;
    const turn = { ArrowLeft: -1, ArrowRight: 1 }[e.key],
      power = { ArrowUp: 1, ArrowDown: -1 }[e.key];
    if (!turn && !power && e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    e.stopPropagation();
    if (!keys.on) {
      const first = hole().cells;
      keys = { on: true, power: 0.5, turn: Math.atan2(first[1][1] - first[0][1], first[1][0] - first[0][0]) };
    } else if (turn) keys.turn += turn * (e.shiftKey ? 0.02 : 0.08);
    else if (power) keys.power = Math.min(1, Math.max(0.1, keys.power + power * 0.05));
    else {
      const p = aiming();
      keys.on = false;
      return hit(p.x, p.y);
    }
    say(`Power ${Math.round(keys.power * 100)}%. Arrows to aim, space to putt.`);
  }

  /* ---- The picture ---- */
  /* Fits the cells this hole uses into the space there is. */
  function measure() {
    const w = canvas.offsetWidth,
      h = canvas.offsetHeight,
      dpr = Math.min(3, devicePixelRatio || 1),
      xs = hole().cells.map(c => c[0] * CELL),
      ys = hole().cells.map(c => c[1] * CELL),
      left = Math.min(...xs) - 5,
      top = Math.min(...ys) - 5,
      wide = Math.max(...xs) + CELL + 5 - left,
      tall = Math.max(...ys) + CELL + 5 - top,
      k = Math.min(w / wide, h / tall, 4.2);
    view = { k, x: (w / k - wide) / 2 - left, y: (h / k - tall) / 2 - top, w, h, dpr };
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ground = document.createElement('canvas');
    ground.width = canvas.width;
    ground.height = canvas.height;
    drawGround(ground.getContext('2d'));
  }
  const place = c => c.setTransform(view.k * view.dpr, 0, 0, view.k * view.dpr, view.x * view.k * view.dpr, view.y * view.k * view.dpr); // prettier-ignore
  const disc = (c, x, y, r, fill) => {
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fillStyle = fill;
    c.fill();
  };
  /** All in one stroke, so see-through ones do not darken where they meet.
      @param {CanvasRenderingContext2D} c @param {number[][]} list @param {number} width @param {string} colour */
  const lines = (c, list, width, colour, drop = 0) => {
    c.beginPath();
    for (const [x1, y1, x2, y2] of list) {
      c.moveTo(x1, y1 + drop);
      c.lineTo(x2, y2 + drop);
    }
    c.lineWidth = width;
    c.strokeStyle = colour;
    c.stroke();
  };
  /* The course in full colour, or cut like the table views: one flat turf, ink and bone, lime, red for what is in the way. */
  const PLAIN = {
    turf: ['#6b8c22', '#64841f'],
    sand: '#e2cc92',
    sandEdge: '#c9b071',
    grit: '#b99f61',
    water: '#2b7fb0',
    waterEdge: '#d9cfae',
    wave: 'rgba(255,255,255,.3)',
    hill: '#7f9f2b',
    slope: 'rgba(255,255,255,.3)',
    mark: 'rgba(255,255,255,.16)',
    rim: 'rgba(255,255,255,.35)',
    hole: '#14180c',
    shadow: 'rgba(0,0,0,.28)',
    kerb: '#cbbf9d',
    kerbTop: '#f4ecd6',
    post: '#fdb927',
    postTop: '#fff3cf',
    gate: '#d5303a',
  };
  const cutWith = (bone, turf, sand) => ({
    ...PLAIN,
    turf: [turf, turf],
    sand,
    sandEdge: bone,
    grit: bone,
    water: '#040403',
    waterEdge: bone,
    wave: '#a6be47',
    hill: turf,
    slope: bone,
    mark: '#a6be47',
    rim: bone,
    hole: '#040403',
    shadow: 'rgba(0,0,0,0)',
    kerb: bone,
    kerbTop: bone,
    post: '#a6be47',
    postTop: '#040403',
    gate: '#c0392b',
  });
  const DARK = cutWith('#f6eff1', '#1d2410', '#4a4536'),
    LIGHT = cutWith('#12180a', '#dfe6c2', '#f6ecd0');
  const ink = () => {
    if (!atTable()) return PLAIN;
    const lime = accentHex();
    return { ...(woodLight() ? LIGHT : DARK), wave: lime, mark: lime, post: lime };
  };

  function drawGround(c) {
    const h = hole(),
      P = ink();
    place(c);
    c.lineCap = 'round';
    // the whole thing stands a little off the page
    lines(c, h.walls, 7, P.shadow, 3);
    for (const [cx, cy] of h.cells)
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) {
          c.fillStyle = P.turf[(cx * 4 + i + cy * 4 + j) % 2 ? 0 : 1];
          c.fillRect(cx * CELL + i * 10, cy * CELL + j * 10, 10.2, 10.2);
        }
    for (const z of h.zones) {
      c.fillStyle = P[z.kind];
      c.beginPath();
      if (z.kind === 'hill') c.rect(z.x, z.y, z.w, z.h);
      else c.roundRect(z.x, z.y, z.w, z.h, 5);
      c.fill();
      if (z.kind === 'hill') continue;
      c.lineWidth = 1;
      c.strokeStyle = z.kind === 'sand' ? P.sandEdge : P.waterEdge;
      c.stroke();
      if (z.kind === 'sand')
        for (let i = 0; i < 40; i++)
          disc(
            c,
            z.x + 2 + ((i * 37) % 101) * (z.w - 4) * 0.01,
            z.y + 2 + ((i * 61) % 97) * (z.h - 4) * 0.0104,
            0.35,
            P.grit,
          );
    }
    disc(c, h.tee.x, h.tee.y, 3.4, P.mark);
    disc(c, h.cup.x, h.cup.y, CUP + 0.7, P.rim);
    disc(c, h.cup.x, h.cup.y, CUP, P.hole);
    lines(c, h.walls, KERB * 2 + 1.4, 'rgba(0,0,0,.3)', 1.4);
    lines(c, h.walls, KERB * 2 + 0.6, P.kerb);
    lines(c, h.walls, KERB * 2 - 0.4, P.kerbTop, -0.3);
    for (const [x, y, r] of h.posts) {
      disc(c, x + 0.6, y + 1.6, r, 'rgba(0,0,0,.35)');
      disc(c, x, y, r, P.post);
      disc(c, x, y, r * 0.62, P.postTop);
    }
  }

  function draw(now) {
    const h = hole(),
      P = ink(),
      c = g;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.drawImage(ground, 0, 0);
    place(c);
    c.lineCap = c.lineJoin = 'round';

    for (const z of h.zones) {
      c.save();
      c.beginPath();
      c.rect(z.x, z.y, z.w, z.h);
      c.clip();
      const drift = reduceMotion ? 0 : (now / 1000) % 1;
      if (z.kind === 'hill') {
        // arrows running downhill
        c.strokeStyle = P.slope;
        c.lineWidth = 1.4;
        for (let u = -30; u <= 30; u += 10)
          for (const v of [-10, 10]) {
            const m = u + drift * 10,
              X = (a, b) => z.x + z.w / 2 + a * z.ax - b * z.ay,
              Y = (a, b) => z.y + z.h / 2 + a * z.ay + b * z.ax;
            c.beginPath();
            c.moveTo(X(m - 2.5, v - 3.5), Y(m - 2.5, v - 3.5));
            c.lineTo(X(m, v), Y(m, v));
            c.lineTo(X(m - 2.5, v + 3.5), Y(m - 2.5, v + 3.5));
            c.stroke();
          }
      } else if (z.kind === 'water') {
        c.strokeStyle = P.wave;
        c.lineWidth = 0.7;
        for (let y = z.y + 3; y < z.y + z.h; y += 5)
          for (let x = z.x - 8 + drift * 8; x < z.x + z.w; x += 8) {
            c.beginPath();
            c.arc(x, y, 2, 3.5, 5.9);
            c.stroke();
          }
      }
      c.restore();
    }
    for (const gate of h.gates) {
      const at = gateAt(gate, tick);
      lines(c, [at], KERB * 2 + 1.4, 'rgba(0,0,0,.35)', 1.4);
      lines(c, [at], KERB * 2 + 0.6, P.gate);
    }

    if (ripple) {
      const t = (now - ripple.at) / 700;
      if (t > 1) ripple = null;
      else {
        c.globalAlpha = 1 - t;
        c.strokeStyle = '#fff';
        c.lineWidth = 0.8;
        for (const r of [3, 6]) {
          c.beginPath();
          c.arc(ripple.x, ripple.y, r * (0.4 + t), 0, 7);
          c.stroke();
        }
        c.globalAlpha = 1;
      }
    }
    const p = aiming();
    if (enough(p)) {
      const force = Math.min(1, Math.sqrt(p.x * p.x + p.y * p.y)),
        colour = force > 0.85 ? '#ff7a80' : force > 0.5 ? '#fdb927' : '#fff';
      for (let i = 1; i <= 9; i++) {
        const d = 3 + i * 5.2 * force;
        c.globalAlpha = 1 - i / 13;
        disc(c, ball.x + (p.x / force) * d, ball.y + (p.y / force) * d, 1.05 - i * 0.05, colour);
      }
      c.globalAlpha = 1;
      c.beginPath();
      c.arc(ball.x, ball.y, 4.6, -Math.PI / 2, -Math.PI / 2 + force * Math.PI * 2);
      c.strokeStyle = colour;
      c.lineWidth = 1.1;
      c.stroke();
    } else if (phase === 'aim' && !reduceMotion) {
      // breathing, so it is plain which thing is yours
      c.beginPath();
      c.arc(ball.x, ball.y, 3.6 + Math.sin(now / 350) * 0.6, 0, 7);
      c.strokeStyle = 'rgba(255,255,255,.55)';
      c.lineWidth = 0.6;
      c.stroke();
    }
    trail.forEach(([x, y], i) => disc(c, x, y, (BALL * i) / trail.length, 'rgba(255,255,255,.12)'));
    const sinking = phase === 'sunk' && scores[n] < MOST ? Math.min(1, (now - sunkAt) / 260) : 0,
      gone = sinking === 1,
      bx = ball.x + (h.cup.x - ball.x) * sinking,
      by = ball.y + (h.cup.y - ball.y) * sinking;
    if (!gone) {
      if (!sinking) disc(c, bx + 0.5, by + 1.1, BALL, 'rgba(0,0,0,.35)');
      if (atTable()) disc(c, bx, by, BALL * (1 - sinking * 0.5) + 0.6, '#040403');
      disc(c, bx, by, BALL * (1 - sinking * 0.5), '#fff');
      disc(c, bx - 0.5, by - 0.6, 0.6, 'rgba(255,255,255,.9)');
    }
    // the flag comes out as the ball gets close
    const near = Math.hypot(ball.x - h.cup.x, ball.y - h.cup.y);
    c.globalAlpha = Math.min(1, Math.max(0.15, (near - 6) / 16));
    lines(c, [[h.cup.x, h.cup.y, h.cup.x, h.cup.y - 19]], 0.9, P.kerbTop);
    const flap = reduceMotion ? 0 : Math.sin(now / 260) * 0.8;
    c.beginPath();
    c.moveTo(h.cup.x + 0.3, h.cup.y - 19);
    c.lineTo(h.cup.x + 10, h.cup.y - 16 + flap);
    c.lineTo(h.cup.x + 0.3, h.cup.y - 12.5);
    c.fillStyle = P.gate;
    c.fill();
    c.globalAlpha = 1;
  }

  function frame(now) {
    if (!win) return;
    raf = requestAnimationFrame(frame);
    // after a pause, such as another app, carry on from where it was
    owed += Math.min(0.1, Math.max(0, (now - then) / 1000));
    then = now;
    if (phase === 'card') return;
    while (owed >= 1 / HZ) {
      owed -= 1 / HZ;
      tick++;
      if (phase !== 'roll') continue;
      const how = step(hole(), ball, tick);
      if (how !== 'roll' && how !== 'hit') rest(how);
    }
    if (phase === 'roll' && !reduceMotion) trail = [...trail, [ball.x, ball.y]].slice(-14);
    else if (trail.length) trail.shift();
    draw(now);
  }

  function open() {
    if (win) return;
    win = GameWindow.open({
      cls: 'golf',
      title: 'Mini golf',
      body: `<div class="golf-head"></div><canvas tabindex="0" role="application" aria-label="The hole. Arrow keys aim and set the power, space putts."></canvas>
        <div class="golf-card"></div><p class="golf-say" role="status"></p><div class="golf-foot"></div>`,
      closed: () => {
        cancelAnimationFrame(raf);
        sizes.disconnect();
        undress(win.el);
        win = null;
      },
    });
    canvas = /** @type {HTMLCanvasElement} */ ($('canvas', win.el));
    g = canvas.getContext('2d');
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('keydown', key);
    win.el.addEventListener('click', e => {
      const what = e.target.closest('[data-golf]')?.dataset.golf;
      if (what) press(what);
    });
    round(today());
    dress(win.el, {
      changed: () => {
        if (canvas.offsetWidth) measure();
      },
    });
    const sizes = new ResizeObserver(() => {
      if (win && canvas.offsetWidth) measure();
    });
    sizes.observe(canvas);
    then = performance.now();
    raf = requestAnimationFrame(frame);
  }

  const menu = document.querySelector('.mm');
  menu
    .querySelector('.du-tiles')
    .insertAdjacentHTML(
      'beforebegin',
      `<button class="mm-golf" data-act="golf.open"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 18V3l8 3.5-8 3.5"/><ellipse cx="10" cy="18.5" rx="6.5" ry="2.5"/></svg><b>Mini golf</b><small>Trial · three new holes every day</small></button>`,
    );
  addActions('golf', { open });
}
