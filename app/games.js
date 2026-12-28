/* The five mini-games and head-to-head (Sources/MiniGames + Views/MiniGames).
   Each game is a model plus a view function; the page re-renders any [data-game]
   element from it, patching in place so CSS transitions play. */

const GI = {
  coinFlip:
    '<svg class="i s" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="4.5"/></svg>',
  multiplier:
    '<svg class="i s" viewBox="0 0 24 24" stroke-width="2.4"><path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 6-7"/></svg>',
  roulette:
    '<svg class="i s" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/></svg>',
  blackjack:
    '<svg class="i" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C9 6 3.500 9 3.500 13.500a4.300 4.300 0 0 0 7.300 3.1c-.2 2-1 3.800-2.3 5.400h7c-1.3-1.6-2.1-3.400-2.3-5.400a4.300 4.300 0 0 0 7.300-3.100C20.500 9 15 6 12 2z"/></svg>',
  farkle:
    '<svg class="i s" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01" stroke-width="3"/></svg>',
  friends:
    '<svg class="i" viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="8" r="3.600"/><path d="M2 19.500c0-3.600 3.100-5.800 7-5.800s7 2.200 7 5.800z"/><circle cx="17" cy="8.500" r="2.800"/><path d="M17 13c3 0 5 1.900 5 5h-4.500c-.2-1.900-1.100-3.600-2.600-4.600.6-.3 1.300-.4 2.100-.4z"/></svg>',
  shield:
    '<svg class="i s" viewBox="0 0 24 24"><path d="M12 3l8 3v5.500c0 5-3.400 8.300-8 9.500-4.600-1.200-8-4.500-8-9.500V6z"/><rect x="9" y="11" width="6" height="5" rx="1"/><path d="M10 11V9.500a2 2 0 0 1 4 0V11"/></svg>',
  upr: '<svg class="i s" viewBox="0 0 24 24" stroke-width="3"><path d="M7 17L17 7M9 7h8v8"/></svg>',
  downr: '<svg class="i s" viewBox="0 0 24 24" stroke-width="3"><path d="M7 7l10 10M17 9v8H9"/></svg>',
  wand: '<svg class="i s" viewBox="0 0 24 24"><path d="M4 20L15 9M14 4v2M19 9h2M18 5l1.5-1.5M18 13l1.5 1.5M9 4l1.5 1.5"/></svg>',
  split:
    '<svg class="i s" viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M12 6v12"/></svg>',
  dblup:
    '<svg class="i s" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 16V8M8.500 11.500L12 8l3.500 3.500"/></svg>',
};
const SUIT_PATH = {
  spades:
    'M12 2C9 6 3.500 9 3.500 13.500a4.300 4.300 0 0 0 7.300 3.1c-.2 2-1 3.800-2.3 5.400h7c-1.3-1.6-2.1-3.400-2.3-5.400a4.300 4.300 0 0 0 7.300-3.100C20.500 9 15 6 12 2z',
  hearts: 'M12 21S2.500 15 2.500 8.500A5 5 0 0 1 12 6a5 5 0 0 1 9.500 2.500C21.500 15 12 21 12 21z',
  diamonds: 'M12 2l7.500 10L12 22 4.500 12z',
  clubs:
    'M12 2.500a4.400 4.400 0 0 0-3.700 6.800 4.400 4.400 0 1 0 2.600 7.500c-.2 2-1 3.800-2.4 5.200h7c-1.4-1.4-2.2-3.2-2.4-5.200a4.400 4.400 0 1 0 2.600-7.5A4.400 4.400 0 0 0 12 2.500z',
};

const STAKE = 1;
const GAMES = {
  coinFlip: { title: 'Coin Flip', pitch: `Call it. One pound, one flip — ${money(1.96)} back if you're right.` },
  multiplier: { title: 'Multiplier', pitch: `Watch it climb. Cash out before the curve breaks, up to ${money(10)}.` },
  roulette: {
    title: 'Roulette',
    pitch: `Colours, thirds, or the green nought. One pound on the wheel, up to ${money(36)}.`,
  },
  blackjack: {
    title: 'Blackjack',
    pitch: `Beat the dealer without going bust. ${money(2.5)} for a natural.`,
    friend: true,
  },
  farkle: {
    title: 'Farkle',
    pitch: `Six dice, push your luck. Bank before you throw a blank — up to ${money(10)}.`,
    friend: true,
  },
};

/* ---- The wallet seam (GameBankroll.swift): one balance, shared history ---- */
const Bank = {
  can: () => S.balance + 1e-9 >= STAKE,
  debit() {
    if (!Bank.can()) return false;
    S.balance = pence(S.balance - STAKE);
    return true;
  },
  credit(n) {
    if (n > 0) S.balance = pence(S.balance + n);
  },
  record(game, detail, stake, returns, multiplier) {
    S.history.unshift({
      label: game,
      match: detail,
      odds: multiplier,
      stake,
      won: returns > stake,
      returns,
      type: 'Mini Game',
    });
  },
};
const NO_FUNDS = `Not enough balance for a ${money(STAKE)} stake.`;
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---- Coin flip ---- */
const Coin = {
  call: 'heads',
  phase: 'idle',
  rot: 0,
  result: null,
  show: false,
  note: null,
  commitment: null,
  get busy() {
    return this.phase === 'committing' || this.phase === 'flipping';
  },
  select(face) {
    if (this.busy || this.call === face) return;
    this.call = face;
    this.show = false;
    gamesChanged();
  },
  dismiss() {
    this.show = false;
    gamesChanged();
  },
  async flip() {
    if (this.busy) return;
    if (!Bank.debit()) {
      this.note = NO_FUNDS;
      return gamesChanged();
    }
    this.note = null;
    this.result = null;
    this.show = false;
    this.phase = 'committing';
    gamesChanged();
    const called = this.call,
      p = await RGS.flip();
    this.commitment = p.commitment;
    this.phase = 'flipping';
    const target = this.rot + 5 * 360,
      want = p.landed === 'heads' ? 0 : 180;
    this.rot = target + ((((want - target) % 360) + 360) % 360);
    gamesChanged();
    await sleep(1900);
    const won = p.landed === called,
      payout = won ? pence(STAKE * 1.96) : 0;
    Bank.credit(payout);
    Bank.record('Coin Flip', `Called ${cap(called)} · landed ${cap(p.landed)}`, STAKE, payout, 1.96);
    this.result = { won, payout, landed: p.landed, call: called };
    this.phase = 'settled';
    this.show = true;
    gamesChanged();
  },
};

