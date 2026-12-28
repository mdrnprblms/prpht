/* Messages show the moment they are sent. Each waits here until the server's own copy of it arrives,
   and one that fails stays, to be tried again with the same key so it can never be sent twice. */
const Outbox = (() => {
  let list = [],
    queue = Promise.resolve();
  const top = msgs => msgs.reduce((n, m) => Math.max(n, +m.id || 0), 0);
  function go(o) {
    o.failed = false;
    o.draw();
    queue = queue
      .then(() => o.send(o.key))
      .then(async () => {
        await o.reload().catch(() => {});
        list = list.filter(x => x !== o);
      })
      .catch(e => {
        o.failed = true;
        if (!(e instanceof TypeError)) o.oops(e);
      }) // no connection: the message itself says so
      .then(() => o.draw());
  }
  document.addEventListener('click', e => {
    const b = e.target.closest?.('[data-out]'),
      o = b && list.find(x => x.key === b.dataset.key);
    if (!o) return;
    if (b.dataset.out === 'again') go(o);
    else {
      list = list.filter(x => x !== o);
      o.draw();
    }
  });
  return {
    waiting: () => list.length > 0,
    add(place, text, msgs, how) {
      const o = { place, text, after: top(msgs), key: crypto.randomUUID(), ...how };
      list.push(o);
      go(o);
    },
    /* The ones the server has not shown yet, drawn as bubbles. */
    html(place, msgs) {
      const seen = new Set();
      return list
        .filter(o => o.place === place)
        .map(o => {
          const twin = msgs.find(m => m.mine && +m.id > o.after && m.body === o.text && !seen.has(m.id));
          if (twin) {
            seen.add(twin.id);
            return '';
          }
          return `<div class="bub me ${o.failed ? '' : 'going'}" data-key="o${o.key}"><div class="tcol"><div class="tb" style="background:var(--accent-bubble)">${esc(o.text)}</div>${
            o.failed
              ? `<small class="ts unsent" role="alert">Not sent <button data-out="again" data-key="${o.key}">Try again</button><button data-out="drop" data-key="${o.key}">Delete</button></small>`
              : '<small class="ts">Sending…</small>'
          }</div></div>`;
        })
        .join('');
    },
  };
})();
window.Outbox = Outbox;
