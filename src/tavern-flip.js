/* Beta only: the coin on Coin Flip's table. Press it and it gives under your thumb; flick it and it goes the way you
   flicked it, as hard as you did. How it flies and lands is tavern-toss.js. The bet is the same one the Flip button
   makes (games.js, server-games.js), and the server says which side comes up. */
import { $, reduceMotion } from './helpers.js';
import { Bank, Coin, sleep } from './games.js';
import { HZ, THICK, aim, copy, lying, step, thrown, turn } from './tavern-toss.js';

const SIZE = 88, // its radius on the page
  LIFT = 0.5, // how far up the screen it goes as it rises
  EYE = 17, // how far above the table you are, in coins' radii
  FLICK = 350; // pixels a second: slower than this is not a throw

/* Draws the coin while the window is open, and is what Coin throws. Returns what stops it. */
export function layCoin() {
  let coin = lying(Coin.result?.landed || (Coin.rot % 360 ? 'tails' : 'heads')),
    shown = { x: 0, y: 0, turn: 0 }, // what the screen puts right on the way down
    course = null, // from the server's answer until it is still
    waiting = false, // in the air with no answer yet
    flick = null,
    landed = null,
    held = null,
    gone = false,
    raf = 0,
    last = 0,
    owed = 0,
    room = 200; // how far up the screen it may go and still be seen
  const thumb = { x: 0, y: 0, press: 0 };

  const draw = () => {
    const box = $('[data-game="tavern-coinFlip"] .tc-toss');
    if (!box) return;
    const up = Math.max(0, coin.p[2] - THICK),
      near = EYE / (EYE - Math.min(up, EYE - 6)),
      x = (coin.p[0] + shown.x) * SIZE,
      y = (coin.p[1] + shown.y) * SIZE,
      c = Math.cos(shown.turn),
      s = Math.sin(shown.turn),
      [a, b, d, e, f, g, ...n] = coin.r;
    // the picture turned about the coin's own middle, then leant towards the thumb
    let r = [a * c + e * s, b * c + f * s, d * c + g * s, e * c - a * s, f * c - b * s, g * c - d * s, ...n];
    const pull = Math.hypot(thumb.x, thumb.y),
      sunk = 1 - thumb.press * 0.05;
    if (pull > 0.1) r = turn(r, [-thumb.y / pull, thumb.x / pull, 0], Math.min(0.5, pull / 70));
    const m = r.map(v => v.toFixed(5));
    $('.tc-coin', box).style.transform =
      `translate(${(x + thumb.x * 0.35).toFixed(2)}px,${(y + thumb.y * 0.35 - room * Math.tanh((up * SIZE * LIFT) / room)).toFixed(2)}px) scale(${(near * sunk).toFixed(4)}) matrix3d(${m[0]},${m[1]},${m[2]},0,${m[3]},${m[4]},${m[5]},0,${m[6]},${m[7]},${m[8]},0,0,0,0,1)`;
    const shade = $('.tc-shade', box);
    shade.style.transform = `translate(${(x + 7 + up * 9).toFixed(2)}px,${(y + 9 + up * 7).toFixed(2)}px) scale(${(1 + up * 0.03).toFixed(4)})`;
    shade.style.opacity = (0.75 / (1 + up * 0.35)).toFixed(3);
  };
  const knock = hard => {
    const el = $('[data-game="tavern-coinFlip"] .tc-knock');
    if (!el?.animate) return;
    const at = `translate(${(coin.p[0] + shown.x) * SIZE}px,${(coin.p[1] + shown.y) * SIZE}px)`;
    el.animate(
      [
        { transform: `${at} scale(.8)`, opacity: Math.min(1, hard / 12) },
        { transform: `${at} scale(1.15)`, opacity: 0 },
      ],
      { duration: 320, easing: 'ease-out' },
    );
  };

  const settled = () => {
    course = null;
    landed?.();
    landed = null;
  };
  const tick = now => {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    for (owed += dt * HZ; owed >= 1; owed--) {
      if (coin.done) {
        owed = 0;
        break;
      }
      step(coin, waiting);
      if (coin.hit > 3) knock(coin.hit);
      if (!course) continue;
      course.t += 1 / HZ;
      // carried in the air, turned for as long as it moves
      const ease = k => (k >= 1 ? 1 : k * k * (3 - 2 * k)),
        air = ease(course.t / course.air),
        all = ease(course.t / course.time);
      shown.x = course.from.x + course.stray[0] * air;
      shown.y = course.from.y + course.stray[1] * air;
      shown.turn = course.from.turn + course.crooked * all;
    }
    const k = 1 - Math.exp(-dt * (held ? 30 : 14));
    thumb.x += ((held ? held.x : 0) - thumb.x) * k;
    thumb.y += ((held ? held.y : 0) - thumb.y) * k;
    thumb.press += ((held ? 1 : 0) - thumb.press) * k;
    draw();
    if (coin.done && course) settled();
    if (!coin.done || held || Math.hypot(thumb.x, thumb.y) > 0.1 || thumb.press > 0.01) run();
  };
  function run() {
    if (raf || gone) return;
    if (coin.done && !held) owed = 0;
    raf = requestAnimationFrame(tick);
  }
  const wake = () => {
    if (!raf) last = performance.now();
    run();
  };

  const toss = () => {
    const { power, dx, dy } = flick || { power: 0.3 + Math.random() * 0.4, dx: Math.random() * 0.5 - 0.25, dy: -1 };
    flick = null;
    if (reduceMotion) return;
    // from where it is seen to lie
    coin.p[0] += shown.x;
    coin.p[1] += shown.y;
    const box = $('[data-game="tavern-coinFlip"] .tc-toss')?.getBoundingClientRect();
    if (box)
      room =
        ((box.top + box.height / 2 - $('.gw.tavern .tv').getBoundingClientRect().top) / box.width) * 2 * SIZE -
        SIZE / 2;
    shown = { x: 0, y: 0, turn: shown.turn };
    course = null;
    coin = thrown(coin, power, dx, dy);
    waiting = true;
    wake();
  };
  Coin.table = {
    toss,
    /* No bet was made after all: it just comes down. */
    drop() {
      waiting = false;
      wake();
    },
    land(face) {
      waiting = false;
      if (reduceMotion) {
        coin = lying(face);
        draw();
        return sleep(300);
      }
      const { c, crooked, stray, air, time } = aim(coin, face),
        // the picture may already be turned from last time
        whole = crooked - shown.turn;
      coin = copy(c);
      course = {
        t: 0,
        from: { ...shown },
        crooked: Math.atan2(Math.sin(whole), Math.cos(whole)),
        stray,
        air,
        time: Math.max(0.1, time),
      };
      wake();
      // an app in the background draws nothing, so never wait on the picture for long
      return Promise.race([new Promise(done => (landed = done)), sleep(4500)]);
    },
  };

  /* ---- The thumb ---- */
  const down = e => {
    const box = e.target.closest?.('[data-game="tavern-coinFlip"] .tc-toss');
    if (!box || e.button !== 0 || held || Coin.busy || !coin.done) return;
    held = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0, path: [[e.timeStamp, e.clientX, e.clientY]] };
    wake();
  };
  const move = e => {
    if (e.pointerId !== held?.id) return;
    const dx = e.clientX - held.x0,
      dy = e.clientY - held.y0,
      far = Math.hypot(dx, dy) || 1,
      give = (60 * Math.tanh(far / 90)) / far; // stiffens the further it is pulled
    held.x = dx * give;
    held.y = dy * give;
    held.path.push([e.timeStamp, e.clientX, e.clientY]);
    while (held.path.length > 2 && e.timeStamp - held.path[0][0] > 90) held.path.shift();
  };
  const up = e => {
    if (e.pointerId !== held?.id) return;
    const [t, x, y] = held.path[0],
      time = Math.max(8, e.timeStamp - t) / 1000,
      vx = (e.clientX - x) / time,
      vy = (e.clientY - y) / time,
      speed = Math.hypot(vx, vy);
    held = null;
    wake();
    // up the table, and meant
    if (e.type === 'pointercancel' || speed < FLICK || vy > -speed * 0.5 || y - e.clientY < 12) return;
    if (Bank.can()) flick = { power: Math.min(1, (speed - FLICK) / 1900), dx: vx / speed, dy: vy / speed };
    Coin.flip();
  };
  document.addEventListener('pointerdown', down);
  document.addEventListener('pointermove', move);
  document.addEventListener('pointerup', up);
  document.addEventListener('pointercancel', up);

  draw();
  // opened while the ordinary screen's coin was still in the air
  if (Coin.busy) {
    toss();
    if (Coin.phase === 'flipping') Coin.table.land(Coin.rot % 360 ? 'tails' : 'heads');
  }

  return () => {
    gone = true;
    cancelAnimationFrame(raf);
    Coin.table = null;
    landed?.();
    document.removeEventListener('pointerdown', down);
    document.removeEventListener('pointermove', move);
    document.removeEventListener('pointerup', up);
    document.removeEventListener('pointercancel', up);
  };
}