/* ---- Multiplier ---- */
const Crash = {
  phase: 'idle',
  mult: 1,
  samples: [[0, 1]],
  commitment: null,
  note: null,
  lastPayout: null,
  history: [],
  round: null,
  interval: 1 / 30,
  lastSample: -1,
  raf: 0,
  start: 0,
  get payout() {
    return pence(STAKE * this.mult);
  },
  act() {
    if (this.phase === 'idle') this.commit();
    else if (this.phase === 'running') this.cashOut();
    else if (this.phase !== 'arming') this.reset();
  },
  async commit() {
    if (!Bank.debit()) {
      this.note = NO_FUNDS;
      return gamesChanged();
    }
    this.note = null;
    this.lastPayout = null;
    this.mult = 1;
    this.samples = [[0, 1]];
    this.interval = 1 / 30;
    this.phase = 'arming';
    gamesChanged();
    const p = await RGS.crash();
    this.round = p;
    this.commitment = p.commitment;
    this.phase = 'running';
    this.lastSample = -1;
    this.start = performance.now();
    gamesChanged();
    /* Left the card while the round was opening: it busts, as walking away always does. */
    if (!gameOnScreen('multiplier')) return this.crash();
    const tick = now => {
      if (this.phase !== 'running') return;
      this.tick(Math.max(0, (now - this.start) / 1000));
      if (this.phase === 'running') this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  },
  tick(t) {
    const value = Math.exp(0.1733 * t);
    if (value >= this.round.crashPoint) {
      this.mult = this.round.crashPoint;
      this.sample(t, this.mult, true);
      return this.crash();
    }
    if (Math.floor(value * 100) !== Math.floor(this.mult * 100)) {
      this.mult = value;
      renderGames('multiplier');
    }
    this.sample(t, value, false);
    drawCurves();
  },
  sample(t, v, force) {
    if (!force && t - this.lastSample < this.interval) return;
    this.lastSample = t;
    this.samples.push([t, v]);
    if (this.samples.length > 240) {
      this.samples = this.samples.filter((_, i) => i % 2 === 0);
      this.interval *= 2;
    }
  },
  crash() {
    cancelAnimationFrame(this.raf);
    this.phase = 'crashed';
    Bank.record('Multiplier', `Crashed at ${x2(this.round.crashPoint)}`, STAKE, 0, this.round.crashPoint);
    this.push();
    gamesChanged();
  },
  cashOut() {
    cancelAnimationFrame(this.raf);
    const taken = this.mult,
      won = this.payout;
    Bank.credit(won);
    this.lastPayout = won;
    this.phase = 'cashed';
    Bank.record('Multiplier', `Cashed out at ${x2(taken)}`, STAKE, won, taken);
    this.push();
    gamesChanged();
  },
  push() {
    this.history.unshift(this.round.crashPoint);
    if (this.history.length > 8) this.history.pop();
  },
  reset() {
    cancelAnimationFrame(this.raf);
    Object.assign(this, {
      phase: 'idle',
      mult: 1,
      samples: [[0, 1]],
      interval: 1 / 30,
      round: null,
      commitment: null,
      lastPayout: null,
      note: null,
    });
    gamesChanged();
  },
  /* A live round stands down when its card leaves the screen. */
  suspend() {
    if (this.phase === 'running') this.crash();
  },
};

/* ---- Roulette ---- */
const Roulette = {
  bet: 'red',
  phase: 'idle',
  rot: 0,
  ball: 0,
  result: null,
  show: false,
  note: null,
  commitment: null,
  history: [],
  get busy() {
    return this.phase === 'committing' || this.phase === 'spinning';
  },
  select(b) {
    if (this.busy || this.bet === b) return;
    this.bet = b;
    this.show = false;
    gamesChanged();
  },
  dismiss() {
    this.show = false;
    gamesChanged();
  },
  async spin() {
    if (this.busy) return;
    if (!Bank.debit()) {
      this.note = NO_FUNDS;
      return gamesChanged();
    }
    this.note = null;
    this.result = null;
    this.show = false;
    this.phase = 'committing';
    gamesChanged();
    const placed = this.bet,
      p = await RGS.roulette();
    this.commitment = p.commitment;
    this.phase = 'spinning';
    const wheel = this.rot + 3 * 360,
      want = wheel + (WHEEL.indexOf(p.pocket) * 360) / 37;
    const approach = this.ball - 6 * 360;
    let delta = (want - approach) % 360;
    if (delta > 0) delta -= 360;
    this.rot = wheel;
    this.ball = approach + delta;
    gamesChanged();
    await sleep(3400);
    const bet = ROULETTE_BETS[placed],
      won = bet.wins(p.pocket),
      payout = won ? pence(STAKE * bet.mult) : 0;
    Bank.credit(payout);
    Bank.record('Roulette', `${bet.label} · landed ${p.pocket} ${pocketColour(p.pocket)}`, STAKE, payout, bet.mult);
    this.history.unshift(p.pocket);
    if (this.history.length > 8) this.history.pop();
    this.result = { won, payout, pocket: p.pocket, bet: placed };
    this.phase = 'settled';
    this.show = true;
    gamesChanged();
  },
};

/* ---- Blackjack ---- */
const OUTCOMES = {
  blackjack: { headline: 'Blackjack!', short: 'BJ', win: true, mult: 2.5 },
  win: { headline: 'You win', short: 'WON', win: true, mult: 2 },
  dealerBust: { headline: 'Dealer bust', short: 'WON', win: true, mult: 2 },
  push: { headline: 'Push', short: 'PUSH', win: false, mult: 1 },
  bust: { headline: 'Bust', short: 'BUST', win: false, mult: 0 },
  loss: { headline: 'Dealer wins', short: 'LOST', win: false, mult: 0 },
};
const boxTotal = h => handScore(h.cards, h.low).total;
const boxNatural = h => h.cards.length === 2 && boxTotal(h) === 21 && !h.split;

class BlackjackGame {
  constructor(opponent = null, onEnd = null) {
    Object.assign(this, { opponent, onEnd, history: [], id: 0 });
    this.clear();
  }
  clear() {
    Object.assign(this, {
      phase: 'idle',
      hands: [],
      active: 0,
      dealer: [],
      hole: true,
      commitment: null,
      lastPayout: null,
      note: null,
      shoe: [],
      drawn: 0,
    });
  }
  get match() {
    return !!this.onEnd;
  }
  get label() {
    return this.opponent || 'Dealer';
  }
  get atRisk() {
    return this.hands.reduce((n, h) => n + h.stake, 0);
  }
  get busy() {
    return ['committing', 'dealing', 'dealerTurn'].includes(this.phase);
  }
  get canSplit() {
    const h = this.hands[0];
    return (
      this.phase === 'playerTurn' &&
      !this.match &&
      this.hands.length === 1 &&
      h.cards.length === 2 &&
      h.cards[0].rank === h.cards[1].rank &&
      Bank.can()
    );
  }
  get canDouble() {
    const h = this.hands[this.active];
    return this.phase === 'playerTurn' && !this.match && !!h && h.cards.length === 2 && Bank.can();
  }
  box(cards = [], split = false) {
    return { id: ++this.id, cards, stake: STAKE, doubled: false, stood: false, low: new Set(), result: null, split };
  }
  draw() {
    return this.shoe[this.drawn++ % this.shoe.length];
  }
  act() {
    if (this.phase === 'idle') this.deal();
    else if (this.phase === 'playerTurn') this.stand();
    else if (this.phase === 'settled' && !this.match) {
      this.clear();
      this.deal();
    }
  }
  async deal() {
    if (!this.match && !Bank.debit()) {
      this.note = NO_FUNDS;
      return gamesChanged();
    }
    this.clear();
    this.hands = [this.box()];
    this.phase = 'committing';
    gamesChanged();
    const p = await RGS.blackjack();
    this.commitment = p.commitment;
    this.shoe = p.shoe;
    this.phase = 'dealing';
    gamesChanged();
    for (let step = 0; step < 4; step++) {
      await sleep(280);
      (step % 2 ? this.dealer : this.hands[0].cards).push(this.draw());
      gamesChanged();
    }
    if (boxNatural(this.hands[0]) || isNaturalHand(this.dealer)) {
      this.hole = false;
      return this.settle();
    }
    this.phase = 'playerTurn';
    gamesChanged();
  }
  async hit() {
    const h = this.hands[this.active];
    if (this.phase !== 'playerTurn' || !h) return;
    h.cards.push(this.draw());
    gamesChanged();
    if (boxTotal(h) > 21) {
      h.stood = true;
      await this.advance();
    } else if (boxTotal(h) === 21) await this.stand();
  }
  async stand() {
    if (this.phase !== 'playerTurn') return;
    this.hands[this.active].stood = true;
    await this.advance();
  }
  async double() {
    if (!this.canDouble || !Bank.debit()) return;
    const h = this.hands[this.active];
    this.phase = 'dealing';
    h.stake += STAKE;
    h.doubled = true;
    h.cards.push(this.draw());
    gamesChanged();
    await sleep(350);
    h.stood = true;
    this.phase = 'playerTurn';
    await this.advance();
  }
  async split() {
    if (!this.canSplit || !Bank.debit()) return;
    this.phase = 'dealing';
    const first = this.hands[0],
      moved = first.cards.pop();
    first.split = true;
    first.low = new Set();
    this.hands.push(this.box([moved], true));
    gamesChanged();
    for (const h of this.hands) {
      await sleep(280);
      h.cards.push(this.draw());
      gamesChanged();
    }
    this.active = 0;
    this.phase = 'playerTurn';
    gamesChanged();
  }
  toggleAce(i) {
    const h = this.hands[this.active];
    if (this.phase !== 'playerTurn' || h?.cards[i]?.rank !== 1) return;
    if (h.low.has(i)) {
      const raised = new Set(h.low);
      raised.delete(i);
      if (handScore(h.cards, raised).total > 21) return;
      h.low = raised;
    } else h.low.add(i);
    gamesChanged();
  }
  async advance() {
    const next = this.hands.findIndex((h, i) => i > this.active && !h.stood && boxTotal(h) <= 21);
    if (next >= 0) {
      this.active = next;
      return gamesChanged();
    }
    this.phase = 'dealerTurn';
    gamesChanged();
    await sleep(250);
    this.hole = false;
    gamesChanged();
    if (this.hands.some(h => boxTotal(h) <= 21))
      while (handScore(this.dealer).total < 17) {
        await sleep(280);
        this.dealer.push(this.draw());
        gamesChanged();
      }
    await sleep(200);
    this.settle();
  }
  settle() {
    const theirs = handScore(this.dealer).total,
      dealerNatural = isNaturalHand(this.dealer);
    let payout = 0;
    for (const h of this.hands) {
      const mine = boxTotal(h),
        natural = boxNatural(h);
      h.result =
        mine > 21
          ? 'bust'
          : natural && !dealerNatural
            ? 'blackjack'
            : dealerNatural && !natural
              ? 'loss'
              : theirs > 21
                ? 'dealerBust'
                : theirs > mine
                  ? 'loss'
                  : theirs < mine
                    ? 'win'
                    : 'push';
      payout += pence(h.stake * OUTCOMES[h.result].mult);
    }
    this.history = [...this.hands.map(h => h.result), ...this.history].slice(0, 6);
    this.phase = 'settled';
    this.lastPayout = payout;
    if (this.onEnd) {
      const mine = boxTotal(this.hands[0]);
      this.onEnd(mine > 21 ? 0 : mine, theirs > 21 ? 0 : theirs);
      return gamesChanged();
    }
    Bank.credit(payout);
    const staked = this.atRisk;
    Bank.record(
      'Blackjack',
      this.hands.length > 1
        ? `Split · ${this.hands.map(h => OUTCOMES[h.result].short).join(' / ')}`
        : `${OUTCOMES[this.hands[0].result].headline} · ${boxTotal(this.hands[0])} v ${theirs}`,
      staked,
      payout,
      staked > 0 ? pence(payout / staked) : 0,
    );
    gamesChanged();
  }
}

/* ---- Farkle ---- */
class FarkleGame {
  constructor(onEnd = null) {
    Object.assign(this, { onEnd, history: [], nextId: 0, run: 0 });
    this.clear();
  }
  clear() {
    this.run++;
    Object.assign(this, {
      phase: 'idle',
      dice: [],
      selection: new Set(),
      setAside: 0,
      tumbling: false,
      note: null,
      commitment: null,
      lastPayout: null,
      stream: [],
      drawn: 0,
      points: 0,
    });
  }
  get match() {
    return !!this.onEnd;
  }
  get selectionScore() {
    return this.selection.size ? farkleScore([...this.selection].map(i => this.dice[i].face)) : null;
  }
  get total() {
    return this.setAside + (this.selectionScore || 0);
  }
  get bankValue() {
    return pence(STAKE * farkleMultiplier(this.total));
  }
  get canAct() {
    return this.phase === 'choosing' && !this.tumbling && this.selectionScore != null;
  }
  get hot() {
    return this.phase === 'choosing' && this.dice.length > 0 && this.selection.size === this.dice.length;
  }
  act() {
    if (this.phase === 'idle') this.start();
    else if (this.phase === 'choosing') this.throwOn();
    else if (this.phase !== 'committing' && !this.match) {
      this.clear();
      this.start();
    }
  }
  async start() {
    if (this.phase !== 'idle') return;
    if (!this.match && !Bank.debit()) {
      this.note = NO_FUNDS;
      return gamesChanged();
    }
    this.note = null;
    this.phase = 'committing';
    gamesChanged();
    const run = this.run,
      p = await RGS.farkle();
    if (run !== this.run) return;
    this.commitment = p.commitment;
    this.stream = p.stream;
    this.drawn = 0;
    this.phase = 'choosing';
    this.throwDice(6);
  }
  toggle(i) {
    if (this.phase !== 'choosing' || this.tumbling || !this.dice[i]) return;
    this.selection.has(i) ? this.selection.delete(i) : this.selection.add(i);
    gamesChanged();
  }
  takeAll() {
    if (this.phase !== 'choosing' || this.tumbling) return;
    const best = farkleBestKeep(this.dice.map(d => d.face));
    if (best.indices.length) {
      this.selection = new Set(best.indices);
      gamesChanged();
    }
  }
  throwOn() {
    if (!this.canAct) return;
    const remaining = this.dice.length - this.selection.size;
    this.setAside += this.selectionScore;
    this.throwDice(remaining || 6);
  }
  bank() {
    if (!this.canAct) return;
    const points = this.total;
    this.setAside = points;
    this.selection = new Set();
    this.phase = 'banked';
    this.points = points;
    this.settle(points);
  }
  async throwDice(count) {
    const run = this.run;
    const faces = Array.from({ length: count }, () => this.stream[this.drawn++ % this.stream.length]);
    this.dice = faces.map(face => ({ id: ++this.nextId, face }));
    this.selection = new Set();
    this.tumbling = true;
    gamesChanged();
    for (let step = 0; step < 6; step++) {
      await sleep(500 / 6);
      if (run !== this.run) return;
      this.dice.forEach(d => (d.face = 1 + Math.floor(Math.random() * 6)));
      gamesChanged();
    }
    this.dice.forEach((d, i) => (d.face = faces[i]));
    this.tumbling = false;
    if (!farkleHasScoring(faces)) {
      this.phase = 'farkled';
      this.points = 0;
      return this.settle(0);
    }
    gamesChanged();
  }
  settle(points) {
    this.history.unshift(points);
    if (this.history.length > 6) this.history.pop();
    if (this.onEnd) {
      this.onEnd(points);
      return gamesChanged();
    }
    const mult = farkleMultiplier(points),
      payout = pence(STAKE * mult);
    Bank.credit(payout);
    this.lastPayout = payout;
    Bank.record('Farkle', points > 0 ? `Banked ${points} points` : 'Farkled', STAKE, payout, mult);
    gamesChanged();
  }
}

const Blackjack = new BlackjackGame();
const Farkle = new FarkleGame();

/* ===== Views ===== */
const cap = s => s[0].toUpperCase() + s.slice(1);
const x2 = v => v.toFixed(2) + 'x';
const spinner = on => (on ? '<span class="spin"></span>' : '');
const strip = c =>
  c
    ? `<div class="rstrip" data-key="strip">${GI.shield}<span>ROUND ${c.round}</span><span>·</span><span>SEED ${c.seed}</span></div>`
    : '';
const noteLine = n => (n ? `<div class="gnote" data-key="note" role="alert">${n}</div>` : '');
const gbtn = (g, a, label, { cls = 'primary', disabled = false, busy = false, v = '' } = {}) =>
  `<button class="gbtn ${cls}" data-act="g" data-g="${g}" data-a="${a}" data-v="${v}" ${disabled ? 'disabled' : ''}>${spinner(busy)}<span>${label}</span></button>`;
const recent = (items, empty) =>
  `<div class="recent" aria-hidden="true"><small>RECENT</small>${items.length ? items.join('') : `<span class="none">${empty}</span>`}</div>`;
const resultCard = (
  g,
  won,
  payout,
  detail,
) => `<button class="rcard ${won ? 'won' : 'lost'}" data-key="summary" data-act="g" data-g="${g}" data-a="dismiss" data-v="">
  <i>${won ? GI.upr : GI.downr}</i><span><b>${won ? 'Won ' + money(payout) : 'Lost ' + money(STAKE)}</b><small>${detail}</small></span></button>`;

function coinView(m) {
  const action =
    m.phase === 'committing' ? 'Contacting server…' : m.phase === 'flipping' ? 'Flipping…' : `Flip for ${money(STAKE)}`;
  const label =
    m.result && m.phase === 'settled'
      ? `Coin landed ${cap(m.result.landed)}. You called ${cap(m.result.call)}.`
      : `Coin, ready to flip. Calling ${cap(m.call)}.`;
  return `<div class="gstage coin-stage ${m.show ? 'sum' : ''}">${strip(m.commitment)}
      <div class="coin-wrap" data-key="coin" role="img" aria-label="${label}"><div class="coin" style="transform:rotateX(${m.rot}deg)">
        <div class="cface heads"><span class="logo-mask"></span><small>HEADS</small></div>
        <div class="cface tails"><b>£1</b><small>TAILS</small></div></div><span class="shadow"></span></div>
      ${m.show && m.result ? resultCard('coin', m.result.won, m.result.payout, `Landed ${cap(m.result.landed)} · you called ${cap(m.result.call)}`) : ''}</div>
    <div class="picker ${m.busy ? 'dim' : ''}" role="group" aria-label="Call">${['heads', 'tails'].map(f => `<button data-act="g" data-g="coin" data-a="select" data-v="${f}" aria-pressed="${m.call === f}" ${m.busy ? 'disabled' : ''}>${cap(f)}</button>`).join('')}</div>
    <div class="terms"><div><small>STAKE</small><b>${money(STAKE)}</b></div><div><small>MULTIPLIER</small><b>1.96x</b></div><div><small>RETURNS</small><b class="brand">${money(1.96)}</b></div></div>
    ${gbtn('coin', 'flip', action, { disabled: m.busy || !Bank.can(), busy: m.busy })}${noteLine(m.note)}`;
}

function crashView(m) {
  const sub =
    m.phase === 'idle'
      ? `Commit ${money(STAKE)} to open a round`
      : m.phase === 'arming'
        ? 'Opening round…'
        : m.phase === 'running'
          ? `Cash out worth ${money(m.payout)}`
          : m.phase === 'cashed'
            ? `Cashed out · ${money(m.lastPayout || 0)} returned`
            : `Crashed at ${x2(m.round.crashPoint)}`;
  const action =
    m.phase === 'idle'
      ? `Commit ${money(STAKE)}`
      : m.phase === 'arming'
        ? 'Opening round…'
        : m.phase === 'running'
          ? `Cash Out @ ${money(m.payout)}`
          : 'Play again';
  return `<div class="board mgcard ${m.phase}">${strip(m.commitment)}<canvas class="curve" data-own data-key="curve" aria-hidden="true"></canvas>
      <div class="readout" data-key="readout"><b>${x2(m.mult)}</b><span>${sub}</span></div></div>
    <div class="recent hist"><small>RECENT</small>${
      m.history.length
        ? m.history
            .slice(0, 6)
            .map(p => `<span class="tag ${p >= 2 ? 'hi' : ''}">${x2(p)}</span>`)
            .join('')
        : '<span class="none">No rounds yet</span>'
    }</div>
    ${gbtn('crash', 'act', action, { cls: m.phase === 'running' ? 'primary cash' : 'primary', disabled: m.phase === 'arming' || (m.phase === 'idle' && !Bank.can()), busy: m.phase === 'arming' })}${noteLine(m.note)}`;
}

let wheelSVGCache = '';
function wheelSVG() {
  if (wheelSVGCache) return wheelSVGCache;
  const R = 115,
    inner = R * 0.94,
    step = 360 / 37;
  const pt = (deg, r) =>
    [R + r * Math.cos((deg * Math.PI) / 180), R + r * Math.sin((deg * Math.PI) / 180)].map(n => n.toFixed(2)).join(' ');
  const wedges = WHEEL.map((p, i) => {
    const mid = i * step - 90;
    return `<path class="w-${pocketColour(p)}" d="M ${R} ${R} L ${pt(mid - step / 2, inner)} A ${inner} ${inner} 0 0 1 ${pt(mid + step / 2, inner)} Z"/>`;
  }).join('');
  const numbers = WHEEL.map(
    (p, i) =>
      `<text x="${R}" y="${(R - inner * 0.84).toFixed(1)}" transform="rotate(${(i * step).toFixed(2)} ${R} ${R})">${p}</text>`,
  ).join('');
  return (wheelSVGCache = `<svg viewBox="0 0 230 230" width="230" height="230"><circle class="rim" cx="115" cy="115" r="115"/>${wedges}${numbers}<circle class="track" cx="115" cy="115" r="85"/></svg>`);
}
function rouletteView(m) {
  const action =
    m.phase === 'committing'
      ? 'Contacting server…'
      : m.phase === 'spinning'
        ? 'No more bets…'
        : `Spin for ${money(STAKE)}`;
  const r = m.result,
    landed = m.phase === 'settled' && r,
    colour = landed ? pocketColour(r.pocket) : '';
  const chip = k => {
    const b = ROULETTE_BETS[k];
    return `<button class="rb rb-${k}" data-act="g" data-g="roulette" data-a="select" data-v="${k}" aria-pressed="${m.bet === k}" ${m.busy ? 'disabled' : ''} aria-label="${b.label}, covers ${b.covers} of thirty-seven pockets, pays ${b.mult} times">${b.label}<i>${b.mult}x</i></button>`;
  };
  return `<div class="gstage wheel-stage ${m.show ? 'sum' : ''}">${strip(m.commitment)}
      <div class="wheel" data-key="wheel" role="img" aria-label="${landed ? `Ball landed in ${r.pocket} ${cap(colour)}. You backed ${ROULETTE_BETS[r.bet].label}.` : `Roulette wheel, ready to spin. Backing ${ROULETTE_BETS[m.bet].label}.`}">
        <div class="spinner" style="transform:rotate(${m.rot}deg)" data-own data-wheel></div>
        <div class="ballring" style="transform:rotate(${m.ball}deg)"><span></span></div>
        <div class="hub">${landed ? `<b class="ink-${colour}">${r.pocket}</b><small>${colour.toUpperCase()}</small>` : '<span class="logo-mask"></span>'}</div></div>
      ${m.show && r ? resultCard('roulette', r.won, r.payout, `${r.pocket} ${cap(pocketColour(r.pocket))} · you backed ${ROULETTE_BETS[r.bet].label}`) : ''}</div>
    ${recent(
      m.history.slice(0, 7).map(p => `<span class="tag pk-${pocketColour(p)}">${p}</span>`),
      'No spins yet',
    )}
    <div class="rbets ${m.busy ? 'dim' : ''}" role="group" aria-label="Bet"><div>${['red', 'black', 'zero'].map(chip).join('')}</div><div>${['low', 'middle', 'high'].map(chip).join('')}</div></div>
    <div class="stakeline"><b>${money(STAKE)}</b><span>on ${ROULETTE_BETS[m.bet].label.toLowerCase()}</span><em></em><small>RETURNS</small><b class="brand">${money(pence(STAKE * ROULETTE_BETS[m.bet].mult))}</b></div>
    ${gbtn('roulette', 'spin', action, { disabled: m.busy || !Bank.can(), busy: m.phase === 'committing' })}${noteLine(m.note)}`;
}

const rankLabel = r => ({ 1: 'A', 11: 'J', 12: 'Q', 13: 'K' })[r] || String(r);
function playingCard(card, { down = false, w = 58, ace = null, tap = null, key = '' } = {}) {
  const inner = down
    ? '<span class="logo-mask"></span>'
    : `<b>${rankLabel(card.rank)}</b><svg class="suit" viewBox="0 0 24 24"><path d="${SUIT_PATH[card.suit]}"/></svg>${ace != null ? `<i>${ace}</i>` : ''}`;
  const cls = `pcard ${down ? 'down' : ''} ${card && (card.suit === 'hearts' || card.suit === 'diamonds') ? 'redsuit' : ''} ${tap ? 'tap' : ''}`;
  const style = `--w:${w}px`;
  return tap
    ? `<button class="${cls}" data-key="${key}" style="${style}" ${tap} aria-label="Ace counting as ${ace}. Switch it">${inner}</button>`
    : `<span class="${cls}" data-key="${key}" style="${style}">${inner}</span>`;
}
function blackjackView(m, g) {
  const header = (label, score, bust, result) =>
    `<div class="hh"><small>${esc(label)}</small>${score != null ? `<span class="score ${bust ? 'bad' : ''}">${score}</span>` : ''}${result ? `<span class="res-tag ${OUTCOMES[result].win ? 'good' : result === 'push' ? 'sec' : 'bad'}">${OUTCOMES[result].short}</span>` : ''}</div>`;
  const backs = `<div class="cards backs">${playingCard(null, { down: true, key: 'b0' })}${playingCard(null, { down: true, key: 'b1' })}</div>`;
  const dealerScore = handScore(m.hole ? m.dealer.slice(0, 1) : m.dealer).total;
  const dealer = m.dealer.length
    ? `<div class="cards">${m.dealer.map((c, i) => playingCard(c, { down: m.hole && i === 1, key: `d${i}${m.hole && i === 1 ? 'x' : ''}` })).join('')}</div>`
    : backs;
  const split = m.hands.length > 1;
  const boxes =
    !m.hands.length || (!m.hands[0].cards.length && m.phase === 'idle')
      ? `<div class="pbox">${header('YOU')}${backs}</div>`
      : m.hands
          .map((h, hi) => {
            const aces = aceValues(h.cards, h.low);
            return `<div class="pbox ${m.phase === 'playerTurn' && hi === m.active && split ? 'live' : ''}" data-key="h${h.id}">${header(split ? `HAND ${hi + 1}` : 'YOU', h.cards.length ? boxTotal(h) : null, boxTotal(h) > 21, h.result)}
        <div class="cards">${h.cards
          .map((c, i) =>
            playingCard(c, {
              w: split ? 44 : 58,
              ace: aces[i] ?? null,
              key: `p${h.id}-${i}`,
              tap:
                m.phase === 'playerTurn' && hi === m.active && aces[i] != null
                  ? `data-act="g" data-g="${g}" data-a="toggleAce" data-v="${i}"`
                  : null,
            }),
          )
          .join('')}</div>
        ${h.doubled ? `<small class="dbl">DOUBLED ${money(h.stake)}</small>` : ''}</div>`;
          })
          .join('');
  let verdict = '';
  if (m.phase === 'settled' && m.lastPayout != null) {
    const pay = m.lastPayout,
      risk = m.atRisk;
    verdict = `<div class="verdict" data-key="verdict"><b class="${pay > risk ? 'good' : pay < risk ? 'bad' : ''}">${split ? m.hands.map(h => OUTCOMES[h.result].short).join(' · ') : OUTCOMES[m.hands[0].result].headline}</b>
      <span>${pay > risk ? `Won ${money(pay)} from ${money(risk)}` : pay === risk ? 'Stake returned' : `Lost ${money(risk - pay)}`}</span></div>`;
  } else if (m.phase === 'playerTurn') {
    const h = m.hands[m.active],
      s = handScore(h.cards, h.low);
    verdict = `<div class="prompt" data-key="prompt">${s.soft ? `Soft ${s.total} — tap the ace to switch it` : split ? `Hand ${m.active + 1} — your call` : 'Your call'}</div>`;
  }
  const action =
    m.phase === 'idle'
      ? m.match
        ? 'Deal'
        : `Deal for ${money(STAKE)}`
      : m.phase === 'committing'
        ? 'Contacting server…'
        : m.phase === 'dealing'
          ? 'Dealing…'
          : m.phase === 'playerTurn'
            ? 'Stand'
            : m.phase === 'dealerTurn'
              ? `${esc(m.label)} plays…`
              : m.match
                ? 'Hand over'
                : 'Deal again';
  const can = m.phase === 'idle' ? m.match || Bank.can() : m.phase === 'settled' ? !m.match : m.phase === 'playerTurn';
  const primary = gbtn(g, 'act', action, { disabled: !can, busy: m.busy });
  const controls =
    m.phase !== 'playerTurn'
      ? primary
      : `${m.canSplit || m.canDouble ? `<div class="grow2">${m.canSplit ? gbtn(g, 'split', GI.split + ' Split ' + money(STAKE), { cls: 'outline-g' }) : ''}${m.canDouble ? gbtn(g, 'double', GI.dblup + ' Double ' + money(STAKE), { cls: 'outline-g' }) : ''}</div>` : ''}
    <div class="grow2">${gbtn(g, 'hit', 'Hit', { cls: 'secondary' })}${primary}</div>`;
  return `<div class="gstage table">${strip(m.commitment)}
      <div class="dbox" data-key="dealer">${header(m.label.toUpperCase(), m.dealer.length ? dealerScore : null, dealerScore > 21 && !m.hole, null)}${dealer}</div>
      <div class="mid" data-key="mid">${verdict}</div>
      <div class="pboxes" data-key="boxes">${boxes}</div></div>
    ${recent(
      m.history.map(
        o =>
          `<span class="tag ${OUTCOMES[o].win ? 'good' : o === 'push' ? 'push' : 'bad'}">${OUTCOMES[o].short}</span>`,
      ),
      'No hands yet',
    )}
    <div class="controls">${controls}</div>${noteLine(m.note)}`;
}

const PIPS = {
  1: [[0, 0]],
  2: [
    [-1, -1],
    [1, 1],
  ],
  3: [
    [-1, -1],
    [0, 0],
    [1, 1],
  ],
  4: [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ],
  5: [
    [-1, -1],
    [1, -1],
    [0, 0],
    [-1, 1],
    [1, 1],
  ],
  6: [
    [-1, -1],
    [1, -1],
    [-1, 0],
    [1, 0],
    [-1, 1],
    [1, 1],
  ],
};
const dieSVG = face =>
  `<svg viewBox="0 0 100 100" aria-hidden="true">${(PIPS[face] || []).map(([x, y]) => `<circle cx="${50 + x * 26}" cy="${50 + y * 26}" r="8"/>`).join('')}</svg>`;
function farkleView(m, g) {
  const status =
    m.phase === 'idle'
      ? 'Six dice. Set aside what scores, then push or bank.'
      : m.phase === 'committing'
        ? 'Opening the turn…'
        : m.phase === 'farkled'
          ? 'Farkle. Nothing in that throw scored.'
          : m.phase === 'banked'
            ? `Banked ${m.points} points`
            : m.tumbling
              ? 'Rolling…'
              : m.selectionScore == null
                ? m.selection.size
                  ? "That set doesn't score — every die has to count"
                  : "Pick the dice you're keeping"
                : m.hot
                  ? 'All six scored — throw the lot again'
                  : `${m.total} points on the table`;
  const worth =
    m.phase === 'choosing' && m.total > 0
      ? `<div class="worth">worth ${money(m.bankValue)}</div>`
      : m.lastPayout != null && (m.phase === 'banked' || m.phase === 'farkled')
        ? `<div class="paid ${m.lastPayout > 0 ? 'good' : 'bad'}">${m.lastPayout > 0 ? 'Won ' + money(m.lastPayout) : 'Lost ' + money(STAKE)}</div>`
        : '';
  const action =
    m.phase === 'idle'
      ? m.match
        ? 'Throw'
        : `Throw for ${money(STAKE)}`
      : m.phase === 'committing'
        ? 'Contacting server…'
        : m.phase === 'choosing'
          ? m.hot
            ? 'Hot dice — throw six'
            : 'Throw on'
          : m.match
            ? 'Turn over'
            : 'Throw again';
  const idleCan =
    m.phase !== 'committing' && !m.tumbling && !(m.match && m.phase !== 'idle') && (m.match || Bank.can());
  const controls =
    m.phase === 'choosing'
      ? `${gbtn(g, 'takeAll', GI.wand + ' Take everything that scores', { cls: 'outline-g', disabled: m.tumbling })}
       <div class="grow2">${gbtn(g, 'act', action, { cls: 'secondary', disabled: !m.canAct })}${gbtn(g, 'bank', `Bank ${money(m.bankValue)}`, { disabled: !m.canAct })}</div>`
      : gbtn(g, 'act', action, { disabled: !idleCan, busy: m.phase === 'committing' });
  const die = f => `<span class="die tiny">${dieSVG(f)}</span>`;
  return `<div class="gstage fstage">${strip(m.commitment)}
      <div class="freadout ${m.phase}" data-key="readout"><b class="${m.total > 0 ? '' : 'zero'}">${m.total}</b><span>${status}</span>${worth}</div>
      <div class="dice" data-key="dice">${m.dice.map((d, i) => `<button class="die ${m.phase === 'farkled' ? 'dimmed' : ''}" data-key="die${d.id}" data-act="g" data-g="${g}" data-a="toggle" data-v="${i}" aria-pressed="${m.selection.has(i)}" aria-label="Die showing ${d.face}" ${m.phase !== 'choosing' || m.tumbling ? 'disabled' : ''}>${dieSVG(d.face)}</button>`).join('')}</div></div>
    ${recent(
      m.history.map(p => `<span class="tag ${p ? 'good' : 'bad'}">${p || 'FARKLE'}</span>`),
      'No turns yet',
    )}
    <div class="controls">${controls}</div>
    <div class="scoring mgcard" role="img" aria-label="Scoring. A single one is 100, a single five is 50. Three of a kind: three ones are 1000, any other face is that face times one hundred. Each die after the third doubles the set. A straight is 1500, three pairs 1500, two triplets 2500.">
      <div class="shead"><small>SCORING</small><em></em>${die(1)}<b>100</b>${die(5)}<b>50</b></div>
      ${[
        [1, 2, 3],
        [4, 5, 6],
      ]
        .map(
          row =>
            `<div class="srow">${row.map(f => `<span>${die(f)}${die(f)}${die(f)}<b>${f === 1 ? 1000 : f * 100}</b></span>`).join('')}</div>`,
        )
        .join('')}
      <p>Each die after the third doubles the set · straight 1500 · three pairs 1500 · two triplets 2500</p></div>${noteLine(m.note)}`;
}

/* ===== Head to head (HeadToHead.swift + HeadToHeadViews.swift) ===== */
const H2H = {
  matches: [],
  openId: null,
  picker: null,
  farkle: null,
  blackjack: null,
  theirTurn: false,
  get open() {
    return this.matches.find(m => m.id === this.openId);
  },
  friends: () => [...new Set(FRIEND_BETS.map(b => b.who))].sort(),
  pick(game) {
    this.picker = { game: game || 'farkle' };
    renderOverlays();
  },
  choose(game) {
    this.picker.game = game;
    renderOverlays();
  },
  cancel() {
    this.picker = null;
    renderOverlays();
  },
  post(text, friend) {
    const msg = { fromMe: true, text, t: 'now' };
    let c = S.convos.find(c => c.who === friend);
    if (c) S.convos.splice(S.convos.indexOf(c), 1);
    else c = { id: 'h2h-' + friend.toLowerCase(), who: friend, color: '#A6BE47', msgs: [] };
    c.msgs.push(msg);
    S.convos.unshift(c);
  },
  challenge(friend, game) {
    if (!Bank.debit()) {
      toast(`Not enough balance for a ${money(STAKE)} stake`);
      return;
    }
    const match = { id: randomHex(8), game, opponent: friend, stake: STAKE, mine: null, theirs: null, payout: null };
    this.matches.unshift(match);
    this.post(
      `Challenged you to ${GAMES[game].title} · ${money(STAKE)} each, winner takes ${money(STAKE * 2)}`,
      friend,
    );
    toast(`${GAMES[game].title} challenge sent to ${friend}`);
    this.picker = null;
    this.play(match.id);
  },
  play(id) {
    this.openId = id;
    this.theirTurn = false;
    const match = this.open;
    if (match.game === 'farkle') {
      this.farkle = new FarkleGame(points => this.finishFarkle(match, points));
      renderAll();
      this.farkle.start();
    } else {
      this.blackjack = new BlackjackGame(match.opponent, (mine, theirs) => this.settle(match, mine, theirs));
      renderAll();
      this.blackjack.deal();
    }
  },
  async finishFarkle(match, mine) {
    this.theirTurn = true;
    renderOverlays();
    await sleep(900);
    const p = await RGS.farkle();
    this.theirTurn = false;
    this.settle(match, mine, farkleTurn(p.stream));
  },
  /* Walking out of a live turn settles it where it stands: no free retry on a stake already taken. */
  close() {
    const match = this.open,
      f = this.farkle,
      b = this.blackjack;
    this.openId = null;
    if (match && match.payout == null) {
      if (match.game === 'farkle') {
        const mine = f.phase === 'farkled' ? 0 : f.setAside;
        f.run++;
        RGS.farkle().then(p => this.settle(match, mine, farkleTurn(p.stream)));
      } else {
        b.onEnd = () => {};
        this.settle(match, 0, Math.max(1, handScore(b.dealer).total));
      }
    }
    renderAll();
  },
  scoreText(match, score) {
    return score == null ? '—' : score === 0 ? (match.game === 'farkle' ? 'Farkle' : 'Bust') : String(score);
  },
  result(m) {
    return m.mine == null ? null : m.mine > m.theirs ? 'won' : m.mine < m.theirs ? 'lost' : 'tied';
  },
  settle(match, mine, theirs) {
    if (match.payout != null) return;
    match.mine = mine;
    match.theirs = theirs;
    const result = this.result(match),
      mult = result === 'won' ? 2 : result === 'tied' ? 1 : 0;
    const t = s => this.scoreText(match, s);
    match.payout = pence(match.stake * mult);
    Bank.credit(match.payout);
    Bank.record(
      `${GAMES[match.game].title} · vs ${match.opponent}`,
      `${t(mine)} v ${t(theirs)}`,
      match.stake,
      match.payout,
      mult,
    );
    this.post(
      result === 'won'
        ? `${t(mine)} plays ${t(theirs)} — that's mine 🫡`
        : result === 'lost'
          ? `${t(mine)} plays ${t(theirs)} — all yours`
          : `${t(mine)} apiece. Tie, stakes back`,
      match.opponent,
    );
    renderAll();
  },
  openWith(friend) {
    return this.matches.filter(m => m.opponent === friend && m.payout == null);
  },
};

function pickerHTML() {
  if (!H2H.picker) return '';
  const g = H2H.picker.game;
  return `<div class="ov picker-ov" data-key="picker"><button class="ov-scrim" data-act="g" data-g="h2h" data-a="cancel" data-v="" aria-label="Close"></button>
    <div class="ov-panel" role="dialog" aria-modal="true" aria-label="Play a friend">
      <div class="ov-h"><small>PLAY A FRIEND</small><button data-act="g" data-g="h2h" data-a="cancel" data-v="" aria-label="Close">${I.x}</button></div>
      <div class="gpick">${['blackjack', 'farkle'].map(k => `<button data-act="g" data-g="h2h" data-a="choose" data-v="${k}" aria-pressed="${g === k}">${GI[k]}${GAMES[k].title}</button>`).join('')}</div>
      <p>${money(STAKE)} each · winner takes ${money(STAKE * 2)}</p><hr>
      <div class="flist">${H2H.friends()
        .map(
          f =>
            `<button data-act="challenge" data-who="${f}" data-v="${g}">${avatar(f, 36)}<b>${f}</b><span>Challenge</span></button>`,
        )
        .join('')}</div></div></div>`;
}
function matchHTML() {
  const m = H2H.open;
  if (!m) return '';
  const res = H2H.result(m);
  const side = (name, score, av, lit) =>
    `<div class="side ${lit ? 'lit' : ''}">${av}<small>${esc(name.toUpperCase())}</small><b>${H2H.scoreText(m, score)}</b></div>`;
  const verdict = H2H.theirTurn
    ? `<span class="sec">${esc(m.opponent)} is playing…</span>`
    : res
      ? `<b class="${res === 'won' ? 'good' : res === 'lost' ? 'bad' : ''}">${res === 'won' ? `You win ${money(m.payout)}` : res === 'lost' ? `${esc(m.opponent)} takes it` : 'Tie — stake back'}</b>`
      : '';
  return `<div class="ov match-ov" data-key="match-${m.id}" role="dialog" aria-modal="true" aria-label="${GAMES[m.game].title} against ${esc(m.opponent)}">
    <div class="mhead"><button data-act="g" data-g="h2h" data-a="close" data-v="" aria-label="Close match">${I.chevD}</button><div><b>${GAMES[m.game].title}</b><span>${money(m.stake)} each · pot ${money(m.stake * 2)}</span></div></div>
    <div class="board2">${side('You', m.mine, '<span class="av me-av">Y</span>', res === 'won')}<span class="v">v</span>${side(m.opponent, m.theirs, avatar(m.opponent, 30), res === 'lost')}</div>
    <div class="mverdict">${verdict}</div><hr>
    <div class="mgame vscroll"><div data-game="h2h-${m.game}" data-own></div></div></div>`;
}

/* ===== Render and dispatch ===== */
const GAME_VIEWS = {
  coinFlip: () => coinView(Coin),
  multiplier: () => crashView(Crash),
  roulette: () => rouletteView(Roulette),
  blackjack: () => blackjackView(Blackjack, 'blackjack'),
  farkle: () => farkleView(Farkle, 'farkle'),
  'h2h-blackjack': () => (H2H.blackjack ? blackjackView(H2H.blackjack, 'h2hB') : ''),
  'h2h-farkle': () => (H2H.farkle ? farkleView(H2H.farkle, 'h2hF') : ''),
};
function renderGames(only) {
  $$(only ? `[data-game="${only}"]` : '[data-game]').forEach(el => {
    morph(el, GAME_VIEWS[el.dataset.game]());
    const w = el.querySelector('[data-wheel]');
    if (w && !w.firstChild) w.innerHTML = wheelSVG();
  });
  drawCurves();
}
function gameAction(g, a, v) {
  const arg = ['toggle', 'toggleAce'].includes(a) ? +v : v;
  const m = {
    coin: Coin,
    crash: Crash,
    roulette: Roulette,
    blackjack: Blackjack,
    farkle: Farkle,
    h2h: H2H,
    h2hB: H2H.blackjack,
    h2hF: H2H.farkle,
  }[g];
  if (g === 'h2h' && a === 'choose') return H2H.choose(v);
  m?.[a](arg);
}

/* The multiplier curve: both axes scale to the live window. */
function drawCurves() {
  $$('canvas.curve').forEach(cv => {
    const w = cv.offsetWidth,
      h = cv.offsetHeight;
    if (!w || !h) return;
    const dpr = devicePixelRatio || 1;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    const c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    const css = getComputedStyle(cv),
      tint = css.color,
      m = Crash;
    const L = 18,
      T = 10,
      W = w - 36,
      H = h - 20,
      last = m.samples[m.samples.length - 1];
    const xMax = Math.max(last[0], 1.5),
      yMax = Math.max(m.mult * 1.14, 1.6);
    const X = t => L + (t / xMax) * W,
      Y = v => T + H - ((v - 1) / (yMax - 1)) * H;
    c.strokeStyle = getComputedStyle(document.body).color;
    c.globalAlpha = 0.12;
    c.lineWidth = 1;
    c.setLineDash([3, 4]);
    c.beginPath();
    c.moveTo(L, T + H);
    c.lineTo(L + W, T + H);
    c.stroke();
    c.setLineDash([]);
    c.globalAlpha = 1;
    if (m.samples.length < 2) return;
    c.beginPath();
    m.samples.forEach(([t, v], i) => (i ? c.lineTo(X(t), Y(v)) : c.moveTo(X(t), Y(v))));
    c.strokeStyle = tint;
    c.lineWidth = 3;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.stroke();
    c.lineTo(X(last[0]), T + H);
    c.lineTo(L, T + H);
    c.closePath();
    c.fillStyle = tint;
    c.globalAlpha = 0.09;
    c.fill();
    for (const [r, a] of [
      [16, 0.1],
      [10, 0.18],
      [6, 1],
    ]) {
      c.globalAlpha = a;
      c.beginPath();
      c.arc(X(last[0]), Y(last[1]), r, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
    c.fillStyle = css.getPropertyValue('--head-core').trim() || '#fff';
    c.beginPath();
    c.arc(X(last[0]), Y(last[1]), 2.5, 0, 7);
    c.fill();
  });
}
