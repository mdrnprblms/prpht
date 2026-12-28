/* Leak tracing: a faint mark across every screen that is unique to the signed-in person,
   and a record of use that only the database console can read. */
let traced = false;
async function useTrace(rpc){
  if (traced) return;
  const mark = await rpc('trace', { p_what: 'open' });
  if (traced) return;
  traced = true;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="190" height="130"><text x="95" y="68" text-anchor="middle" transform="rotate(-24 95 65)" font-family="monospace" font-size="15" font-weight="bold" fill="#808080" fill-opacity=".1">${mark}</text></svg>`;
  const layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none;'
    + `background-image:url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  document.body.appendChild(layer);
  const note = what => rpc('trace', { p_what: what }).catch(() => {});
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act],[data-soc],[data-grp]');
    if (!el) return;
    const what = el.dataset.act || el.dataset.soc || el.dataset.grp;
    note(what === 'tab' ? `page ${el.dataset.i}` : what);
  }, true);
  document.addEventListener('visibilitychange', () => note(document.hidden ? 'left' : 'returned'));
}
