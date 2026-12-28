// The wording arrives after the # in the link. It is someone else's text: show it, never run it.
(() => {
  const q = new URLSearchParams(location.hash.slice(1));
  const show = (id, text) => { if (!text) return; const el = document.getElementById(id); el.textContent = text.slice(0, 200); el.hidden = false; };
  show('wager', q.get('w'));
  show('event', q.get('e'));
  const code = (q.get('c') || '').toUpperCase();
  if (/^[0-9A-F]{10}$/.test(code)){
    show('code', `Your invite code: ${code}`);
    try { localStorage.setItem('prpht-invite', code); } catch {}   // filled in for you at sign-up
  }
  const bet = (q.get('j') || '').toUpperCase();
  if (/^[0-9A-F]{12}$/.test(bet)){ try { localStorage.setItem('prpht-join', bet); } catch {} }   // opens that group bet after sign-in
  if (q.get('w')) document.getElementById('intro').textContent = 'A friend says:';
})();
