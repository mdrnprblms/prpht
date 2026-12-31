/* Mini golf without a screen: making a hole from a seed, how the ball moves, and a pretend player who proves each hole can
   be finished and sets its par. The same seed and putts must come out the same on every phone, and on a server one day,
   so this keeps to + - * / and square roots, which are exact everywhere. Math.sin and the like are not. */

export const CELL = 40, // a hole is a path of square cells
  COLS = 3,
  ROWS = 5,
  BALL = 2,
  CUP = 3.6,
  KERB = 1, // half the thickness of a wall
  HZ = 240, // steps a second
  MOST = 8; // putts before you pick up
const FAST = 270, // the hardest putt, in units a second
  DRAG = 85, // what the felt takes off each second
  SAND = 420,
  HILL = 48, // less than DRAG, so a ball always comes to rest
  DROP = 165, // slower than this, it falls in the cup
  LOOP = 620; // steps for a gate to go across and back

/** @typedef {{ x: number, y: number, vx: number, vy: number }} Ball */
/** @typedef {{ kind: string, x: number, y: number, w: number, h: number, ax: number, ay: number }} Zone */
/** @typedef {{ x: number, y: number, px: number, py: number }} Gate */
/** @typedef {{ cells: number[][], order: Map<number, number>, tee: { x: number, y: number }, cup: { x: number, y: number },
     walls: number[][], posts: number[][], zones: Zone[], gates: Gate[], near: { walls: number[][], posts: number[][] }[], par: number }} Hole */

