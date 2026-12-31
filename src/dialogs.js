/* Messages that slide in, questions, slide to confirm, message options, and which layer can be used. */
import { HOOKS } from './hooks.js';
import { S } from './state.js';
import { $, $$, esc } from './helpers.js';
import { renderAll } from './pages.js';
import { renderSheet } from './sheets.js';
import { scaleNow } from './main.js';

let toastT;
/** With `go`, the message is a button that takes you to what it is about.
    @param {string} msg @param {number} [ms] @param {(() => void) | null} [undo] @param {(() => void) | null} [go] */
export function toast(msg, ms = Math.max(2600, msg.length * 65), undo = null, go = null) {
  const el = $('#toast'),
    box = $('div', el);
  box.textContent = go ? '' : msg;
  el.classList.add('on');
  const done = () => {
    el.classList.remove('on');
    const b = $('button', box);
    if (go && b)
      b.disabled = true; // the words stay while it fades
    else b?.remove();
  };
  const act = undo || go;
  if (act) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = undo ? 'Undo' : msg;
    b.className = undo ? '' : 'leads';
    b.addEventListener('click', e => {
      e.stopPropagation();
      clearTimeout(toastT);
      done();
      act();
    });
    box.append(b);
  }
  clearTimeout(toastT);
  toastT = setTimeout(done, ms);
}
/* Takes picks off the slip and offers them back, with their stakes, for a few seconds. */
export function offSlip(msg, change) {
  const bets = S.bets,
    acca = S.accaStake,
    keep = !S.settled;
  change();
  if (keep && bets.length)
    toast(msg, 6000, () => {
      if (S.simulating || S.settled) return;
      const added = S.bets.filter(b => !bets.some(x => x.matchId === b.matchId));
      S.bets = [...bets, ...added];
      S.accaStake ??= acca;
      renderAll();
    });
}
/* Something went wrong. In a sheet it stays by the buttons until the next try; elsewhere it shows for longer. */
export function fault(msg) {
  if (!S.sheet || $('#sheets').dataset.closing) return toast(msg, Math.max(5000, msg.length * 90));
  S.fault = msg;
  renderSheet();
}
export const faultHTML = () => (S.fault ? `<p class="fault" role="alert" data-key="fault">${esc(S.fault)}</p>` : '');

/* ===== Questions, in place of the browser's own pop-ups =====
   ask() gives true or false. With `input` it gives the words typed, and with `options` the one picked. */
export let asking = null;
export function ask({
  title,
  text = '',
  action = 'OK',
  cancel = 'Cancel',
  destructive = false,
  input = null,
  options = null,
  art = '', // a picture above the title, as HTML
}) {
  asking?.done(false);
  const layer = document.createElement('div'),
    back = document.activeElement;
  layer.className = 'ask';
  layer.innerHTML = `<button class="askscrim" data-ask="no" tabindex="-1" aria-label="${esc(cancel)}"></button>
    <form class="askcard" role="alertdialog" aria-modal="true" aria-labelledby="ask-t" ${text ? 'aria-describedby="ask-d"' : ''}>
      ${art}<h2 id="ask-t">${esc(title)}</h2>${text ? `<p id="ask-d">${esc(text)}</p>` : ''}
      ${input ? `<textarea name="words" rows="${input.rows || 3}" maxlength="${input.max || 500}" aria-label="${esc(input.label)}" placeholder="${esc(input.placeholder || '')}" ${input.readonly ? 'readonly' : ''}>${esc(input.value || '')}</textarea>` : ''}
      ${
        options
          ? options
              .map(
                (o, i) =>
                  `<button type="button" class="askbtn ${o.destructive ? 'destr' : ''}" data-ask="${i}">${esc(o.label)}</button>`,
              )
              .join('')
          : `<button type="submit" class="askbtn main ${destructive ? 'destr' : ''}">${esc(action)}</button>`
      }
      <button type="button" class="askbtn" data-ask="no">${esc(cancel)}</button></form>`;
  $('.device').appendChild(layer);
  const words = $('textarea', layer);
  return new Promise(ok => {
    const done = v => {
      if (asking?.layer !== layer) return;
      asking = null;
      layer.remove();
      if (back?.isConnected) back.focus({ preventScroll: true });
      ok(v);
    };
    asking = { layer, done };
    $('form', layer).addEventListener('submit', e => {
      e.preventDefault();
      if (options) return;
      if (words && !input.readonly && !words.value.trim()) return words.focus();
      done(words ? words.value.trim() : true);
    });
    layer.addEventListener('click', e => {
      e.stopPropagation();
      const b = e.target.closest('[data-ask]');
      if (b) done(b.dataset.ask === 'no' ? false : options[+b.dataset.ask].value);
    });
    if (words && input.readonly) words.select();
    else (words || $('.askcard [data-ask="no"]', layer)).focus({ preventScroll: true });
  });
}
export function useQuestions() {
  addEventListener(
    'keydown',
    e => {
      if (!asking) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        asking.done(false);
      }
    },
    true,
  );
}

/* ===== Slide to confirm: the same step for every bet ===== */
export const SLIDES = { slip: () => HOOKS.runSimulation() }; // name -> what to do once slid across
export const slideHTML = (
  name,
  label,
) => `<div class="confirm-slide" data-slide="${name}" data-key="slide-${name}"><span>${label}</span>
  <button type="button" class="knob" role="slider" aria-label="${label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">›</button></div>`;
