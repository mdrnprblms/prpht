/* Drawing without losing scroll or focus (`morph`), and the one-card-a-swipe pager. */
import { reduceMotion } from './helpers.js';
import { scaleNow } from './main.js';

/* ===== DOM patching: keeps elements (and so scroll, focus and transitions) across renders ===== */
const sameNode = (a, b) =>
  a.nodeType === b.nodeType &&
  a.nodeName === b.nodeName &&
  (a.nodeType !== 1 || a.getAttribute('data-key') === b.getAttribute('data-key'));
function patchChildren(a, b) {
  let cur = a.firstChild;
  for (const n of [...b.childNodes]) {
    let match = null;
    if (cur && sameNode(cur, n)) match = cur;
    else if (n.nodeType === 1 && n.hasAttribute('data-key'))
      for (let c = cur; c; c = c.nextSibling)
        if (sameNode(c, n)) {
          match = c;
          break;
        }
    if (!match) {
      a.insertBefore(n, cur);
      continue;
    }
    if (match === cur) cur = cur.nextSibling;
    else a.insertBefore(match, cur);
    patchNode(match, n);
  }
  while (cur) {
    const next = cur.nextSibling;
    cur.remove();
    cur = next;
  }
}
function patchNode(a, b) {
  if (a.nodeType !== 1) {
    if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue;
    return;
  }
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  for (const { name } of [...a.attributes])
    if (!b.hasAttribute(name) && !(a.tagName === 'CANVAS' && (name === 'width' || name === 'height')))
      a.removeAttribute(name);
  if (a.hasAttribute('data-own')) return;
  patchChildren(a, b);
  if (a.tagName === 'INPUT' && a !== document.activeElement && a.type !== 'file')
    a.value = b.getAttribute('value') || '';
  if (a.tagName === 'SELECT') a.value = b.querySelector('option[selected]')?.value ?? a.options[0]?.value;
}
export function morph(el, html) {
  const t = document.createElement('template');
  t.innerHTML = html;
  patchChildren(el, t.content);
}

