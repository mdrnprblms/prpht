/* Admin page. The database refuses these calls for anyone who is not an admin. */
(() => {
  const msg = document.getElementById('msg'), pending = document.getElementById('pending'), form = document.getElementById('add');
  const say = t => { msg.textContent = t; };
  const el = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });

  async function load(){
    const rows = await API.rpc('admin_pending');
    document.getElementById('main').hidden = false;
    pending.replaceChildren(...(rows.length ? rows.map(card) : [el('p', 'Nothing is waiting.')]));
  }
  function card(e){
    const box = el('div', ''); box.className = 'ev';
    box.append(el('b', e.match), el('small', `${e.competition} · ${new Date(e.commence_time).toLocaleString('en-GB')} · ${e.open_bets} open bets`));
    const act = (label, question, fn, args) => {
      const b = el('button', label);
      b.addEventListener('click', async () => {
        if (!confirm(question)) return;
        b.disabled = true;
        try { await API.rpc(fn, args); say('Saved.'); await load(); } catch (err){ say(err.message); b.disabled = false; }
      });
      box.append(b);
    };
    for (const s of e.selections || []) act(s + ' won', `Settle "${e.match}" with ${s} as the winner? This pays out and cannot be undone.`, 'admin_set_result', { p_event: e.id, p_winner: s });
    act('Void', `Void "${e.match}" and return all stakes? This cannot be undone.`, 'admin_void_event', { p_event: e.id });
    return box;
  }
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const f = form.elements;
    try {
      const runners = f.runners.value.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
        const i = l.lastIndexOf('='), name = l.slice(0, i).trim(), price = Number(l.slice(i + 1));
        if (i < 1 || !name || !(price > 1)) throw new Error(`Check this line: ${l}`);
        return { name, price };
      });
      await API.rpc('admin_create_event', { p_sport: f.sport.value, p_title: f.title.value, p_start: new Date(f.start.value).toISOString(), p_runners: runners });
      form.reset(); say('Event added.');
    } catch (err){ say(err.message); }
  });

  if (!API.restore()) say('Sign in on the app first, then come back.');
  else load().catch(e => say(e.message));
})();
