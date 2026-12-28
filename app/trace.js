/* Leak tracing: a record of use that only the database console can read. */
let traced = false;
async function useTrace(rpc){
  if (traced) return;
  await rpc('trace', { p_what: 'open' });
  if (traced) return;
  traced = true;
  const note = what => rpc('trace', { p_what: what }).catch(() => {});
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act],[data-soc],[data-grp],[data-fy]');
    if (!el) return;
    const what = el.dataset.act || el.dataset.soc || el.dataset.grp || el.dataset.fy;
    note(what === 'tab' ? `page ${el.dataset.i}` : what);
  }, true);
  document.addEventListener('visibilitychange', () => note(document.hidden ? 'left' : 'returned'));
}
