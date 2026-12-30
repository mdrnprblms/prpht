// Keeps a finger from zooming or dragging the page itself.
for (const type of ['gesturestart', 'gesturechange'])
  document.addEventListener(type, e => e.preventDefault(), { passive: false });

/* A swipe moves only what can scroll that way, never the page itself (menu and all). */
(() => {
  let x = 0,
    y = 0;
  document.addEventListener(
    'touchstart',
    e => {
      x = e.touches[0].clientX;
      y = e.touches[0].clientY;
    },
    { passive: true },
  );
  document.addEventListener(
    'touchmove',
    e => {
      if (
        !e.cancelable ||
        document.querySelector('.stage')?.hidden !== false ||
        e.target.closest?.('input, textarea, select')
      )
        return;
      const dx = e.touches[0].clientX - x,
        dy = e.touches[0].clientY - y,
        down = Math.abs(dy) >= Math.abs(dx);
      for (let el = e.target; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
        const s = getComputedStyle(el),
          over = down ? s.overflowY : s.overflowX;
        if (!/auto|scroll/.test(over)) continue;
        const at = down ? el.scrollTop : el.scrollLeft,
          room = down ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth;
        if (room > 1 && ((down ? dy : dx) > 0 ? at > 0 : at < room - 1)) return;
      }
      e.preventDefault();
    },
    { passive: false },
  );
})();
