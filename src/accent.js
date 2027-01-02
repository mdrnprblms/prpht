/* Beta only: the app’s colour. Green is the brand; the others are pastels on trial, chosen in Account and kept on this
   device. The colours themselves are at the end of beta.css, under the same names. */
import { BRAND } from './brand.js';
import { addActions } from './hooks.js';
import { renderAll } from './pages.js';

const KEY = 'prpht-accent',
  COLOURS = {
    prpht: { name: 'prpht', hex: BRAND.accent },
    pink: { name: 'Pink', hex: '#F4B6CC' },
    weed: { name: 'Weed', hex: '#93C47D' },
    blue: { name: 'Blue', hex: '#AECBF5' },
  };
let chosen = 'prpht';

/* For the few places that paint with the number itself. */
export const accentHex = () => COLOURS[chosen].hex;

function wear(v) {
  chosen = Object.hasOwn(COLOURS, v) ? v : 'prpht';
  if (chosen === 'prpht') delete document.documentElement.dataset.accent;
  else document.documentElement.dataset.accent = chosen;
}

export const accentRow = () =>
  `<div class="rw"><div class="seg accents" role="radiogroup" aria-label="App colour">${Object.entries(COLOURS)
    .map(
      ([id, c]) =>
        `<button role="radio" aria-checked="${chosen === id}" data-act="accent.set" data-v="${id}"><i class="sw-${id}" aria-hidden="true"></i>${c.name}</button>`,
    )
    .join('')}</div></div>`;

export function useAccent() {
  try {
    wear(localStorage.getItem(KEY));
  } catch {} // private browsing: it lasts until the app is closed
  addActions('accent', {
    set({ v }) {
      wear(v);
      try {
        localStorage.setItem(KEY, chosen);
      } catch {}
      renderAll();
    },
  });
}
