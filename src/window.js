/* Beta only: the full-screen window every game against a friend or the house opens in: a header with a way out, a title
   and the balance, then whatever the game draws. Escape closes it, and back.js presses its header button. */
import { money } from './rules.js';
import { S } from './state.js';
import { $ } from './helpers.js';

export const GameWindow = (() => {
  let top = null; // one at a time
  let listening = false;
  /* `back` is what the header button does (closing, unless the game has a page to go back to first). */
  function open({ cls, title = '', label = title, body, back = null, closed = () => {} }) {
    if (!listening)
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape') top?.close();
      });
    listening = true;
    const el = document.createElement('div');
    el.className = 'ov gw ' + cls;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', label);
    el.innerHTML = `<div class="gw-head"><button data-gw="back">Done</button><b></b><span class="js-bal">${money(S.balance)}</span></div>${body}`;
    const button = $('[data-gw]', el);
    const win = {
      el,
      find: selector => $(selector, el),
      /* The title, and whether the button goes back a page or closes. */
      head(text, inside = false) {
        $('.gw-head b', el).textContent = text;
        button.textContent = inside ? '‹ Back' : 'Done';
      },
      close() {
        el.remove();
        if (top === win) top = null;
        closed();
      },
    };
    win.head(title);
    button.addEventListener('click', e => {
      e.stopPropagation();
      (back || win.close)();
    });
    $('#sheets').parentElement.appendChild(el);
    button.focus({ preventScroll: true });
    top = win;
    return win;
  }
  return { open, isOpen: () => !!top };
})();