/* ===== One-card-per-swipe vertical pager (VerticalPager) ===== */
export class Pager {
  /** @param {any} host @param {{ wraps?: boolean, onIndex?: (index?: number) => void }} [options] */
  constructor(host, { wraps = false, onIndex = () => {} } = {}) {
    this.host = host;
    this.wraps = wraps;
    this.onIndex = onIndex;
    this.index = 0;
    this.count = 0;
    this.slots = [];
    this.key = null;
    this.touched = Date.now();
    this.moved = false;
    let start = null,
      wheelT = 0,
      wheelLock = false;
    host.tabIndex = 0;
    host.addEventListener('pointerdown', e => {
      this.touched = Date.now();
      this.moved = false;
      cancelAnimationFrame(this.gliding);
      if (e.button !== 0) return;
      start = { x: e.clientX, y: e.clientY, t: performance.now(), dy: 0, on: false, base: 0 };
      // a card still on its way is caught where it is, and that touch never presses what is on it
      const el = this.slots[this.at(this.index)],
        at = el ? new DOMMatrix(getComputedStyle(el).transform).m42 : 0;
      if (Math.abs(at) > 8) {
        start.base = start.dy = at;
        this.moved = true;
        host.classList.add('dragging');
        this.layout(at);
      }
    });
    host.addEventListener('pointermove', e => {
      if (!start || !(e.buttons & 1)) return;
      const dx = (e.clientX - start.x) / scaleNow,
        dy = (e.clientY - start.y) / scaleNow;
      if (!start.on) {
        if (Math.abs(dy) < 6 || Math.abs(dy) <= Math.abs(dx)) return;
        start.on = true;
        this.moved = true;
        host.setPointerCapture(e.pointerId);
        // one drag either scrolls a tall card or turns to the next, never both
        if (!start.base && this.room(-Math.sign(dy)) > 1)
          Object.assign(start, { from: this.card().scrollTop, dy, at: performance.now(), speed: 0 });
        else host.classList.add('dragging');
      }
      if (start.from !== undefined) {
        const now = performance.now();
        if (now > start.at) {
          start.speed = (dy - start.dy) / (now - start.at);
          start.at = now;
        }
        start.dy = dy;
        this.card().scrollTop = start.from - dy;
        return;
      }
      const atEnd = !this.wrapping && ((this.index === 0 && dy > 0) || (this.index >= this.count - 1 && dy < 0));
      start.dy = start.base + (atEnd ? dy / 3 : dy);
      this.layout(start.dy);
    });
    const end = () => {
      if (!start) return;
      const { dy, on, t, from, at, base, speed: pace } = start;
      start = null;
      if (!on) {
        if (base) {
          host.classList.remove('dragging');
          this.layout(0);
        }
        return;
      }
      if (from !== undefined) {
        if (!reduceMotion && performance.now() - at < 60) this.glide(pace);
        return;
      }
      host.classList.remove('dragging');
      const h = host.clientHeight,
        speed = (dy - base) / Math.max(1, performance.now() - t);
      const step = speed < -0.5 ? 1 : speed > 0.5 ? -1 : dy < -h * 0.18 ? 1 : dy > h * 0.18 ? -1 : 0;
      this.go(this.index + step);
    };
    host.addEventListener('pointerup', end);
    host.addEventListener('pointercancel', end);
    host.addEventListener(
      'click',
      e => {
        if (this.moved) {
          e.stopPropagation();
          e.preventDefault();
          this.moved = false;
        }
      },
      true,
    );
    host.addEventListener(
      'wheel',
      e => {
        e.preventDefault();
        this.touched = Date.now();
        clearTimeout(wheelT);
        wheelT = setTimeout(() => (wheelLock = false), 180);
        if (!wheelLock && this.room(Math.sign(e.deltaY)) > 1) {
          this.card().scrollTop += e.deltaY;
          wheelLock = this.room(Math.sign(e.deltaY)) <= 1;
          return;
        }
        if (wheelLock || Math.abs(e.deltaY) < 8) return;
        wheelLock = true;
        this.go(this.index + Math.sign(e.deltaY));
      },
      { passive: false },
    );
    host.addEventListener('keydown', e => {
      const step = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key];
      if (step) {
        e.preventDefault();
        this.touched = Date.now();
        if (this.room(step) > 1) this.card().scrollTop += step * host.clientHeight * 0.6;
        else this.go(this.index + step);
      }
    });
  }
  get wrapping() {
    return this.wraps && this.count >= 3;
  }
  at(i) {
    return !this.count
      ? 0
      : this.wrapping
        ? ((i % this.count) + this.count) % this.count
        : Math.min(Math.max(i, 0), this.count - 1);
  }
  /* Rebuild only when the list itself changes, or its length does; otherwise patch each card in place. */
  set(key, items) {
    if (key !== this.key || items.length !== this.slots.length) {
      this.key = key;
      this.index = 0;
      this.host.textContent = '';
      this.slots = items.map(() => {
        const d = document.createElement('div');
        d.className = 'slot';
        this.host.append(d);
        return d;
      });
    }
    this.count = items.length;
    items.forEach((html, i) => morph(this.slots[i], html));
    this.layout(0);
    this.fit();
    if (this.announced !== key) {
      this.announced = key;
      this.onIndex(this.at(this.index));
    }
  }
  go(i) {
    cancelAnimationFrame(this.gliding);
    const was = this.at(this.index);
    this.index = this.wrapping ? i : this.at(i);
    if (this.at(this.index) !== was && this.card()) this.card().scrollTop = 0;
    this.layout(0);
    this.onIndex(this.at(this.index));
  }
  layout(drag) {
    const h = this.host.clientHeight,
      n = this.count,
      cur = this.at(this.index);
    this.slots.forEach((el, i) => {
      let d = i - cur;
      if (this.wrapping) {
        d = ((d % n) + n) % n;
        if (d > n / 2) d -= n;
      }
      const near = Math.abs(d) <= 1,
        was = el._d;
      /* A card jumping round the seam must not slide across the screen. */
      el.classList.toggle('jump', was === undefined || Math.abs(d - was) > 1);
      el._d = d;
      el.style.transform = `translateY(${d * h + drag}px)`;
      el.style.visibility = near ? '' : 'hidden';
      el.inert = d !== 0;
    });
  }
  /* A card too tall for the screen closes its gaps first, then scrolls. */
  fit() {
    if (!this.host.clientHeight) return;
    for (const el of this.slots) {
      const card = el.firstElementChild;
      if (!card) continue;
      const at = card.scrollTop;
      el.classList.remove('tight');
      if (card.scrollHeight > card.clientHeight + 1) el.classList.add('tight');
      card.scrollTop = at;
    }
  }
  card() {
    return this.slots[this.at(this.index)]?.firstElementChild;
  }
  /* How far the card on screen can still scroll. dir: 1 towards its end, -1 towards its start. */
  room(dir) {
    const c = this.card();
    return !c ? 0 : dir > 0 ? c.scrollHeight - c.clientHeight - c.scrollTop : c.scrollTop;
  }
  glide(speed) {
    const c = this.card();
    let last = performance.now();
    const step = now => {
      const dt = Math.min(32, now - last);
      last = now;
      c.scrollTop -= speed * dt;
      speed *= Math.pow(0.996, dt);
      this.gliding = Math.abs(speed) > 0.03 ? requestAnimationFrame(step) : 0;
    };
    this.gliding = requestAnimationFrame(step);
  }
}
