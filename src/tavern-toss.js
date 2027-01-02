/* How a coin moves: thrown, spinning, hitting the table, bouncing and rattling flat. No screen, and the same on every
   device. It is a real solid disc, so it lands however it lands; `aim` is how it comes to agree with the server, by
   trying slightly different spins while it is still in the air and keeping one that ends the right way up.
   One unit is the coin's radius. x is right, y is down the table towards you, z is up off it. */

export const HZ = 240,
  THICK = 0.07, // half of it
  G = 30;
const DT = 1 / HZ,
  MASS = 1,
  FLAT = 1 / (0.25 + (THICK * THICK) / 3), // how easily it flips, and how easily it turns like a wheel
  WHEEL = 1 / 0.5,
  GRIP = 0.12,
  BOUNCE = 0.38,
  RIM = Array.from({ length: 16 }, (_, i) => [Math.cos((i * Math.PI) / 8), Math.sin((i * Math.PI) / 8)]);

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Lying still. `r` is the way it is turned, as three columns; the third points out of heads.
    @returns {Toss} */
export const lying = (face = 'heads') => ({
  p: [0, 0, THICK],
  v: [0, 0, 0],
  r: face === 'heads' ? [1, 0, 0, 0, 1, 0, 0, 0, 1] : [1, 0, 0, 0, -1, 0, 0, 0, -1],
  l: [0, 0, 0], // angular momentum
  up: false, // on its way up, before anything can touch it
  hit: 0, // how hard it just struck the table
  calm: 0,
  done: true,
});
export const copy = c => ({ ...c, p: [...c.p], v: [...c.v], r: [...c.r], l: [...c.l] });
export const faceUp = c => (c.r[8] >= 0 ? 'heads' : 'tails');

const normal = c => [c.r[6], c.r[7], c.r[8]];
/* What an angular push does to the spin, which depends on which way the coin is facing. */
function eased(n, u) {
  const k = dot(n, u) * (WHEEL - FLAT);
  return [u[0] * FLAT + n[0] * k, u[1] * FLAT + n[1] * k, u[2] * FLAT + n[2] * k];
}
export const spin = c => eased(normal(c), c.l);

/** Turns it by an angle about an axis of length 1. */
export function turn(r, axis, angle) {
  const s = Math.sin(angle),
    k = 1 - Math.cos(angle),
    out = [];
  for (let i = 0; i < 9; i += 3) {
    const a = [r[i], r[i + 1], r[i + 2]],
      b = cross(axis, a),
      d = cross(axis, b);
    out.push(a[0] + b[0] * s + d[0] * k, a[1] + b[1] * s + d[1] * k, a[2] + b[2] * s + d[2] * k);
  }
  return out;
}
/* Rounding would slowly bend it out of shape. */
function square(r) {
  const z = [r[6], r[7], r[8]],
    zl = Math.hypot(...z);
  z.forEach((v, i) => (z[i] = v / zl));
  const k = dot([r[0], r[1], r[2]], z),
    x = [r[0] - z[0] * k, r[1] - z[1] * k, r[2] - z[2] * k],
    xl = Math.hypot(...x);
  x.forEach((v, i) => (x[i] = v / xl));
  return [...x, ...cross(z, x), ...z];
}

/** Thrown up. `power` is 0 to 1, `dx, dy` the way the thumb was going (length 1).
    @param {Toss} from @returns {Toss} */
export function thrown(from, power, dx = 0, dy = -1) {
  const c = copy(from),
    air = 0.92 + 0.48 * power, // seconds until it is back down
    rate = (2.6 + 2.2 * power) * 2 * Math.PI;
  // it comes down near the middle, leaning the way it was flicked
  c.v = [(dx * 0.3 - c.p[0]) / air, -c.p[1] / air, (G * air) / 2];
  c.l = [(-dy * rate) / FLAT, (dx * rate) / FLAT, 0];
  c.up = true;
  c.done = false;
  c.calm = 0;
  return c;
}

/** One tick. `wait` holds it at the top of its flight. @param {Toss} c */
export function step(c, wait = false) {
  c.hit = 0;
  if (c.done) return;
  c.v[2] -= G * DT;
  if (c.v[2] <= 0) c.up = false;
  if (wait && !c.up) c.v = [0, 0, 0];
  for (let i = 0; i < 3; i++) c.p[i] += c.v[i] * DT;
  const w = spin(c),
    rate = Math.hypot(...w);
  if (rate > 1e-9)
    c.r = square(
      turn(
        c.r,
        w.map(x => x / rate),
        rate * DT,
      ),
    );
  if (!c.up && !wait && c.p[2] < 1.1) touch(c);
}

