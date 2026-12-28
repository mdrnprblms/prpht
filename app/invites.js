/* WhatsApp and text invites for group bets and sweeps. Messages go from the sender's own phone:
   the app only opens WhatsApp or Messages with the words filled in. Loaded after main.js. */
let setInviteCode, offerSweep;
(() => {
  const drafts = new Map(); // wording the sender has changed, by template and sweep id
  let template = 'question'; // or 'wager'
  let justMade = null,
    justPhones = [],
    code = null;
  // The beta passes in the sender's code; the demo has none.
  setInviteCode = c => {
    code = c;
  };
  // The beta creates group bets on the server, so it says when there is one to send.
  offerSweep = (id, phones) => {
    justMade = id;
    justPhones = phones;
    setTimeout(() => {
      if (!S.sheet) openSheet('invite');
    }, 450);
  };

  function wagerLine(s) {
    const pick = s.entrants.find(e => e.who === 'You')?.pick;
    if (s.custom) return pick ? `I say “${pick}” to “${s.event}”.` : `I wager I know the answer to this: ${s.event}`;
    if (!pick) return `I wager I can call ${s.event} better than you.`;
    return pick === 'Draw' ? `I wager that ${s.event} ends in a draw.` : `I wager that ${pick} wins ${s.event}.`;
  }
  const line = s => drafts.get(template + s.id) ?? (template === 'question' ? s.event : wagerLine(s));

  // Everything sits after the #, so the wording is never sent to the web server.
  // The invite code and the bet travel inside the link: a new friend signs up and signs the NDA, a member goes straight in.
  // A saved group bet needs only its own code and the invite code, run together, so the link stays short.
  // The demo has neither, so its link carries the words.
  const joinLink = (s, wager) =>
    new URL('../join/', location.href).href +
    '#' +
    (s.code
      ? s.code + (code || '')
      : new URLSearchParams({ ...(wager && { w: wager }), e: s.event, ...(code && { c: code }) }));
  // The title in bold (WhatsApp reads *stars* as bold; texts have no bold), a gap, the dare, then the link.
  function message(s, kind = 'wa') {
    const words = line(s).replace(/\*/g, '').trim() || s.event;
    const title = kind === 'wa' ? `*${words}*` : words;
    return `${title}\n\nPut your money where your mouth is. Bet on this in a group bet.\n${joinLink(s, template === 'wager' ? words : '')}`;
  }

  // number: digits with country code, or empty to choose the person in the other app
  const whatsapp = (text, number = '') => `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
  const sms = (text, number = '') => `sms:${number ? '+' + number : ''}?&body=${encodeURIComponent(text)}`;

  function links(s, number = '', label = '') {
    const row = (kind, href, words) =>
      `<a class="rw inv" data-kind="${kind}" data-n="${number}" href="${esc(href)}"${kind === 'wa' ? ' target="_blank" rel="noopener"' : ''}><span>${words}</span></a>`;
    return (
      row('wa', whatsapp(message(s, 'wa'), number), label ? `WhatsApp ${esc(label)}` : 'Send by WhatsApp') +
      row('sms', sms(message(s, 'sms'), number), label ? `Text ${esc(label)}` : 'Send by text')
    );
  }

  function section(s, phones = []) {
    if (s.status === 'drawn' || s.noShare) return '';
    const words = `<div class="rw"><textarea data-wager="${esc(s.id)}" rows="2" style="field-sizing:content" maxlength="200" aria-label="Message headline">${esc(line(s))}</textarea></div>`;
    const pick = `<div class="rw"><div class="seg" role="radiogroup" aria-label="Message template">${[
      ['question', 'The question'],
      ['wager', 'Your wager'],
    ]
      .map(
        ([v, label]) => `<button role="radio" aria-checked="${template === v}" data-template="${v}">${label}</button>`,
      )
      .join('')}</div></div>`;
    const numbers = phones.map(p => links(s, p.key, p.display)).join('');
    return `<div data-invite-for="${esc(s.id)}">${formSec(
      'Invite a friend',
      pick +
        words +
        numbers +
        links(s) +
        `<button class="rw inv" data-copy="${esc(s.id)}"><span>Copy message</span></button>`,
      'Sent from your own phone, with a link to join. prpht does not send or keep the message.',
    )}</div>`;
  }

  const sweep = id => S.sweeps.find(x => x.id === id);

  const baseSweep = sheetSweep;
  sheetSweep = id => {
    const s = sweep(id);
    return baseSweep(id) + (s ? section(s) : '');
  };

  // Straight after creating a group bet, offer to send it, including to any numbers just added.
  SHEETS.invite = {
    title: 'Send the invite',
    right: 'Done',
    label: 'Send the invite',
    body: () => (sweep(justMade) ? section(sweep(justMade), justPhones) : ''),
  };
  const baseCreate = createGroupBet;
  createGroupBet = () => {
    const phones = S.newBet.phones.slice();
    if (!baseCreate()) return false;
    justMade = S.sweeps[0].id;
    justPhones = phones;
    setTimeout(() => {
      if (!S.sheet) openSheet('invite');
    }, 450); // once the form has slid away
    return true;
  };

  document.addEventListener('input', e => {
    const box = e.target.closest?.('[data-wager]');
    if (!box) return;
    const s = sweep(box.dataset.wager);
    if (!s) return;
    drafts.set(template + s.id, box.value);
    box
      .closest('[data-invite-for]')
      .querySelectorAll('a[data-kind]')
      .forEach(a => (a.href = (a.dataset.kind === 'wa' ? whatsapp : sms)(message(s, a.dataset.kind), a.dataset.n)));
  });
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-template]');
    if (t) {
      template = t.dataset.template;
      return renderSheet();
    }
    const b = e.target.closest('[data-copy]');
    if (!b) return;
    const s = sweep(b.dataset.copy);
    if (!s) return;
    navigator.clipboard.writeText(message(s)).then(
      () => toast('Message copied'),
      () => toast('Could not copy'),
    );
  });

  const style = document.createElement('style');
  style.textContent = `.rw textarea{flex:1;min-width:0;border:0;background:transparent;outline:0;resize:none;font:inherit;font-size:.9412rem;color:inherit;padding:0}
    a.rw.inv{text-decoration:none}.rw.inv>span{color:var(--brand-text)}`;
  document.head.appendChild(style);
})();
