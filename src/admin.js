/* Admin page. The database refuses these calls for anyone who is not an admin. */
import { API } from './api.js';

(() => {
  const msg = document.getElementById('msg'),
    pending = document.getElementById('pending'),
    form = document.getElementById('add');
  const say = t => {
    msg.textContent = t;
  };
  const el = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });

  /* Two-factor sign-in: asked for once a factor exists, offered until then. */
  const second = document.getElementById('two-factor'),
    offer = document.getElementById('offer');
  let factor = null;
  const auth = async (path, body) => API.call('/auth/v1/factors' + path, body, await API.token());
  async function open() {
    const two = await API.rpc('admin_two_factor');
    if (two?.factor && !two.passed) {
      factor = two.factor;
      second.hidden = false;
      return;
    }
    offer.hidden = !two || !!two.factor;
    await load();
  }
  offer.querySelector('button').addEventListener('click', async () => {
    try {
      // a new name each time, as an earlier attempt that was not finished keeps its own
      const made = await auth('', { factor_type: 'totp', friendly_name: 'prpht admin ' + Date.now() });
      factor = made.id;
      /** @type {HTMLImageElement} */ (document.getElementById('qr')).src = made.totp.qr_code;
      document.getElementById('secret').textContent = made.totp.secret;
      document.getElementById('enrol').hidden = false;
      second.hidden = false;
      document.getElementById('main').hidden = true;
    } catch (err) {
      say(err.message);
    }
  });
  second.addEventListener('submit', async e => {
    e.preventDefault();
    try {
      const challenge = await auth(`/${factor}/challenge`, {});
      API.save(
        await auth(`/${factor}/verify`, { challenge_id: challenge.id, code: second.elements.code.value.trim() }),
      );
      second.hidden = true;
      second.reset();
      say('');
      await open();
    } catch (err) {
      say(err.message);
      second.reset();
    }
  });

  async function load() {
    const rows = await API.rpc('admin_pending');
    document.getElementById('main').hidden = false;
    pending.replaceChildren(...(rows.length ? rows.map(card) : [el('p', 'Nothing is waiting.')]));
    const reports = await API.rpc('admin_reports');
    document
      .getElementById('reports')
      .replaceChildren(...(reports.length ? reports.map(report) : [el('p', 'No open reports.')]));
    const current = await API.rpc('current_nda'),
      signed = await API.rpc('admin_signatures');
    if (current) document.querySelector('#nda textarea').value = current.body;
    document
      .getElementById('signatures')
      .replaceChildren(
        ...(signed.length
          ? signed.map(s =>
              el(
                'p',
                `${s.full_name} · ${s.email} · version ${s.version} · ${new Date(s.signed_at).toLocaleString('en-GB')}`,
              ),
            )
          : [el('p', 'Nobody has signed yet.')]),
      );
  }
  function card(e) {
    const box = el('div', '');
    box.className = 'ev';
    box.append(
      el('b', e.match),
      el('small', `${e.competition} · ${new Date(e.commence_time).toLocaleString('en-GB')} · ${e.open_bets} open bets`),
    );
    const act = (label, question, fn, args) => {
      const b = el('button', label);
      b.addEventListener('click', async () => {
        if (!confirm(question)) return;
        b.disabled = true;
        try {
          await API.rpc(fn, args);
          say('Saved.');
          await load();
        } catch (err) {
          say(err.message);
          b.disabled = false;
        }
      });
      box.append(b);
    };
    for (const s of e.selections || [])
      act(
        s + ' won',
        `Settle "${e.match}" with ${s} as the winner? This pays out and cannot be undone.`,
        'admin_set_result',
        { p_event: e.id, p_winner: s },
      );
    act('Void', `Void "${e.match}" and return all stakes? This cannot be undone.`, 'admin_void_event', {
      p_event: e.id,
    });
    return box;
  }
  function report(r) {
    const box = el('div', '');
    box.className = 'ev';
    box.append(
      el('b', `${r.reporter || 'deleted'} reported ${r.reported || 'deleted'}`),
      el('small', new Date(r.created_at).toLocaleString('en-GB')),
      el('p', r.reason),
    );
    if (r.quoted) box.append(el('p', `Message: "${r.quoted}"`));
    for (const [label, suspend] of [
      ['Dismiss', false],
      ['Suspend the player', true],
    ]) {
      const b = el('button', label);
      b.addEventListener('click', async () => {
        if (suspend && !confirm(`Suspend ${r.reported}?`)) return;
        try {
          await API.rpc('admin_resolve_report', { p_id: r.id, p_suspend: suspend });
          say('Saved.');
          await load();
        } catch (err) {
          say(err.message);
        }
      });
      box.append(b);
    }
    return box;
  }
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const f = form.elements;
    try {
      const runners = f.runners.value
        .split('\n')
        .map(l => l.trim())
        .filter(Boolean)
        .map(l => {
          const i = l.lastIndexOf('='),
            name = l.slice(0, i).trim(),
            price = Number(l.slice(i + 1));
          if (i < 1 || !name || !(price > 1)) throw new Error(`Check this line: ${l}`);
          return { name, price };
        });
      await API.rpc('admin_create_event', {
        p_sport: f.sport.value,
        p_title: f.title.value,
        p_start: new Date(f.start.value).toISOString(),
        p_runners: runners,
      });
      form.reset();
      say('Event added.');
    } catch (err) {
      say(err.message);
    }
  });

  document.getElementById('nda').addEventListener('submit', async ev => {
    ev.preventDefault();
    if (!confirm('Publish this wording? New joiners must sign it before their invite code works.')) return;
    try {
      await API.rpc('admin_publish_nda', { p_body: ev.target.elements.body.value });
      say('Agreement published.');
      await load();
    } catch (err) {
      say(err.message);
    }
  });

  if (!API.restore()) say('Sign in on the app first, then come back.');
  else open().catch(e => say(e.message));
})();
