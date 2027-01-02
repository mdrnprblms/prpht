/* Beta only: the five games ask the server what happened instead of deciding it here.
   games.js still draws them; this replaces the methods that used to deal, spin and pay.
   Head to head is separate and stays as it is until it becomes real multiplayer. */
import { ROULETTE_BETS, SUITS, handScore, pence, pocketColour, wheelSpin, STAKE } from './rules.js';
import { API } from './api.js';
import { S } from './state.js';
import { gameOnScreen } from './page-foryou.js';
import { gamesChanged } from './pages.js';
import {
  DEAL,
  TURN,
  Bank,
  Blackjack,
  Coin,
  Crash,
  Farkle,
  NO_FUNDS,
  OUTCOMES,
  Roulette,
  boxTotal,
  cap,
  drawCurves,
  renderGames,
  sleep,
  x2,
} from './games.js';

export function useServerGames(rpc) {
  const SUIT = c => SUITS[Math.floor(c / 13)];
  const card = c => ({ rank: (c % 13) + 1, suit: SUIT(c) });
  const HIDDEN = { rank: 1, suit: 'spades' }; // the face-down card is not sent until the end
  const commitment = v => ({ round: String(v.round).padStart(6, '0'), seed: v.hash });
  const say = e => API.why(e);
  const send = API.sure;
  const broke = e => API.why(e, NO_FUNDS);
  const balance = pennies => {
    S.balance = pennies / 100;
  };

  /* ---- Coin flip and roulette ---- */
  Coin.flip = async function () {
    if (this.busy) return;
    if (!Bank.can()) {
      this.note = NO_FUNDS;
      return gamesChanged();
    }
    this.note = null;
    this.result = null;
    this.show = false;
    this.phase = 'committing';
    this.table?.toss();
    gamesChanged();
    let v;
    try {
      v = await send('play_coin', { p_call: this.call, p_key: crypto.randomUUID() });
    } catch (e) {
      this.phase = 'idle';
      this.table?.drop();
      this.note = broke(e);
      return gamesChanged();
    }
    balance(v.balance - v.payout);
    this.commitment = commitment(v);
    this.phase = 'flipping';
    const target = this.rot + 5 * 360,
      want = v.landed === 'heads' ? 0 : 180;
    this.rot = target + ((((want - target) % 360) + 360) % 360);
    gamesChanged();
    await (this.table ? this.table.land(v.landed) : sleep(1900));
    balance(v.balance);
    const payout = v.payout / 100,
      won = payout > 0;
    Bank.record('Coin Flip', `Called ${cap(v.call)} · landed ${cap(v.landed)}`, STAKE, payout, 1.96);
    this.result = { won, payout, landed: v.landed, call: v.call };
    this.phase = 'settled';
    this.show = true;
    gamesChanged();
  };

  Roulette.spin = async function () {
    if (this.busy) return;
    if (!Bank.can()) {
      this.note = NO_FUNDS;
      return gamesChanged();
    }
    this.note = null;
    this.result = null;
    this.show = false;
    this.phase = 'committing';
    gamesChanged();
    let v;
    try {
      v = await send('play_roulette', { p_bet: this.bet, p_key: crypto.randomUUID() });
    } catch (e) {
      this.phase = 'idle';
      this.note = broke(e);
      return gamesChanged();
    }
    balance(v.balance - v.payout);
    this.commitment = commitment(v);
    this.phase = 'spinning';
    Object.assign(this, wheelSpin(this.rot, this.ball, v.pocket));
    gamesChanged();
    await sleep(3400);
    balance(v.balance);
    const bet = ROULETTE_BETS[v.bet],
      payout = v.payout / 100,
      won = payout > 0;
    Bank.record('Roulette', `${bet.label} · landed ${v.pocket} ${pocketColour(v.pocket)}`, STAKE, payout, bet.mult);
    this.history.unshift(v.pocket);
    if (this.history.length > 8) this.history.pop();
    this.result = { won, payout, pocket: v.pocket, bet: v.bet };
    this.phase = 'settled';
    this.show = true;
    gamesChanged();
  };

  /* ---- Multiplier: the server holds the crash point; we ask a few times a second ---- */
  let poll = 0;
  const stopRound = () => {
    clearInterval(poll);
    cancelAnimationFrame(Crash.raf);
  };
  function landed(v) {
    if (Crash.phase !== 'running') return;
    stopRound();
    Crash.cashing = false;
    Crash.round.crashPoint = Number(v.crash_point);
    balance(v.balance);
    if (v.payout > 0) {
      Crash.mult = Number(v.cashed);
      Crash.lastPayout = v.payout / 100;
      Crash.phase = 'cashed';
      Bank.record('Multiplier', `Cashed out at ${x2(Crash.mult)}`, STAKE, Crash.lastPayout, Crash.mult);
      Crash.push();
      gamesChanged();
    } else {
      Crash.mult = Crash.round.crashPoint;
      Crash.samples = Crash.samples.filter(s => s[1] <= Crash.mult);
      Crash.crash();
    }
  }
  Crash.commit = async function () {
    if (!Bank.can()) {
      this.note = NO_FUNDS;
      return gamesChanged();
    }
    this.note = null;
    this.lastPayout = null;
    this.mult = 1;
    this.samples = [[0, 1]];
    this.interval = 1 / 30;
    this.cashing = false;
    this.phase = 'arming';
    gamesChanged();
    let v;
    try {
      v = await send('crash_start', { p_key: crypto.randomUUID() });
    } catch (e) {
      this.phase = 'idle';
      this.note = broke(e);
      return gamesChanged();
    }
    balance(v.balance);
    this.round = { id: v.round, crashPoint: null };
    this.commitment = commitment(v);
    this.phase = 'running';
    this.lastSample = -1;
    this.start = performance.now();
    gamesChanged();
    if (!gameOnScreen('multiplier')) return this.suspend();
    const tick = now => {
      if (this.phase !== 'running' || this.cashing) return;
      const t = Math.max(0, (now - this.start) / 1000),
        value = Math.min(10, Math.exp(0.1733 * t));
      if (Math.floor(value * 100) !== Math.floor(this.mult * 100)) {
        this.mult = value;
        renderGames('multiplier');
      }
      this.sample(t, value, false);
      drawCurves();
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
    const id = v.round;
    poll = setInterval(
      () =>
        rpc('crash_check', { p_round: id })
          .then(r => {
            if (r.status === 'settled' && this.round?.id === id && !this.cashing) landed(r);
          })
          .catch(() => {}),
      400,
    );
  };
  Crash.finishRound = async function (at) {
    if (this.phase !== 'running' || this.cashing) return;
    this.cashing = true;
    stopRound();
    gamesChanged();
    try {
      landed(await send('crash_cashout', { p_round: this.round.id, p_at: at }));
    } catch (e) {
      this.cashing = false;
      this.reset();
      this.note = say(e);
      gamesChanged();
    }
  };
  Crash.cashOut = function () {
    return this.finishRound(Math.floor(this.mult * 100) / 100);
  };
  Crash.suspend = function () {
    return this.finishRound(null);
  };

  /* ---- Blackjack ---- */
  const B = Blackjack;
  let bj = null; // the server's round
  function show(v) {
    bj = v;
    B.commitment = commitment(v);
    B.hands = v.hands.map((h, i) => ({
      id: B.hands[i]?.id ?? ++B.id,
      cards: h.cards.map(card),
      stake: h.stake / 100,
      doubled: h.doubled,
      stood: h.stood,
      split: h.split,
      low: B.hands[i]?.low ?? new Set(),
      result: null,
    }));
    B.active = v.active;
  }
  async function conclude(v) {
    B.phase = 'dealerTurn';
    B.dealer = v.dealer.slice(0, 2).map(card);
    gamesChanged();
    await sleep(DEAL);
    B.hole = false;
    gamesChanged();
    for (const c of v.dealer.slice(2)) {
      await sleep(TURN);
      B.dealer.push(card(c));
      gamesChanged();
    }
    await sleep(TURN);
    B.hands.forEach((h, i) => {
      h.result = v.hands[i].result;
      h.low = new Set();
    });
    const payout = v.payout / 100,
      staked = v.stake / 100,
      theirs = handScore(B.dealer).total;
    B.history = [...B.hands.map(h => h.result), ...B.history].slice(0, 6);
    B.phase = 'settled';
    B.lastPayout = payout;
    balance(v.balance);
    Bank.record(
      'Blackjack',
      B.hands.length > 1
        ? `Split · ${B.hands.map(h => OUTCOMES[h.result].short).join(' / ')}`
        : `${OUTCOMES[B.hands[0].result].headline} · ${boxTotal(B.hands[0])} v ${theirs}`,
      staked,
      payout,
      staked > 0 ? pence(payout / staked) : 0,
      B.hands.length > 1 ? '' : OUTCOMES[B.hands[0].result].headline,
    );
    gamesChanged();
  }
  B.deal = async function () {
    if (this.busy) return;
    if (!Bank.can()) {
      this.note = NO_FUNDS;
      return gamesChanged();
    }
    this.clear();
    this.phase = 'committing';
    gamesChanged();
    let v;
    try {
      v = await send('bj_start', { p_key: crypto.randomUUID() });
    } catch (e) {
      this.clear();
      this.note = broke(e);
      return gamesChanged();
    }
    balance(v.status === 'open' ? v.balance : v.balance - v.payout);
    show(v);
    this.phase = 'dealing';
    const mine = this.hands[0].cards,
      up = card(v.dealer[0]);
    this.hands[0].cards = [];
    this.dealer = [];
    for (let step = 0; step < 4; step++) {
      await sleep(DEAL);
      if (step % 2) this.dealer.push(step === 1 ? up : HIDDEN);
      else this.hands[0].cards.push(mine[step / 2]);
      gamesChanged();
    }
    if (v.status === 'settled') return conclude(v);
    this.phase = 'playerTurn';
    gamesChanged();
  };
  async function move(action) {
    if (B.phase !== 'playerTurn') return;
    B.note = null;
    B.phase = 'dealing';
    gamesChanged();
    let v;
    try {
      v = await send('bj_act', { p_round: bj.round, p_action: action, p_step: bj.step });
    } catch (e) {
      B.phase = 'playerTurn';
      B.note = broke(e);
      return gamesChanged();
    }
    balance(v.status === 'open' ? v.balance : v.balance - v.payout);
    show(v);
    if (v.status === 'settled') {
      gamesChanged();
      await sleep(TURN);
      return conclude(v);
    }
    B.phase = 'playerTurn';
    gamesChanged();
  }
  B.hit = () => move('hit');
  B.stand = () => move('stand');
  B.double = () => (B.canDouble ? move('double') : undefined);
  B.split = () => (B.canSplit ? move('split') : undefined);

  /* ---- Farkle ---- */
  const F = Farkle;
  let fk = null;
  F.start = async function () {
    if (this.phase !== 'idle') return;
    if (!Bank.can()) {
      this.note = NO_FUNDS;
      return gamesChanged();
    }
    this.note = null;
    this.phase = 'committing';
    gamesChanged();
    const run = this.run;
    let v;
    try {
      v = await send('farkle_start', { p_key: crypto.randomUUID() });
    } catch (e) {
      this.phase = 'idle';
      this.note = broke(e);
      return gamesChanged();
    }
    if (run !== this.run) return;
    fk = v;
    balance(v.balance);
    this.commitment = commitment(v);
    this.setAside = v.set_aside;
    this.stream = v.dice;
    this.drawn = 0;
    this.phase = 'choosing';
    this.throwDice(v.dice.length);
  };
  async function turn(bank) {
    if (!F.canAct) return;
    const keep = [...F.selection].sort((a, b) => a - b),
      run = F.run;
    F.note = null;
    F.tumbling = true;
    gamesChanged();
    let v;
    try {
      v = await send('farkle_act', { p_round: fk.round, p_keep: keep, p_bank: bank, p_step: fk.step });
    } catch (e) {
      F.tumbling = false;
      F.note = say(e);
      return gamesChanged();
    }
    if (run !== F.run) return;
    fk = v;
    F.tumbling = false;
    if (bank) {
      F.setAside = F.points = v.points;
      F.selection = new Set();
      F.phase = 'banked';
      F.settle(v.points);
      balance(v.balance);
      return gamesChanged();
    }
    F.setAside = v.set_aside;
    F.stream = v.dice;
    F.drawn = 0;
    await F.throwDice(v.dice.length);
    balance(v.balance);
    gamesChanged();
  }
  F.throwOn = () => turn(false);
  F.bank = () => turn(true);

  /* ---- Carry on with anything left unfinished ---- */
  return async function resume() {
    for (const v of await rpc('open_rounds')) {
      if (v.game === 'blackjack') {
        B.clear();
        show(v);
        B.dealer = [card(v.dealer[0]), HIDDEN];
        B.phase = 'playerTurn';
      } else {
        F.clear();
        fk = v;
        F.commitment = commitment(v);
        F.setAside = v.set_aside;
        F.dice = v.dice.map(face => ({ id: ++F.nextId, face }));
        F.phase = 'choosing';
      }
    }
    gamesChanged();
  };
}
