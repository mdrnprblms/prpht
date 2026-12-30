// Just enough of a browser for the files in src/ to be imported by a test. Import it before them.
const nothing = () => {};
export const listening = []; // what asked to be told of something
const listen = type => listening.push(type);
const page = { addEventListener: listen, querySelector: () => null, querySelectorAll: () => [], hidden: false };
page.documentElement = { dataset: {}, classList: { toggle: nothing, remove: nothing } };
const kept = new Map();
const put = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
put('window', globalThis);
put('document', page);
put('addEventListener', listen);
put('matchMedia', () => ({ matches: false, addEventListener: nothing }));
put('localStorage', {
  getItem: k => kept.get(k) ?? null,
  setItem: (k, v) => void kept.set(k, String(v)),
  removeItem: k => void kept.delete(k),
});
// a repeating timer must not keep the test running
const { setInterval } = globalThis;
put('setInterval', (...args) => setInterval(...args).unref());