/* Numbers from 0 to 1, the same ones each time for the same words. */
export function dice(words) {
  let h = 1779033703;
  for (let i = 0; i < words.length; i++) {
    h = Math.imul(h ^ words.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---- Movement ---- */
const at = (x, y) => Math.floor(y / CELL) * COLS + Math.floor(x / CELL);

/* Where the sliding part of a gate is: straight across and back. */
export function gateAt(g, tick) {
  const t = (tick % LOOP) / LOOP,
    v = (t < 0.5 ? t * 4 - 1 : 3 - t * 4) * 4.5;
  return [g.x + g.px * (v - 4.5), g.y + g.py * (v - 4.5), g.x + g.px * (v + 4.5), g.y + g.py * (v + 4.5)];
}
/* Bounces the ball off whatever its nearest point is. */
function bounce(b, x, y, reach, spring) {
  const dx = b.x - x,
    dy = b.y - y,
    d2 = dx * dx + dy * dy;
  if (d2 >= reach * reach || d2 === 0) return false;
  const d = Math.sqrt(d2),
    nx = dx / d,
    ny = dy / d,
    into = b.vx * nx + b.vy * ny;
  b.x = x + nx * reach;
  b.y = y + ny * reach;
  if (into >= 0) return false;
  b.vx -= (1 + spring) * into * nx;
  b.vy -= (1 + spring) * into * ny;
  return true;
}
/** @param {Ball} b @param {number[]} ends */
function wall(b, [x1, y1, x2, y2]) {
  const dx = x2 - x1,
    dy = y2 - y1,
    t = Math.min(1, Math.max(0, ((b.x - x1) * dx + (b.y - y1) * dy) / (dx * dx + dy * dy)));
  return bounce(b, x1 + dx * t, y1 + dy * t, BALL + KERB, 0.78);
}
export const inside = (z, x, y) => x > z.x && x < z.x + z.w && y > z.y && y < z.y + z.h;

/** One step. Says what became of the ball: 'roll', 'hit' (off something), 'stop', 'cup' or 'water'.
    @param {Hole} hole @param {Ball} b @param {number} tick */
export function step(hole, b, tick) {
  const dt = 1 / HZ,
    zone = hole.zones.find(z => inside(z, b.x, b.y));
  if (zone?.kind === 'water') return 'water';
  if (zone?.kind === 'hill') {
    b.vx += zone.ax * HILL * dt;
    b.vy += zone.ay * HILL * dt;
  }
  const speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy),
    slower = speed - (zone?.kind === 'sand' ? SAND : DRAG) * dt;
  if (slower <= 0) {
    b.vx = b.vy = 0;
    return 'stop';
  }
  b.vx *= slower / speed;
  b.vy *= slower / speed;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  let hit = false;
  const near = hole.near[at(b.x, b.y)];
  if (near) {
    for (const w of near.walls) hit = wall(b, w) || hit;
    for (const [x, y, r] of near.posts) hit = bounce(b, x, y, BALL + r, 0.95) || hit;
  }
  for (const g of hole.gates) hit = wall(b, gateAt(g, tick)) || hit;
  const cx = b.x - hole.cup.x,
    cy = b.y - hole.cup.y;
  if (slower < DROP && cx * cx + cy * cy < CUP * CUP) return 'cup';
  return hit ? 'hit' : 'roll';
}

/** The ball just after a putt. `x` and `y` are the push, together no longer than 1.
    @param {{ x: number, y: number }} from */
export const putt = (from, x, y) => ({ x: from.x, y: from.y, vx: x * FAST, vy: y * FAST });

/* ---- Making a hole ---- */
const pick = (r, list) => list[Math.floor(r() * list.length)];
/** @param {number[]} cell */
const middle = ([c, w]) => ({ x: (c + 0.5) * CELL, y: (w + 0.5) * CELL });

/* A path that never crosses itself, starting on the bottom row. */
function wander(r, length) {
  for (;;) {
    const cells = [[Math.floor(r() * COLS), ROWS - 1]];
    while (cells.length < length) {
      const [c, w] = cells[cells.length - 1],
        next = [
          [c, w - 1],
          [c - 1, w],
          [c + 1, w],
          [c, w + 1],
        ].filter(([a, b]) => a >= 0 && a < COLS && b >= 0 && b < ROWS && !cells.some(([x, y]) => x === a && y === b));
      if (!next.length) break;
      cells.push(pick(r, next));
    }
    if (cells.length === length) return cells;
  }
}

/* The hand-made pieces. Each is laid out along the way the ball is going: `u` is forwards and `v` is to the side, from
   the middle of the cell. */
const STRAIGHT = {
  pinch: (r, p) => {
    const v = (r() - 0.5) * 16;
    p.wall(0, -20, 0, v - 7);
    p.wall(0, v + 7, 0, 20);
  },
  zigzag: (r, p) => {
    const s = r() < 0.5 ? 1 : -1;
    p.wall(-10, 20 * s, -10, -3 * s);
    p.wall(10, -20 * s, 10, 3 * s);
  },
  island: (_, p) => {
    p.wall(-8, 0, 0, 8);
    p.wall(0, 8, 8, 0);
    p.wall(8, 0, 0, -8);
    p.wall(0, -8, -8, 0);
  },
  posts: (r, p) => {
    const s = r() < 0.5 ? 1 : -1;
    p.post(-7, 9 * s, 3);
    p.post(-7, -9 * s, 3);
    p.post(7, 0, 3);
  },
  gate: (_, p) => {
    p.wall(0, -20, 0, -9);
    p.wall(0, 9, 0, 20);
    p.gate();
  },
  sand: (r, p) => {
    const s = r() < 0.5 ? 1 : -1;
    p.zone('sand', -13, s > 0 ? -6 : -20, 26, 26);
  },
  water: (r, p) => {
    const s = r() < 0.5 ? 1 : -1;
    p.zone('water', -12, s > 0 ? 1 : -19, 24, 18);
  },
  moat: (_, p) => {
    p.zone('water', -9, -19, 18, 12);
    p.zone('water', -9, 7, 18, 12);
  },
  downhill: (_, p) => p.zone('hill', -20, -20, 40, 40, 1, 0),
  uphill: (_, p) => p.zone('hill', -20, -20, 40, 40, -1, 0),
  camber: (r, p) => p.zone('hill', -20, -20, 40, 40, 0, r() < 0.5 ? 1 : -1),
};
/* On a bend `v` points the way the path is about to turn. */
const BEND = {
  bank: (_, p) => p.wall(4, -20, 20, -4),
  post: (_, p) => p.post(3, -3, 4),
  sand: (_, p) => p.zone('sand', 2, -20, 18, 18),
  water: (_, p) => p.zone('water', 7, -19, 12, 12),
};

function lay(r, length, busy) {
  const cells = wander(r, length),
    order = new Map(cells.map(([c, w], i) => [w * COLS + c, i])),
    walls = [],
    posts = [],
    zones = [],
    gates = [],
    way = i => [cells[i + 1][0] - cells[i][0], cells[i + 1][1] - cells[i][1]];

  // round the outside, and between parts of the path that lie side by side
  cells.forEach(([c, w], i) => {
    for (const [a, b] of [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ]) {
      // prettier-ignore
      const other = c + a < 0 || c + a >= COLS ? undefined : order.get((w + b) * COLS + c + a);
      if (other === i - 1 || other === i + 1 || (other !== undefined && other < i)) continue;
      const { x, y } = middle([c, w]),
        h = CELL / 2;
      walls.push([
        x + (a - Math.abs(b)) * h,
        y + (b - Math.abs(a)) * h,
        x + (a + Math.abs(b)) * h,
        y + (b + Math.abs(a)) * h,
      ]);
    }
  });

  let last = '';
  for (let i = 1; i < cells.length - 1; i++) {
    if (r() > busy) continue;
    const [ux, uy] = way(i - 1),
      [ox, oy] = way(i),
      bend = ux !== ox || uy !== oy,
      [px, py] = bend ? [ox, oy] : [-uy, ux],
      m = middle(cells[i]),
      X = (u, v) => m.x + u * ux + v * px,
      Y = (u, v) => m.y + u * uy + v * py,
      set = bend ? BEND : STRAIGHT,
      name = pick(r, Object.keys(set).filter(k => k !== last)); // prettier-ignore
    last = name;
    set[name](r, {
      wall: (a, b, c, d) => walls.push([X(a, b), Y(a, b), X(c, d), Y(c, d)]),
      post: (u, v, size) => posts.push([X(u, v), Y(u, v), size]),
      gate: () => gates.push({ x: m.x, y: m.y, px, py }),
      zone: (kind, u, v, long, wide, a = 0, b = 0) =>
        zones.push({
          kind,
          x: Math.min(X(u, v), X(u + long, v + wide)),
          y: Math.min(Y(u, v), Y(u + long, v + wide)),
          w: Math.abs(X(u, v) - X(u + long, v + wide)),
          h: Math.abs(Y(u, v) - Y(u + long, v + wide)),
          ax: a * ux + b * px,
          ay: a * uy + b * py,
        }),
    });
  }

  const first = way(0),
    end = way(cells.length - 2),
    start = middle(cells[0]),
    finish = middle(cells[cells.length - 1]),
    side = Math.round((r() - 0.5) * 20);
  /** @type {Hole} */
  const hole = {
    cells,
    order,
    walls,
    posts,
    zones,
    gates,
    near: [],
    par: 0,
    tee: { x: start.x - first[0] * 9, y: start.y - first[1] * 9 },
    cup: { x: finish.x + end[0] * 6 - end[1] * side, y: finish.y + end[1] * 6 + end[0] * side },
  };
  // what could be touched from each cell
  const reach = BALL + 5;
  for (let i = 0; i < COLS * ROWS; i++) {
    const x = (i % COLS) * CELL,
      y = Math.floor(i / COLS) * CELL,
      close = (x1, y1, x2, y2) => x2 > x - reach && x1 < x + CELL + reach && y2 > y - reach && y1 < y + CELL + reach;
    hole.near.push({
      walls: walls.filter(([a, b, c, d]) => close(Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d))),
      posts: posts.filter(([a, b, size]) => close(a - size, b - size, a + size, b + size)),
    });
  }
  return hole;
}

/* ---- The pretend player ---- */
/* Directions all round, from points on a square, so no angles are needed. */
const AIMS = [];
for (let i = -5; i < 5; i++) {
  const d = Math.sqrt(i * i + 25);
  AIMS.push([i / d, -5 / d], [5 / d, i / d], [-i / d, 5 / d], [-5 / d, -i / d]);
}
const POWERS = [0.3, 0.5, 0.75, 1];

/* How far there is still to go, along the path. */
function togo(hole, x, y) {
  const i = hole.order.get(at(x, y)) ?? 0,
    left = hole.cells.length - 1 - i,
    next = left ? middle(hole.cells[i + 1]) : hole.cup,
    dx = next.x - x,
    dy = next.y - y;
  return Math.sqrt(dx * dx + dy * dy) + Math.max(0, left - 1) * CELL + (left ? 10 : 0);
}
export function roll(hole, from, x, y, tick = 0) {
  const b = putt(from, x, y);
  for (let n = 1; n < HZ * 12; n++) {
    const now = step(hole, b, tick + n);
    if (now !== 'roll' && now !== 'hit') return { end: now, x: b.x, y: b.y };
  }
  return { end: 'stop', x: b.x, y: b.y };
}
/* The fewest putts it finds, and how many different first putts go straight in. 0 putts means it never got there. */
export function solve(hole) {
  let spots = [hole.tee],
    aces = 0;
  for (let putts = 1; putts <= 4; putts++) {
    const found = [];
    let holed = false;
    for (const s of spots) {
      const i = hole.order.get(at(s.x, s.y)) ?? 0,
        aims = [...AIMS];
      for (const to of [hole.cup, middle(hole.cells[Math.min(i + 1, hole.cells.length - 1)])]) {
        const dx = to.x - s.x,
          dy = to.y - s.y,
          d = Math.sqrt(dx * dx + dy * dy);
        if (d > 0) aims.push([dx / d, dy / d]);
      }
      for (const [x, y] of aims)
        for (const p of POWERS) {
          const go = roll(hole, s, x * p, y * p);
          if (go.end === 'cup') {
            holed = true;
            if (putts === 1) aces++;
          } else if (go.end === 'stop') found.push({ x: go.x, y: go.y, left: togo(hole, go.x, go.y) });
        }
      if (holed && putts > 1) break;
    }
    if (holed) return { putts, aces };
    // the best few, not all in the same place
    found.sort((a, b) => a.left - b.left);
    spots = [];
    for (const f of found)
      if (spots.length < 4 && !spots.some(s => Math.abs(s.x - f.x) + Math.abs(s.y - f.y) < 8)) spots.push(f);
  }
  return { putts: 0, aces };
}

/* The nth hole of a course: each is longer and busier than the one before. Tries until the player can finish one that
   does not give away a hole in one. */
export function makeHole(seed, n) {
  for (let go = 0; ; go++) {
    const r = dice(`${seed}/${n}/${go}`),
      hole = lay(r, 4 + n + Math.floor(r() * 2), go > 30 ? 0 : 0.7 + n * 0.12),
      { putts, aces } = solve(hole);
    if (!putts || aces > 2) if (go < 60) continue;
    hole.par = Math.min(5, Math.max(2, (putts || 4) + 1));
    return hole;
  }
}
