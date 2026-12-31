/* Beta only: what a tap or a form does in group bets, watch parties and the fixtures page, then starting it all. */
import { FLAT } from './rules.js';
import { API } from './api.js';
import { HOOKS, addActions } from './hooks.js';
import { S, isPlaced } from './state.js';
import { $, squarePhoto, takeFile } from './helpers.js';
import { REPORT, ask, messageMenu, toast } from './dialogs.js';
import { morph } from './pager.js';
import { renderAll } from './pages.js';
import { ACCOUNT, closeSheet, formSec, openSheet, renderSheet } from './sheets.js';
import { News } from './news.js';
import { Outbox } from './outbox.js';
import { useStories } from './stories.js';
import { Groups } from './server-groups.js';

export let useServerGroups, storiesHTML;
export function useGroupActions() {
  /* ---- Actions ---- */
  const bet = () => ({ p_id: +Groups.viewing });
  const money_ = async (fn, args) => {
    await Groups.rpc(fn, args);
    await Groups.refresh();
    await Groups.reload();
  };
  const chatArgs = () => ({
    p_sweep: Groups.chat.kind === 'sweep' ? +Groups.chat.id : null,
    p_party: Groups.chat.kind === 'party' ? +Groups.chat.id : null,
  });
  const actions = {
    sport: v => {
      Groups.off.has(v) ? Groups.off.delete(v) : Groups.off.add(v);
      try {
        localStorage.setItem('prpht-sports-off', JSON.stringify([...Groups.off]));
      } catch {}
      Groups.refilter();
    },
    friends: () => {
      Groups.friendsOnly = !Groups.friendsOnly;
      Groups.refilter();
    },
    calview: () => {
      Groups.calendar = !Groups.calendar;
      Groups.month = null;
      try {
        localStorage.setItem('prpht-calendar', Groups.calendar ? '1' : '');
      } catch {}
      Groups.refilter();
    },
    month: v => Groups.turnMonth(+v),
    day: v => {
      S.day = v || null;
      morph($('#p2'), HOOKS.pageFixtures());
    },
    gotit: () => {
      Groups.guide = false;
      try {
        localStorage.setItem('prpht-guide-fixtures', '1');
      } catch {}
      morph($('#p2'), HOOKS.pageFixtures());
    },
    help: () => {
      Groups.guide = true;
      S.expanded = null;
      morph($('#p2'), HOOKS.pageFixtures());
    },
    sweepon: (v, id) => {
      S.expanded = null;
      renderAll();
      openSheet('newbet');
      S.newBet.eventId = id;
      renderSheet();
    },
    copy: (v, id) => {
      const price = Groups.fixtures.find(f => f.id === id)?.prices[v];
      if (price && !isPlaced(id, v)) HOOKS.placeBet(id, { name: v, odds: price });
      if (isPlaced(id, v)) toast('Added to your bet slip');
    },
    hide: async () => {
      await Groups.rpc('set_hide_bets', { p_hide: !Groups.hideBets });
      await Groups.update();
      renderSheet();
    },
    open: (v, id) => Groups.openSweep(id),
    party: (v, id) => Groups.openParty(id),
    join: async v => {
      await money_('sweep_join', { ...bet(), p_pick: v || null });
      toast(`You're in · ${Groups.view(Groups.viewing).pick}`);
    },
    propose: async v => {
      if (
        await ask({ title: `Propose “${v}”?`, text: 'The others then agree or dispute it.', action: 'Propose result' })
      )
        await money_('sweep_propose', { ...bet(), p_answer: v });
    },
    agree: () => money_('sweep_vote', { ...bet(), p_agree: true }),
    dispute: async () => {
      if (
        await ask({
          title: 'Dispute this result?',
          text: `If enough people do, every ${FLAT} is returned.`,
          action: 'Dispute',
          destructive: true,
        })
      )
        await money_('sweep_vote', { ...bet(), p_agree: false });
    },
    cancel: async () => {
      if (
        await ask({
          title: 'Call off this group bet?',
          text: `Everyone gets their ${FLAT} back.`,
          action: 'Call it off',
          cancel: 'Keep it',
          destructive: true,
        })
      )
        await money_('sweep_cancel', bet());
    },
    ask: async v => {
      await Groups.rpc('sweep_invite', { ...bet(), p_friend: v });
      toast('Invite sent');
    },
    chat: () => {
      Groups.chat =
        S.sheet.type === 'party' ? { kind: 'party', id: Groups.partyId } : { kind: 'sweep', id: Groups.viewing };
      Groups.draft = '';
      openSheet('chat');
    },
    say: async () => {
      const text = Groups.draft.trim();
      if (!text) return;
      Groups.draft = '';
      const box = $('[data-gin=chat]');
      if (box) box.value = '';
      const place = Groups.chatPlace(),
        args = chatArgs(),
        here = () => S.sheet?.type === 'chat' && Groups.chatPlace() === place;
      Outbox.add(place, text, Groups.chatMessages(), {
        send: key => Groups.rpc('group_say', { ...args, p_body: text, p_key: key }),
        reload: async () => {
          if (here()) await refreshChat();
        },
        draw: () => {
          if (here()) renderSheet();
        },
        oops: Groups.say,
      });
    },
    more: async v => {
      const m = Groups.chatMessages().find(x => String(x.id) === v);
      if (m && (await messageMenu(m.body, m.mine))) await actions[m.mine ? 'unsay' : 'report'](v);
    },
    unsay: async v => {
      if (
        await ask({ title: 'Delete this message?', text: 'It goes for everyone.', action: 'Delete', destructive: true })
      ) {
        await Groups.rpc('group_unsay', { p_message: +v });
        await refreshChat();
      }
    },
    report: async v => {
      const why = await ask(REPORT);
      if (why) {
        await Groups.rpc('group_report', { p_message: +v, p_reason: why });
        toast('Reported');
      }
    },
    organise: (v, id) => Groups.startForm(id),
    newevent: day => Groups.startForm(null, day),
    place: v => {
      Groups.partyForm.online = v === 'online';
      Groups.partyForm.venue = '';
      renderSheet();
    },
    pickguest: v => {
      Groups.partyForm.invited.has(v) ? Groups.partyForm.invited.delete(v) : Groups.partyForm.invited.add(v);
      renderSheet();
    },
    makeparty: () => Groups.makeParty(),
    // not waited for, so several friends can be tapped one after another
    addguest: (friend, id) => {
      const key = `${id}:${friend}`;
      if (Groups.asking.has(key)) return;
      Groups.asking.add(key);
      renderSheet();
      Groups.rpc('party_invite', { p_id: +id, p_friend: friend })
        .then(() => Groups.loadParty(id))
        .catch(Groups.say)
        .finally(() => {
          Groups.asking.delete(key);
          if (S.sheet?.type === 'party') renderSheet();
        });
    },
    going: async (v, id) => {
      const p = Groups.parties.find(x => x.id === +(id || v));
      await Groups.rpc('party_rsvp', { p_id: p.id, p_going: !p.me_going });
      await Groups.update();
      if (S.sheet?.type === 'party') await Groups.loadParty(p.id);
      Groups.redraw();
    },
    unparty: async () => {
      const own = Groups.parties.find(p => p.id === Groups.partyId)?.own;
      if (
        !(await ask({
          title: own ? 'Cancel this event?' : 'Cancel this watch party?',
          action: own ? 'Cancel the event' : 'Cancel the party',
          cancel: 'Keep it',
          destructive: true,
        }))
      )
        return;
      await Groups.rpc('party_cancel', { p_id: Groups.partyId });
      closeSheet();
      Groups.partyId = null;
      await Groups.update();
      Groups.redraw();
    },
  };
  async function refreshChat() {
    if (Groups.chat.kind === 'sweep') await Groups.loadSweep(Groups.chat.id);
    else await Groups.loadParty(Groups.chat.id);
    renderSheet();
  }

  const running = new Set(); // a double tap must not send twice
  const stories = useStories({
    actions,
    friends: () => Groups.friends(),
    fixtures: () => Groups.fixtures,
    friendBets: () => Groups.friendBets,
    parties: () => Groups.parties,
    views: () => Groups.views,
    uid: () => Groups.uid,
    openSweep: Groups.openSweep,
    openParty: Groups.openParty,
  });
  storiesHTML = stories.html;
  addActions('group', actions, async (name, { v, id }) => {
    if (running.has(name)) return;
    running.add(name);
    try {
      await actions[name](v, id);
    } catch (err) {
      Groups.say(err);
    }
    running.delete(name);
  });
  document.addEventListener('input', e => {
    const k = e.target.dataset.gin;
    if (k === 'chat') Groups.draft = e.target.value;
    if (Groups.partyForm && ['title', 'when', 'venue'].includes(k)) Groups.partyForm[k] = e.target.value;
    if (Groups.partyForm && k === 'event') {
      Groups.partyForm.event = e.target.value || null;
      renderSheet();
    }
    if (['eventId', 'pick'].includes(e.target.dataset.in) && S.newBet) renderSheet();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches?.('[data-gin=chat]')) {
      e.preventDefault();
      $('[data-act="group.say"]')?.click();
    }
  });
  document.addEventListener('change', async e => {
    const target = e.target.dataset.eventphoto,
      file = target && takeFile(e.target);
    if (!file) return;
    S.fault = '';
    try {
      const blob = await squarePhoto(file);
      // chosen on a form that is not saved yet: 'new' is an event, 'newbet' a group bet
      const form = target === 'new' ? Groups.partyForm : target === 'newbet' ? S.newBet : null;
      if (form) {
        Object.assign(form, { blob, path: null, preview: URL.createObjectURL(blob) });
        renderSheet();
      } else if (target.startsWith('sweep-')) {
        const id = +target.slice(6);
        await Groups.rpc('sweep_photo', { p_id: id, p_photo: await Groups.uploadPic(blob) });
        await Groups.update();
        await Groups.loadSweep(id);
        Groups.redraw();
        toast('Photo saved');
      } else {
        await Groups.rpc('party_photo', { p_id: +target, p_photo: await Groups.uploadPic(blob) });
        await Groups.update();
        await Groups.loadParty(+target);
        Groups.redraw();
        toast('Photo saved');
      }
    } catch (err) {
      Groups.say(err);
    }
  });
  document.addEventListener('change', e => {
    if (e.target.matches('[data-video]') && e.target.files[0] && S.newBet) {
      S.newBet.file = e.target.files[0];
      S.newBet.path = null;
    }
  });

  /* Arriving from a WhatsApp or text link */
  async function followLink() {
    let code;
    try {
      code = localStorage.getItem('prpht-join');
    } catch {}
    if (!code) return;
    try {
      const id = await Groups.rpc('sweep_open', { p_code: code });
      await Groups.openSweep(id);
      Groups.redraw();
    } catch (e) {
      if (e instanceof TypeError) return;
      Groups.say(e);
    }
    try {
      localStorage.removeItem('prpht-join');
    } catch {}
  }

  useServerGroups = (rpc_, get_, refresh_) => {
    Groups.rpc = rpc_;
    Groups.get = get_;
    Groups.refresh = refresh_;
    S.sweeps = [];
    S.parties = {};
    // one page is open: keep that one fresh. Otherwise all of them, more slowly
    const onSweep = () => S.sheet?.type === 'sweep' || (S.sheet?.type === 'chat' && Groups.chat.kind === 'sweep');
    const onChat = () => S.sheet?.type === 'chat' && Groups.chat.kind === 'party';
    const all = () => (Groups.busy || onSweep() || onChat() ? 0 : 16000);
    News.part('friends_bets', { every: all, take: Groups.takeBets });
    News.part('stories_feed', { every: all, take: stories.take });
    News.part('my_groups', {
      every: all,
      take: Groups.takeGroups,
      after: async () => {
        await Groups.sign(); // pictures' addresses run out, so this is not only when something changed
        if (!S.sheet) Groups.redraw();
      },
    });
    News.part('sweep_view', {
      every: () => (!Groups.busy && onSweep() ? 4000 : 0),
      id: () => +(S.sheet.type === 'chat' ? Groups.chat.id : Groups.viewing),
      take: Groups.takeSweep,
      after: () => onSweep() && renderSheet(),
    });
    News.part('party_view', {
      every: () => (Groups.busy ? 0 : onChat() ? 4000 : S.sheet?.type === 'party' ? 16000 : 0),
      id: () => +(onChat() ? Groups.chat.id : Groups.partyId),
      take: Groups.takeParty,
      after: () => onChat() && renderSheet(),
    });
    return {
      friendBets: () => Groups.friendBets,
      catchUp: async () => {
        await Promise.all([Groups.loadFixtures(), Groups.update()]);
        Groups.redraw();
      },
      async start() {
        Groups.uid = await API.userId();
        ACCOUNT.push(() =>
          formSec(
            'Friends',
            `<div class="rw"><div class="grow">Show friends my bets<small>On their fixtures page, without the stake</small></div><button class="switch" role="switch" aria-checked="${!Groups.hideBets}" data-act="group.hide" aria-label="Show friends my bets"></button></div>`,
          ),
        );
        await Groups.loadFixtures();
        await Groups.update().catch(Groups.say);
        Groups.redraw();
        renderAll();
        await followLink();
      },
    };
  };

  Object.assign(Groups, { stories });
}
