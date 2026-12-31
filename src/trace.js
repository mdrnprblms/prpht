/* Leak tracing: two marks unique to the signed-in person (a signature colour bar and a
   faint pattern over the screen), and a record of use that only the database console can read. */
export const useTrace = (() => {
  const SHADES = ['#DCE8C0', '#A6BE47', '#64831C', '#2C3D0B'];
  const PATTERN = false; // the faint pattern over the screen is off for now; the bar stays
  const TILE = '..10110..0...0.1.......1.100....0.00.1...1....11....1....00.1..0'; // digits are fixed alignment cells, dots carry the mark

  /* The mark's 32 bits and an 8-bit check, so a misread is rejected rather than blamed on someone. */
  function markBits(mark) {
    const bytes = [0, 2, 4, 6].map(i => parseInt(mark.substr(i, 2), 16));
    let crc = 0;
    for (const b of bytes) {
      crc ^= b;
      for (let i = 0; i < 8; i++) crc = (crc & 128 ? (crc << 1) ^ 7 : crc << 1) & 255;
    }
    return [...bytes, crc].map(b => b.toString(2).padStart(8, '0')).join('');
  }

  let strip, veil;
  function drawMarks(mark) {
    const bits = markBits(mark);
    if (!strip) {
      // the bar: four reference shades, then the mark two bits at a time
      const shades = [0, 1, 2, 3, ...bits.match(/../g).map(p => parseInt(p, 2))];
      strip = document.createElement('div');
      strip.setAttribute('aria-hidden', 'true');
      shades.forEach(s => {
        const seg = document.createElement('i');
        seg.style.cssText = `flex:1;background:${SHADES[s]}`;
        strip.appendChild(seg);
      });
      let n = 0;
      const cells = [...TILE]
        .map((c, i) => {
          const bit = c === '.' ? bits[n++] : c;
          return `<rect x="${(i % 8) * 12}" y="${(i >> 3) * 12}" width="12" height="12" fill="${bit === '1' ? '#000' : '#fff'}"/>`;
        })
        .join('');
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" shape-rendering="crispEdges" fill-opacity=".008">${cells}</svg>`;
      veil = document.createElement('div');
      veil.setAttribute('aria-hidden', 'true');
      veil.style.cssText =
        'position:fixed;inset:0;z-index:2147483647;pointer-events:none;' +
        `background-image:url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
      if (PATTERN) document.body.appendChild(veil);
      // the bar moves into the app when the app appears
      const stage = document.querySelector('.stage');
      window.addEventListener('resize', placeStrip); // the frame's corners change with width
      if (stage) new MutationObserver(placeStrip).observe(stage, { attributes: true, attributeFilter: ['hidden'] });
    }
    placeStrip();
  }

  /* Along the very bottom: of the app, or of the window on the joining screens. */
  function placeStrip() {
    const stage = document.querySelector('.stage');
    const device = stage && !stage.hidden && document.getElementById('device');
    // the desktop frame has rounded corners, which would cut the ends off
    const inset = device ? parseFloat(getComputedStyle(device).borderBottomLeftRadius) || 0 : 0;
    strip.style.cssText =
      `display:flex;left:${inset}px;right:${inset}px;bottom:0;height:3px;pointer-events:none;z-index:2147483646;` +
      `position:${device ? 'absolute' : 'fixed'}`;
    (device || document.body).appendChild(strip);
  }

  let traced = false;
  async function useTrace(rpc) {
    if (traced) return;
    const mark = await rpc('trace', { p_what: 'open' });
    if (traced) return;
    traced = true;
    drawMarks(mark);
    const note = what => rpc('trace', { p_what: what }).catch(() => {});
    document.addEventListener(
      'click',
      e => {
        const el = e.target.closest('[data-act]');
        // recorded by its own name, for the shared actions and these three groups
        const what = el?.dataset.act.replace(/^(friends|group|foryou)\./, '');
        if (!what || what.includes('.')) return;
        note(what === 'tab' ? `page ${el.dataset.i}` : what);
      },
      true,
    );
    document.addEventListener('visibilitychange', () => note(document.hidden ? 'left' : 'returned'));

    /* A browser cannot block capture, and only tells us about these two. The warning is shown
       after the record has been written, so what it says is true. */
    const warn = async what => {
      try {
        await rpc('trace', { p_what: what });
      } catch {
        return;
      }
      if (document.getElementById('caught')) return;
      const box = document.createElement('div');
      box.id = 'caught';
      box.setAttribute('role', 'alert');
      box.textContent = "This has been logged and recorded in Prophet's leak record.";
      box.style.cssText =
        'position:fixed;left:16px;right:16px;top:40%;margin:auto;max-width:340px;padding:18px;border-radius:14px;' +
        'background:#111;color:#fff;font:600 16px/1.4 "Zalando Sans Expanded",system-ui,sans-serif;text-align:center;z-index:2147483647';
      document.body.appendChild(box);
      setTimeout(() => box.remove(), 6000);
    };
    document.addEventListener('keyup', e => {
      if (e.key === 'PrintScreen') warn('print screen key');
    });
    window.addEventListener('beforeprint', () => warn('print'));
  }
  return useTrace;
})();