function touch(c) {
  const n = normal(c),
    low = [];
  let deep = 0;
  for (const side of [-THICK, THICK])
    for (const [a, b] of RIM) {
      const q = [0, 1, 2].map(i => c.r[i] * a + c.r[3 + i] * b + n[i] * side),
        z = c.p[2] + q[2];
      if (z < 0.002) low.push(q);
      deep = Math.min(deep, z);
    }
  if (!low.length) return void (c.calm = 0);
  for (let pass = 0; pass < 6; pass++)
    for (const q of low) {
      const s = cross(eased(n, c.l), q),
        u = [c.v[0] + s[0], c.v[1] + s[1], c.v[2] + s[2]];
      if (u[2] >= 0) continue;
      const give = d => 1 / MASS + dot(d, cross(eased(n, cross(q, d)), q)),
        hard = -u[2],
        push = (hard * (1 + (pass === 0 && hard > 1 ? BOUNCE : 0))) / give([0, 0, 1]),
        slide = Math.hypot(u[0], u[1]),
        j = [0, 0, push];
      if (pass === 0) c.hit = Math.max(c.hit, hard);
      if (slide > 1e-6) {
        const d = [-u[0] / slide, -u[1] / slide, 0],
          f = Math.min(GRIP * push, slide / give(d));
        j[0] = d[0] * f;
        j[1] = d[1] * f;
      }
      const t = cross(q, j);
      for (let i = 0; i < 3; i++) {
        c.v[i] += j[i] / MASS;
        c.l[i] += t[i];
      }
    }
  c.p[2] -= deep * 0.4;
  // the table takes some of it every time they touch
  for (let i = 0; i < 3; i++) {
    c.l[i] *= 1 - 7 * DT;
    c.v[i] *= 1 - 3 * DT;
  }
  const quiet = Math.hypot(...c.v) < 0.35 && Math.hypot(...eased(n, c.l)) < 0.9 && Math.abs(n[2]) > 0.99;
  c.calm = quiet ? c.calm + 1 : 0;
  if (c.calm < 12) return;
  // as good as flat: lay it flat
  const to = Math.sign(n[2]);
  c.r = square([c.r[0], c.r[1], 0, 0, 0, 0, 0, 0, to]);
  c.p[2] = THICK;
  c.v = [0, 0, 0];
  c.l = [0, 0, 0];
  c.done = true;
}

/** Plays it out to the end, or for as long as is worth waiting. */
export function settle(from, most = 5) {
  const c = copy(from);
  let ticks = 0;
  while (!c.done && ticks < HZ * most) {
    step(c);
    ticks++;
  }
  return { c, time: ticks / HZ };
}

/** The same coin in the same place, with its spin nudged so that it comes to rest soon with `face` up. The smallest
    nudge that does wins. A disc falls the same wherever on the table it is and however its picture is turned, so those
    are for the screen to put right on the way down: `crooked` is how far the picture needs turning about the coin's own
    middle to end up straight, `stray` how far the coin needs carrying to stay near the middle, and `air` how long
    until it first touches the table.
    @param {Toss} from */
export function aim(from, face) {
  let best = { c: lying(face), crooked: 0, stray: [0, 0], air: 0, time: 0 },
    least = Infinity;
  for (let i = 0; i < 36 && least > 0; i++) {
    const c = copy(from),
      by = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.01;
    c.l = c.l.map(x => x * (1 + by));
    const { c: end, time } = settle(c, 3);
    if (!end.done || faceUp(end) !== face) continue;
    const crooked = -Math.atan2(end.r[1], end.r[0]) * Math.sign(end.r[8]),
      cost =
        Math.max(0, time - 2) + Math.max(0, Math.abs(crooked) - 2) + Math.max(0, Math.hypot(end.p[0], end.p[1]) - 1);
    if (cost >= least) continue;
    least = cost;
    const keep = (x, most) => Math.max(-most, Math.min(most, x)) - x,
      air = (c.v[2] + Math.sqrt(c.v[2] ** 2 + 2 * G * Math.max(0, c.p[2] - 1))) / G;
    best = { c, crooked, stray: [keep(end.p[0], 0.45), keep(end.p[1], 0.28)], air: Math.max(0.1, air), time };
  }
  return best;
}