export function useSlides() {
  let held = null; // { knob, from, at }
  const move = (knob, v) => {
    const at = Math.max(0, Math.min(1, v));
    knob.style.transform = `translateX(${at * (knob.parentElement.clientWidth - knob.offsetWidth - 8)}px)`;
    knob.setAttribute('aria-valuenow', Math.round(at * 100));
    return at;
  };
  const finish = async knob => {
    move(knob, 1);
    knob.disabled = true;
    try {
      await SLIDES[knob.parentElement.dataset.slide]();
    } finally {
      if (knob.isConnected) {
        knob.disabled = false;
        move(knob, 0);
      }
    }
  };
  document.addEventListener('pointerdown', e => {
    const knob = e.target.closest?.('.knob');
    if (!knob || knob.disabled) return;
    held = { knob, from: e.clientX, at: 0 };
    knob.setPointerCapture(e.pointerId);
    knob.classList.add('held');
  });
  document.addEventListener('pointermove', e => {
    if (held)
      held.at = move(
        held.knob,
        (e.clientX - held.from) / scaleNow / (held.knob.parentElement.clientWidth - held.knob.offsetWidth - 8),
      );
  });
  const end = go => () => {
    if (!held) return;
    const { knob, at } = held;
    held = null;
    knob.classList.remove('held');
    if (go && at >= 0.95) finish(knob);
    else move(knob, 0);
  };
  document.addEventListener('pointerup', end(true));
  document.addEventListener('pointercancel', end(false));
  document.addEventListener('keydown', e => {
    const knob = e.target.closest?.('.knob');
    if (!knob || knob.disabled) return;
    const at = +knob.getAttribute('aria-valuenow') / 100;
    if (e.key === 'ArrowRight' || e.key === 'End') {
      e.preventDefault();
      if (move(knob, e.key === 'End' ? 1 : at + 0.25) >= 0.95) finish(knob);
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      move(knob, at - 0.25);
    }
  });
  // a screen reader activates rather than drags
  document.addEventListener('click', async e => {
    const knob = e.target.closest?.('.knob');
    if (!knob || knob.disabled || e.detail !== 0) return;
    if (await ask({ title: 'Place this bet?', action: 'Place bet' })) finish(knob);
  });
}

/* ===== Message options: the button beside a message, or a long press on it ===== */
export const REPORT = {
  title: 'Report this',
  text: 'What is wrong? An admin will read this.',
  action: 'Send report',
  input: { label: 'What is wrong' },
};
/* Gives 'act' when the last option is picked: deleting your own message, or reporting someone else's. */
export async function messageMenu(text, mine) {
  const pick = await ask({
    title: 'Message',
    options: [
      { label: 'Copy', value: 'copy' },
      mine
        ? { label: 'Delete', value: 'act', destructive: true }
        : { label: 'Report', value: 'act', destructive: true },
    ],
  });
  if (pick === 'copy')
    navigator.clipboard.writeText(text).then(
      () => toast('Message copied'),
      () => fault('Could not copy'),
    );
  return pick === 'act';
}
export function useMessageOptions() {
  let timer = 0,
    x = 0,
    y = 0;
  const options = bubble => bubble.closest('.tcol')?.querySelector('.dots')?.click();
  const stop = () => clearTimeout(timer);
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest?.('[data-hold]');
    stop();
    if (!b || e.pointerType === 'mouse') return;
    x = e.clientX;
    y = e.clientY;
    timer = setTimeout(() => options(b), 500);
  });
  document.addEventListener('pointermove', e => {
    if (Math.hypot(e.clientX - x, e.clientY - y) > 8) stop();
  });
  document.addEventListener('pointerup', stop);
  document.addEventListener('pointercancel', stop);
  document.addEventListener('contextmenu', e => {
    const b = e.target.closest?.('[data-hold]');
    if (b) {
      e.preventDefault();
      stop();
      if (!asking) options(b);
    }
  });
}

/* ===== Only the front layer can be used ===== */
export function useLayers() {
  const device = $('.device'),
    order = ['#pager,#slipbar-wrap,#bar', '#thread-host', '#overlays', '#sheets', '.qb', '.story', '.ask'];
  let last = null,
    covered = false;
  const settle = () => {
    const groups = order.map(s => $$(s, device));
    let top = 0;
    groups.forEach((g, i) => {
      if (i && g.some(el => !el.hidden && el.childElementCount)) top = i;
    });
    groups.forEach((g, i) =>
      g.forEach(el => {
        if (el.inert !== i < top) el.inert = i < top;
      }),
    );
    if (covered && !top && document.activeElement === document.body && last?.isConnected)
      last.focus({ preventScroll: true });
    covered = top > 0;
  };
  $('#pager').addEventListener('focusin', e => (last = e.target));
  $('#bar').addEventListener('focusin', e => (last = e.target));
  const watch = new MutationObserver(settle);
  const follow = () =>
    $$('#thread-host,#overlays,#sheets,.qb,.story', device).forEach(el =>
      watch.observe(el, { childList: true, attributes: true, attributeFilter: ['hidden'] }),
    );
  watch.observe(device, { childList: true });
  new MutationObserver(follow).observe(device, { childList: true });
  follow();
  settle();
}
