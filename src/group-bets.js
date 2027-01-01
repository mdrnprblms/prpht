/* Beta only: group bets on the Friends page, the group bet page, its chat, and the form for a new one. */
import { withoutLocation } from './strip-video.js';
import { pounds, FLAT } from './rules.js';
import { API } from './api.js';
import { HOOKS } from './hooks.js';
import { S } from './state.js';
import { I, KICK, esc } from './helpers.js';
import { fault, toast } from './dialogs.js';
import { avatar, initial } from './page-foryou.js';
import { renderAll } from './pages.js';
import { SHEETS, closeSheet, formSec, kv, renderSheet } from './sheets.js';
import { Outbox } from './outbox.js';
import { Groups } from './server-groups.js';
import { offerSweep } from './invites.js';
import { hostRow, idOf, whoLink } from './who.js';

export let groupsHTML, groupCard;

/* The sections of the Friends page fold away, and stay that way on this device. */
const FOLDED = 'prpht-folded';
const folds = () => new Set((localStorage.getItem(FOLDED) || '').split(',').filter(Boolean));
export const isFolded = key => folds().has(key);
export function toggleFold(key) {
  const set = folds();
  if (!set.delete(key)) set.add(key);
  localStorage.setItem(FOLDED, [...set].join());
}
/** @param {string} key @param {string} title @param {string | number} [note] shown while folded */
export const foldHead = (key, title, note = '') => {
  const shut = isFolded(key);
  return `<button class="msg-h fold" data-key="fold-${key}" data-act="friends.fold" data-id="${key}" aria-expanded="${!shut}"><small>${title}</small><span>${shut ? `<small>${note}</small>` : ''}${shut ? I.chevR : I.chevD}</span></button>`;
};
export function useGroupBets() {
  /* ---- Friends page and messages ---- */
  const stateOf = v =>
    v.status === 'settled'
      ? v.won
        ? `You won ${pounds(v.won)}`
        : `Result: ${v.answer}`
      : v.status === 'refunded'
        ? 'Called off. Stakes returned'
        : v.status === 'proposed'
          ? v.joined && !v.hosting && v.voted == null
            ? 'Your call on the result'
            : 'Waiting for agreement'
          : v.closed
            ? 'Waiting for the result'
            : v.joined
              ? 'You are in'
              : 'You are invited';
  const row = (act, id, title, sub, right, pic) =>
    `<button class="convo" data-key="g${act}${id}" data-act="group.${act}" data-id="${id}">${pic ? `<img class="evpic" src="${esc(pic)}" alt="">` : initial(title, 44)}<div class="m"><b>${esc(title)}</b><span>${esc(sub)}</span></div><small class="ter">${right}</small>${I.chevR}</button>`;
  groupsHTML = () => {
    const open = v => v.status === 'open' || v.status === 'proposed';
    const list = [...Groups.views].sort((a, b) => +open(b) - +open(a) || b.id - a.id).slice(0, 12);
    return (
      (list.length
        ? foldHead('bets', 'GROUP BETS', list.length) +
          (isFolded('bets')
            ? ''
            : list.map(v => row('open', v.id, v.name, stateOf(v), pounds(v.pot), Groups.picOf(v))).join(''))
        : '') +
      (Groups.parties.length
        ? foldHead('events', 'EVENTS', Groups.parties.length) +
          (isFolded('events')
            ? ''
            : Groups.parties
                .map(p =>
                  row(
                    'party',
                    p.id,
                    p.match,
                    [p.venue, KICK.label(p.starts)].filter(Boolean).join(' · '),
                    `${p.going.length} going`,
                    Groups.picOf(p),
                  ),
                )
                .join(''))
        : '')
    );
  };
  groupCard =
    m => `<div class="bub ${m.mine ? 'me' : ''}" data-key="m${m.id}"><div class="bb"><div class="h">${m.sweep_id ? I.trophy + 'Group bet' : I.cal + (m.body.startsWith('Event:') ? 'Event' : 'Watch party')}</div><p>${esc(m.body)}</p><div class="f">
    <button class="gb" data-act="group.${m.sweep_id ? 'open' : 'party'}" data-id="${m.sweep_id || m.party_id}">See</button></div></div></div>`;

  /* ---- The group bet page ---- */
  const action = (grp, label, value = '', cls = '') =>
    `<button class="rw ${cls}" data-act="group.${grp}" data-v="${esc(value)}"><span class="${cls ? '' : 'c-brand'}">${label}</span></button>`;
  const note = (text, cls = '') => `<div class="t13 bold rw ${cls}">${esc(text)}</div>`;

  HOOKS.sheetSweep = id => {
    const v = Groups.view(id);
    if (!v) return '';
    const status =
      v.status === 'settled'
        ? `Result: ${v.answer}`
        : v.status === 'refunded'
          ? 'Refunded'
          : v.status === 'proposed'
            ? `Proposed: ${v.answer}`
            : v.closed
              ? 'Waiting for the result'
              : 'Open';
    let answers;
    if (!v.joined && !v.closed)
      answers = formSec(
        `Pick to join · ${FLAT}`,
        v.answers
          .map(
            a =>
              `<button class="rw" data-act="group.join" data-v="${esc(a)}"><span>${esc(a)}</span><span class="grow"></span><span class="ter">${I.tap}</span></button>`,
          )
          .join('') + action('join', `Join · ${FLAT}, draw my pick`),
        `Your ${FLAT} goes into the pot. Correct picks share it.`,
      );
    else if (v.status === 'settled')
      answers = formSec(
        '',
        note(v.won ? `You won ${pounds(v.won)}` : `The result was ${v.answer}`, v.won ? 'good' : ''),
      );
    else if (v.status === 'refunded')
      answers = formSec('', note(v.joined ? `Called off. Your ${FLAT} came back.` : 'Called off.'));
    else if (v.status === 'proposed')
      answers = formSec(
        'Result',
        note(`The host says: ${v.answer}`) +
          (v.joined && !v.hosting && v.voted == null
            ? action('agree', 'Agree') + action('dispute', 'Dispute', '', 'destr')
            : note(v.voted == null ? 'Waiting for the others to agree' : `You ${v.voted ? 'agreed' : 'disputed'}`)),
        `Most of the others must agree by ${new Date(v.decide_by).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}, or every ${FLAT} is returned.`,
      );
    else if (v.joined) answers = formSec('', note(`Your pick: ${v.pick}`, 'good'));
    else answers = formSec('', note('Entries have closed'));
    const propose =
      v.custom && v.hosting && v.status === 'open' && v.entrants.length > 1
        ? formSec(
            'What happened?',
            v.answers.map(a => action('propose', esc(a), a)).join(''),
            'The others then agree or dispute it.',
          )
        : '';
    const inIt = new Set(v.entrants.map(e => e.id));
    const askable = v.joined && !v.closed ? Groups.friends().filter(f => !inIt.has(f.id)) : [];
    const ask = askable.length
      ? formSec(
          'Invite friends on prpht',
          askable
            .map(
              f =>
                `<button class="rw" data-act="group.ask" data-v="${f.id}">${avatar(f.name, 28)}<span class="grow">${esc(f.name)}</span><span class="c-brand">Invite</span></button>`,
            )
            .join(''),
        )
      : '';
    const clip = v.clip && Groups.clips.get(v.clip);
    return (
      formSec(
        'Details',
        kv('Question', v.question) +
          hostRow(v.hosting ? 'You' : v.host, v.entrants) +
          kv('Pot', pounds(v.pot)) +
          kv('Status', status) +
          (v.starts ? kv('Entries close', KICK.label(v.starts)) : ''),
        `Every ${FLAT} goes into the pot and the pot is shared by whoever picked the result. prpht takes nothing. If nobody is right, everyone is refunded.`,
      ) +
      (clip
        ? formSec(
            'Clip',
            `<video class="clip" src="${esc(clip)}" controls playsinline preload="metadata"></video>`,
            'Seen only by people in this bet. Deleted after 30 days.',
          )
        : '') +
      answers +
      propose +
      formSec(
        `Entrants (${v.entrants.length})`,
        v.entrants
          .map(
            e =>
              `<div class="rw">${whoLink(e.id, `${avatar(e.name, 28)}<span class="grow">${esc(e.id === Groups.uid ? 'You' : e.name)}</span>`, e.id === Groups.uid ? 'You' : e.name)}<span class="t13 val">${esc(e.pick)}${e.won ? ' · ' + pounds(e.won) : e.confirmed === true ? ' · agreed' : e.confirmed === false ? ' · disputed' : ''}</span></div>`,
          )
          .join(''),
      ) +
      sweepPhoto(v) +
      (v.joined
        ? formSec(
            '',
            action('storysweep', 'Add to your story', v.id) +
              action('chat', `Group chat${v.chat.length ? ` (${v.chat.length})` : ''}`),
          )
        : '') +
      ask +
      (v.hosting && v.status === 'open' && !v.closed
        ? formSec('', action('cancel', 'Call it off and refund everyone', '', 'destr'))
        : '')
    );
  };
  /* The host's picture for the bet; it is its face on the Friends page. */
  const sweepPhoto = v =>
    v.hosting
      ? formSec('Photo', Groups.photoRow(Groups.picOf(v), `sweep-${v.id}`))
      : Groups.picOf(v)
        ? formSec('Photo', `<img class="evphoto" src="${esc(Groups.picOf(v))}" alt="">`)
        : '';
  SHEETS.sweep = {
    title: 'Group bet',
    right: 'Done',
    label: 'Group bet',
    body: () => HOOKS.sheetSweep(Groups.viewing),
  };

  /* ---- Group chat ---- */
  const chatMessages = () =>
    Groups.chat.kind === 'sweep'
      ? Groups.view(Groups.chat.id)?.chat || []
      : Groups.parties.find(p => p.id === +Groups.chat.id)?.chat || [];
  const chatPlace = () => `${Groups.chat.kind}-${Groups.chat.id}`;
  function chatBody() {
    const going = Outbox.html(chatPlace(), chatMessages());
    const list = chatMessages()
      .map(
        m => `<div class="bub ${m.mine ? 'me' : ''}" data-key="c${m.id}"><div class="tcol">${m.mine ? '' : `<small class="who">${whoLink(idOf(m.name, Groups.chat.kind === 'sweep' ? Groups.view(Groups.chat.id)?.entrants : undefined), esc(m.name), m.name)}</small>`}
      <div class="tb" ${m.deleted ? '' : 'data-hold'}>${m.deleted ? '<i class="ter">Message deleted</i>' : esc(m.body)}</div>${m.deleted ? '' : `<small class="ts"><button class="dots" data-act="group.more" data-v="${m.id}" aria-label="Message options">${I.dots}</button></small>`}</div></div>`,
      )
      .join('');
    return `<div class="gchat"><div class="p8-16"><button class="lnk" data-act="group.${Groups.chat.kind === 'sweep' ? 'open' : 'party'}" data-id="${Groups.chat.id}">Back</button></div>
      <div class="chat-list">${list + going || '<p class="t13 sec">No messages yet</p>'}</div>
      <div class="stuck composer" data-key="gcomposer"><input type="text" data-gin="chat" maxlength="500" placeholder="Message" autocomplete="off" aria-label="Message" value="${esc(Groups.draft)}"><button class="send" data-act="group.say" aria-label="Send">${I.up}</button></div></div>`;
  }
  SHEETS.chat = { title: 'Group chat', right: 'Done', label: 'Group chat', body: chatBody };

  /* ---- New group bet ---- */
  function newBody() {
    const n = S.newBet;
    n.key ||= crypto.randomUUID();
    n.pick ??= '';
    n.eventId ||= Groups.fixtures[0]?.id || '';
    const ev = Groups.fixtures.find(f => f.id === n.eventId);
    const answers = n.custom ? n.responses : ev?.answers || [];
    const q = n.custom
      ? `<div class="rw"><input type="text" data-in="question" maxlength="200" placeholder="Your question" value="${esc(n.question)}" autocomplete="off"></div>
         <div class="rw"><input type="text" data-in="draftResp" maxlength="60" placeholder="Answer option" value="${esc(n.draftResp)}" autocomplete="off"><button class="lnk" data-act="addresp">Add</button></div>
         ${n.responses.length ? `<div class="chips">${n.responses.map((r, i) => `<span class="ch"><span>${esc(r)}</span><button data-act="rmresp" data-i="${i}" aria-label="Remove ${esc(r)}">${I.x}</button></span>`).join('')}</div>` : ''}`
      : ev
        ? `<label class="rw pick"><span>Event</span><span class="grow"></span><span class="val">${esc(ev.match)}</span>${I.updown}<select data-in="eventId" aria-label="Event">${Groups.fixtures.map(f => `<option value="${esc(f.id)}" ${f.id === n.eventId ? 'selected' : ''}>${esc(f.match)} · ${esc(KICK.label(f.time))}</option>`).join('')}</select></label>`
        : `<div class="t13 rw ter">No upcoming fixtures. Ask your own question.</div>`;
    const mine = answers.includes(n.pick) ? n.pick : '';
    const pick = answers.length
      ? `<label class="rw pick"><span>Your pick</span><span class="grow"></span><span class="val">${esc(mine || 'Draw it for me')}</span>${I.updown}<select data-in="pick" aria-label="Your pick"><option value="">Draw it for me</option>${answers.map(a => `<option ${a === mine ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select></label>`
      : '';
    const video = n.video
      ? `<div class="rw"><video class="thumb" src="${n.video.url}#t=0.1" muted preload="metadata"></video><div class="grow"><b class="t14">Video attached</b><small>${esc(n.video.name)}</small></div><button class="t20 ter" data-act="rmvideo" aria-label="Remove video">${I.xfill}</button></div>`
      : `<label class="rw pick"><span class="c-brand t20">${I.video}</span><span>Attach video</span><input type="file" accept="video/mp4,video/quicktime,video/webm" data-video aria-label="Attach video"></label>`;
    const invite =
      Groups.friends()
        .map(
          f =>
            `<button class="rw" data-act="invite" data-who="${f.id}" aria-pressed="${n.invited.has(f.id)}">${avatar(f.name, 30)}<span class="grow">${esc(f.name)}</span><span class="tick ${n.invited.has(f.id) ? 'on' : ''}">${n.invited.has(f.id) ? I.chkfill : I.circle}</span></button>`,
        )
        .join('') +
      `<div class="rw"><input type="tel" data-in="draftPhone" placeholder="+44 phone number" value="${esc(n.draftPhone)}" inputmode="tel" autocomplete="off"><button class="lnk" data-act="addphone">Add</button></div>` +
      (n.phoneErr ? `<div class="t12 rw bad" role="alert">${esc(n.phoneErr)}</div>` : '') +
      n.phones
        .map(
          (p, i) =>
            `<div class="t13 rw">${I.phone}<span class="grow">${esc(p.display)}</span><button data-act="rmphone" data-i="${i}" class="t20 ter" aria-label="Remove ${esc(p.display)}">${I.xfill}</button></div>`,
        )
        .join('');
    return (
      formSec(
        'Name',
        `<div class="rw"><input type="text" data-in="name" maxlength="60" placeholder="e.g. Office sweep" value="${esc(n.name)}" autocomplete="off"></div>`,
      ) +
      formSec(
        'Question',
        `<div class="rw"><div class="grow">Custom question<small>Ask your own instead of picking a fixture</small></div><button class="switch" role="switch" aria-checked="${n.custom}" data-act="custom" aria-label="Custom question"></button></div>${q}${pick}`,
        n.custom
          ? `You say what happened and the others agree. Without agreement in 48 hours, every ${FLAT} is returned.`
          : 'Settled automatically from the result.',
      ) +
      formSec('Photo', Groups.photoRow(n.preview, 'newbet'), 'Shown on the Friends page to the people in the bet.') +
      formSec('Clip', video, 'Up to 25 MB. Seen only by people in this bet. Deleted after 30 days.') +
      formSec('Invite friends', invite, 'Numbers get a WhatsApp or text from your own phone once the bet is made.') +
      formSec(
        '',
        `<button class="rw cta" data-act="create" ${Groups.busy ? 'disabled' : ''}>${Groups.busy ? 'Creating…' : `Create group bet · ${FLAT}`}</button>`,
        `${FLAT} flat entry · the pot goes to the winners · 0% fees.`,
      )
    );
  }
  SHEETS.newbet.body = newBody;

  async function create() {
    const n = S.newBet,
      custom = n.custom;
    if (custom && !n.question.trim()) return fault('Write your question first');
    if (custom && n.responses.length < 2) return fault('Add at least two answers');
    if (!custom && !n.eventId) return fault('No fixture to bet on');
    const file = n.video && n.file;
    if (file && file.size > 25 * 1024 * 1024) return fault('That video is over 25 MB');
    Groups.busy = true;
    renderSheet();
    try {
      if (file && !n.path) {
        const path = `${Groups.uid}/${crypto.randomUUID()}.${file.type === 'video/webm' ? 'webm' : file.type === 'video/quicktime' ? 'mov' : 'mp4'}`;
        await API.upload(path, await withoutLocation(file));
        n.path = path;
      }
      const answers = custom ? n.responses : Groups.fixtures.find(f => f.id === n.eventId)?.answers || [];
      const id = await Groups.rpc('sweep_create', {
        p_name: n.name,
        p_event: custom ? null : n.eventId,
        p_question: custom ? n.question : null,
        p_answers: custom ? n.responses : null,
        p_pick: answers.includes(n.pick) ? n.pick : null,
        p_video: file ? n.path : null,
        p_key: n.key,
      });
      // the bet is made by now, so a picture that will not go up is only reported
      if (n.blob)
        await Groups.uploadPic(n.blob)
          .then(path => Groups.rpc('sweep_photo', { p_id: id, p_photo: path }))
          .catch(Groups.say);
      const phones = n.phones.slice(),
        invited = [...n.invited];
      S.newBet = null;
      for (const f of invited) await Groups.rpc('sweep_invite', { p_id: id, p_friend: f }).catch(Groups.say);
      Groups.viewing = String(id);
      await Groups.loadSweep(Groups.viewing);
      await Groups.refresh();
      closeSheet();
      renderAll();
      toast('Group bet created');
      offerSweep(Groups.viewing, phones);
    } catch (e) {
      Groups.busy = false;
      return Groups.say(e);
    }
    Groups.busy = false;
    renderSheet();
  }
  HOOKS.createGroupBet = () => {
    if (!Groups.busy) create();
    return false;
  }; // the form stays until the server has it

  Object.assign(Groups, { action, chatMessages, chatPlace });
}
