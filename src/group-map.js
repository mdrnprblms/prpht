/* Beta only: when the fixtures gather into groups (or part again) the string twists, and each circle travels from
   where its games were to where they are now. */
import { $ } from './helpers.js';
import { stringPath } from './page-fixtures.js';

const TIME = 900;

/* Where each fixture is drawn, by its id; a group's circle stands for all of its games. */
const members = n => (n.dataset.members || n.dataset.key).split('|');
const centre = n => {
  const r = n.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
};

/* `change` redraws the page. */
export function twist(change) {
  const host = $('#p2'),
    before = new Map();
  for (const n of host.querySelectorAll('.node')) {
    const at = centre(n);
    for (const id of members(n)) before.set(id, at);
  }
  change();
  const map = $('.map', host);
  if (!map || !before.size || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const width = map.clientWidth,
    nodes = [...map.querySelectorAll('.node')].map(n => {
      const now = centre(n),
        was = members(n)
          .map(id => before.get(id))
          .filter(Boolean),
        mean = key => (was.length ? was.reduce((t, p) => t + p[key], 0) / was.length - now[key] : 0);
      return {
        n,
        x: parseFloat(n.style.left),
        y: parseFloat(n.style.top),
        dx: mean('x'),
        dy: Math.max(-700, Math.min(700, mean('y'))),
      };
    });
  const paths = map.querySelectorAll('svg path'),
    still = paths[0]?.getAttribute('d'),
    start = performance.now();
  map.classList.add('gathering');
  const frame = now => {
    const t = Math.min(1, Math.max(0, (now - start) / TIME)),
      left = (1 - t) ** 3;
    const points = nodes.map((a, i) => {
      // a wave that runs along the string and dies away, as if it were being twisted
      const wave = 26 * Math.sin(Math.PI * t) * Math.sin(i * 2.1 + t * 11),
        ox = a.dx * left + wave,
        oy = a.dy * left;
      a.n.style.translate = `${ox}px ${oy}px`;
      return { x: a.x + (ox / width) * 100, y: a.y + oy };
    });
    const d = t < 1 ? stringPath(points) : still;
    for (const p of paths) p.setAttribute('d', d);
    if (t < 1 && map.isConnected) return requestAnimationFrame(frame);
    for (const a of nodes) a.n.style.translate = '';
    map.classList.remove('gathering');
  };
  frame(start);
}
