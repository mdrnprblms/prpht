/* A card you can hold: drag it and it leans after your finger, with the light sliding across it, then springs back.
   A sideways drag or a short hold picks it up. A plain swipe up or down is left for the feed. */
import { reduceMotion } from './helpers.js';

const MOST = 26, // degrees
  HOLD = 180; // ms

/** How far it leans for a drag of this many pixels: gives easily, then stiffens. */
export const lean = px => MOST * Math.tanh(px / 130);

/** @param {string} what the cards this is for, as a selector */
export function useTilt(what) {
  let el = null, // the card under the finger, or still springing back
    from = null,
    held = false,
    timer = 0,
    raf = 0,
    last = 0;
  const at = { x: 0, y: 0 },
    speed = { x: 0, y: 0 },
    to = { x: 0, y: 0 };

  const show = () => {
    const turn = Math.hypot(at.x, at.y);
    el.style.rotate = turn < 0.05 ? '' : `${-at.y} ${at.x} 0 ${turn}deg`;
    el.style.setProperty('--gx', `${50 - at.x * 2.4}%`);
    el.style.setProperty('--gy', `${30 - at.y * 2.4}%`);
    el.style.setProperty('--glow', String(Math.min(1, turn / 14)));
  };
  const step = now => {
    const dt = Math.min(0.032, (now - last) / 1000);
    last = now;
    let still = !held;
    for (const k of ['x', 'y']) {
      // quick and firm in the hand, loose enough to rock once when let go
      speed[k] += ((to[k] - at[k]) * (held ? 520 : 150) - speed[k] * (held ? 40 : 13)) * dt;
      at[k] += speed[k] * dt;
      if (reduceMotion) [at[k], speed[k]] = [to[k], 0];
      if (Math.abs(at[k] - to[k]) > 0.05 || Math.abs(speed[k]) > 0.5) still = false;
    }
    if (still) at.x = at.y = 0;
    show();
    raf = still || !el.isConnected ? 0 : requestAnimationFrame(step);
  };
  const run = () => {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(step);
  };
  const pick = e => {
    clearTimeout(timer);
    held = true;
    from = { ...from, x: e.clientX, y: e.clientY };
    run();
  };
  const move = e => {
    if (e.pointerId !== from?.id) return;
    const dx = e.clientX - from.x,
      dy = e.clientY - from.y;
    if (!held) {
      if (Math.hypot(dx, dy) < 6) return;
      if (Math.abs(dy) >= Math.abs(dx)) return drop(); // the feed's
      pick(e);
    }
    e.stopPropagation(); // ours now, so the feed stays where it is
    if (Math.hypot(dx, dy) > 6) from.dragged = true;
    to.x = lean(e.clientX - from.x);
    to.y = lean(e.clientY - from.y);
  };
  const drop = () => {
    clearTimeout(timer);
    for (const type of ['pointerup', 'pointercancel']) document.removeEventListener(type, up, true);
    document.removeEventListener('pointermove', move, true);
    held = false;
    from = null;
    to.x = to.y = 0;
  };
  const up = e => {
    if (e.pointerId !== from?.id) return;
    // letting go after a drag is not a tap
    if (from.dragged) {
      const stop = c => (c.stopPropagation(), c.preventDefault());
      document.addEventListener('click', stop, { capture: true, once: true });
      setTimeout(() => document.removeEventListener('click', stop, true), 50);
    }
    drop();
  };
  document.addEventListener('pointerdown', e => {
    const card = e.target.closest?.(what);
    if (!card || e.button !== 0 || from) return;
    if (card !== el) {
      cancelAnimationFrame(raf);
      raf = 0;
      for (const k of ['x', 'y']) at[k] = speed[k] = to[k] = 0;
      el = card;
    }
    from = { id: e.pointerId, x: e.clientX, y: e.clientY };
    timer = setTimeout(() => from && pick({ clientX: from.x, clientY: from.y }), HOLD);
    document.addEventListener('pointermove', move, true);
    for (const type of ['pointerup', 'pointercancel']) document.addEventListener(type, up, true);
  });
}
