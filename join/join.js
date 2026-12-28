// The wording arrives after the # in the link. It is someone else's text: show it, never run it.
(() => {
  // Short form: the bet's 12 characters, then the invite code's 10. Longer links already sent still work.
  const short = location.hash.slice(1).match(/^([0-9a-f]{12})([0-9a-f]{10})?$/i);
  const q = new URLSearchParams(short ? { j: short[1], c: short[2] || '' } : location.hash.slice(1));
  const bet = (q.get('j') || '').toUpperCase(),
    isBet = /^[0-9A-F]{12}$/.test(bet);
  if (isBet) {
    try {
      localStorage.setItem('prpht-join', bet);
    } catch {}
  } // opens that group bet after sign-in
  // Already signed in on this device: straight to the bet.
  try {
    if (isBet && localStorage.getItem('prpht-session')) return location.replace('../beta/');
  } catch {}
  const show = (id, text) => {
    if (!text) return;
    const el = document.getElementById(id);
    el.textContent = text.slice(0, 200);
    el.hidden = false;
  };
  show('wager', q.get('w'));
  show('event', q.get('e'));
  const code = (q.get('c') || '').toUpperCase();
  if (/^[0-9A-F]{10}$/.test(code)) {
    show('code', `Your invite code: ${code}`);
    try {
      localStorage.setItem('prpht-invite', code);
    } catch {} // filled in for you at sign-up
  }
  if (!q.get('w') && q.get('e')) {
    show('wager', q.get('e'));
    document.getElementById('event').hidden = true;
  }
  if (q.get('w')) document.getElementById('intro').textContent = 'A friend says:';
})();
