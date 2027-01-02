import { createDeck, shuffle } from "./cards";
import { compareHands, evaluateBest } from "./evaluate";
import type { ActionRecord, Card, OpponentId, PlayerAction, Street } from "./types";

export const SMALL_BLIND = 5;
export const BIG_BLIND = 10;
export const MIN_TABLE = 5;
export const MAX_TABLE = 7;

export type Seat = {
  id: string;
  name: string;
  opponentId: OpponentId | null;
  isPlayer: boolean;
  hole: Card[];
  stack: number;
  bet: number;
  contributed: number;
  folded: boolean;
  acted: boolean;
};

export type PokerHand = {
  seats: Seat[];
  button: number;
  deck: Card[];
  board: Card[];
  street: Street;
  pot: number;
  toAct: number;
  handOver: boolean;
  winners: number[];
  history: ActionRecord[];
  lastThinkMs: number | null;
  lastActor: number | null;
  glassesUsed: boolean;
  glassesHint: string | null;
  smallBlind: number;
  bigBlind: number;
};

export type TableSeatInput = {
  id: string;
  name: string;
  opponentId: OpponentId | null;
  isPlayer: boolean;
  stack: number;
};

function cloneHand(hand: PokerHand): PokerHand {
  return {
    ...hand,
    seats: hand.seats.map((seat) => ({ ...seat, hole: [...seat.hole] })),
    deck: [...hand.deck],
    board: [...hand.board],
    history: [...hand.history],
    winners: [...hand.winners],
  };
}

function currentBet(hand: PokerHand): number {
  return hand.seats.reduce((max, seat) => Math.max(max, seat.bet), 0);
}

function liveSeats(hand: PokerHand): number[] {
  return hand.seats.map((seat, index) => (seat.folded ? -1 : index)).filter((index) => index >= 0);
}

function canAct(seat: Seat): boolean {
  return !seat.folded && seat.stack > 0;
}

function nextIndex(hand: PokerHand, from: number, predicate: (seat: Seat, index: number) => boolean): number {
  const n = hand.seats.length;
  for (let step = 1; step <= n; step += 1) {
    const index = (from + step) % n;
    if (predicate(hand.seats[index], index)) return index;
  }
  return from;
}

function putChips(hand: PokerHand, seatIndex: number, amount: number): number {
  const seat = hand.seats[seatIndex];
  const paid = Math.min(Math.max(0, amount), seat.stack);
  seat.stack -= paid;
  seat.bet += paid;
  seat.contributed += paid;
  hand.pot += paid;
  return paid;
}

function dealBoard(hand: PokerHand, count: number) {
  for (let i = 0; i < count; i += 1) {
    const card = hand.deck.pop();
    if (card) hand.board.push(card);
  }
}

function runOutBoard(hand: PokerHand) {
  while (hand.board.length < 5) dealBoard(hand, 1);
  hand.street = "showdown";
}

function awardUncontested(hand: PokerHand) {
  const live = liveSeats(hand);
  if (live.length !== 1) return false;
  const winner = live[0];
  hand.seats[winner].stack += hand.pot;
  hand.pot = 0;
  hand.winners = [winner];
  hand.handOver = true;
  return true;
}

function potLayers(hand: PokerHand): { amount: number; eligible: number[] }[] {
  const levels = [...new Set(hand.seats.map((seat) => seat.contributed).filter((value) => value > 0))].sort(
    (a, b) => a - b,
  );
  const layers: { amount: number; eligible: number[] }[] = [];
  let prev = 0;
  for (const level of levels) {
    const contributors = hand.seats.filter((seat) => seat.contributed >= level).length;
    const amount = (level - prev) * contributors;
    const eligible = hand.seats
      .map((seat, index) => (!seat.folded && seat.contributed >= level ? index : -1))
      .filter((index) => index >= 0);
    if (amount > 0) layers.push({ amount, eligible });
    prev = level;
  }
  return layers;
}

function firstWinnerFromButton(hand: PokerHand, winners: number[]): number[] {
  const ordered: number[] = [];
  const n = hand.seats.length;
  for (let step = 1; step <= n; step += 1) {
    const index = (hand.button + step) % n;
    if (winners.includes(index)) ordered.push(index);
  }
  return ordered;
}

function settleShowdown(hand: PokerHand) {
  runOutBoard(hand);
  const layers = potLayers(hand);
  const won = new Set<number>();

  for (const layer of layers) {
    const contenders = layer.eligible.length > 0 ? layer.eligible : liveSeats(hand);
    if (contenders.length === 0) continue;
    let best = contenders[0];
    let tied = [best];
    for (const index of contenders.slice(1)) {
      const cmp = compareHands(
        [...hand.seats[index].hole, ...hand.board],
        [...hand.seats[best].hole, ...hand.board],
      );
      if (cmp > 0) {
        best = index;
        tied = [index];
      } else if (cmp === 0) {
        tied.push(index);
      }
    }
    const ordered = firstWinnerFromButton(hand, tied);
    const share = Math.floor(layer.amount / ordered.length);
    let remainder = layer.amount - share * ordered.length;
    for (const index of ordered) {
      hand.seats[index].stack += share + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder -= 1;
      won.add(index);
    }
  }

  hand.pot = 0;
  hand.winners = [...won];
  hand.handOver = true;
}

function bettingRoundOver(hand: PokerHand): boolean {
  const actors = hand.seats.filter(canAct);
  if (actors.length === 0) return true;
  const target = currentBet(hand);
  return actors.every((seat) => seat.acted && seat.bet === target);
}

function firstToAct(hand: PokerHand, fromButton: boolean): number {
  if (fromButton) {
    return nextIndex(hand, hand.button, (seat) => canAct(seat));
  }
  const bb = nextIndex(hand, nextIndex(hand, hand.button, () => true), () => true);
  return nextIndex(hand, bb, (seat) => canAct(seat));
}

function nextStreet(hand: PokerHand) {
  for (const seat of hand.seats) {
    seat.bet = 0;
    seat.acted = false;
  }

  const stillFighting = hand.seats.filter(canAct).length;
  if (stillFighting <= 1) {
    settleShowdown(hand);
    return;
  }

  if (hand.street === "preflop") {
    hand.street = "flop";
    dealBoard(hand, 3);
  } else if (hand.street === "flop") {
    hand.street = "turn";
    dealBoard(hand, 1);
  } else if (hand.street === "turn") {
    hand.street = "river";
    dealBoard(hand, 1);
  } else {
    settleShowdown(hand);
    return;
  }

  hand.toAct = firstToAct(hand, true);
}

function advanceAfterAction(hand: PokerHand) {
  if (awardUncontested(hand)) return;
  if (bettingRoundOver(hand)) {
    nextStreet(hand);
    return;
  }
  hand.toAct = nextIndex(hand, hand.toAct, (seat) => canAct(seat) && (!seat.acted || seat.bet < currentBet(hand)));
}

export function tableSizeFromRng(rng = Math.random): number {
  return MIN_TABLE + Math.floor(rng() * (MAX_TABLE - MIN_TABLE + 1));
}

export function startHand(options: {
  seats: TableSeatInput[];
  button?: number;
  rng?: () => number;
  smallBlind?: number;
  bigBlind?: number;
}): PokerHand {
  if (options.seats.length < 2 || options.seats.length > MAX_TABLE) {
    throw new Error(`Table must have 2 to ${MAX_TABLE} players`);
  }

  const rng = options.rng ?? Math.random;
  const deck = shuffle(createDeck(), rng);
  const seats: Seat[] = options.seats.map((seat) => ({
    ...seat,
    hole: [deck.pop()!, deck.pop()!],
    bet: 0,
    contributed: 0,
    folded: false,
    acted: false,
  }));

  const hand: PokerHand = {
    seats,
    button: options.button ?? Math.floor(rng() * seats.length),
    deck,
    board: [],
    street: "preflop",
    pot: 0,
    toAct: 0,
    handOver: false,
    winners: [],
    history: [],
    lastThinkMs: null,
    lastActor: null,
    glassesUsed: false,
    glassesHint: null,
    smallBlind: options.smallBlind ?? SMALL_BLIND,
    bigBlind: options.bigBlind ?? BIG_BLIND,
  };

  const headsUp = seats.length === 2;
  const sbIndex = headsUp ? hand.button : nextIndex(hand, hand.button, () => true);
  const bbIndex = nextIndex(hand, sbIndex, () => true);
  const sb = putChips(hand, sbIndex, hand.smallBlind);
  const bb = putChips(hand, bbIndex, hand.bigBlind);
  hand.history.push({ seat: sbIndex, street: "preflop", action: "blind", amount: sb });
  hand.history.push({ seat: bbIndex, street: "preflop", action: "blind", amount: bb });
  hand.toAct = headsUp ? sbIndex : firstToAct(hand, false);

  if (liveSeats(hand).length <= 1 || hand.seats.filter(canAct).length === 0) {
    if (!awardUncontested(hand)) settleShowdown(hand);
  }

  return hand;
}

export function toCall(hand: PokerHand, seatIndex: number): number {
  return Math.max(0, currentBet(hand) - hand.seats[seatIndex].bet);
}

export function legalActions(hand: PokerHand, seatIndex: number): PlayerAction["type"][] {
  if (hand.handOver || hand.toAct !== seatIndex) return [];
  const seat = hand.seats[seatIndex];
  if (!canAct(seat)) return [];
  const call = toCall(hand, seatIndex);
  const actions: PlayerAction["type"][] = [];
  if (call > 0) actions.push("fold");
  if (call === 0) actions.push("check");
  if (call > 0 && seat.stack > 0) actions.push(seat.stack <= call ? "allin" : "call");
  const minTo = minRaiseTo(hand, seatIndex);
  const maxTo = maxRaiseTo(hand, seatIndex);
  if (seat.stack > call && maxTo >= minTo) actions.push("raise");
  if (seat.stack > 0 && !actions.includes("allin")) actions.push("allin");
  return actions;
}

export function applyAction(hand: PokerHand, seatIndex: number, action: PlayerAction, thinkMs?: number): PokerHand {
  const next = cloneHand(hand);
  if (next.handOver || next.toAct !== seatIndex) return next;
  const seat = next.seats[seatIndex];
  if (!canAct(seat)) return next;

  const call = toCall(next, seatIndex);

  if (action.type === "fold") {
    seat.folded = true;
    seat.acted = true;
    next.history.push({ seat: seatIndex, street: next.street, action: "fold", thinkMs });
    next.lastActor = seatIndex;
    if (!seat.isPlayer) next.lastThinkMs = thinkMs ?? null;
    advanceAfterAction(next);
    return next;
  }

  if (action.type === "check") {
    if (call !== 0) return hand;
    seat.acted = true;
    next.history.push({ seat: seatIndex, street: next.street, action: "check", thinkMs });
  } else if (action.type === "call") {
    putChips(next, seatIndex, call);
    seat.acted = true;
    next.history.push({ seat: seatIndex, street: next.street, action: "call", amount: call, thinkMs });
  } else if (action.type === "raise") {
    const maxTo = maxRaiseTo(next, seatIndex);
    const floor = currentBet(next) === 0 ? next.bigBlind : currentBet(next) + next.bigBlind;
    const target = Math.min(Math.max(action.to, floor), maxTo);
    putChips(next, seatIndex, target - seat.bet);
    for (const other of next.seats) other.acted = false;
    seat.acted = true;
    next.history.push({ seat: seatIndex, street: next.street, action: "raise", amount: target, thinkMs });
  } else if (action.type === "allin") {
    const before = currentBet(next);
    const paid = putChips(next, seatIndex, seat.stack);
    if (seat.bet > before) {
      for (const other of next.seats) other.acted = false;
    }
    seat.acted = true;
    next.history.push({ seat: seatIndex, street: next.street, action: "allin", amount: paid, thinkMs });
  }

  next.lastActor = seatIndex;
  if (!seat.isPlayer) next.lastThinkMs = thinkMs ?? null;
  advanceAfterAction(next);
  return next;
}

export function playerSeat(hand: PokerHand): Seat {
  return hand.seats.find((seat) => seat.isPlayer)!;
}

export function playerSeatIndex(hand: PokerHand): number {
  return hand.seats.findIndex((seat) => seat.isPlayer);
}

export function playerHandLabel(hand: PokerHand): string {
  const player = playerSeat(hand);
  if (hand.board.length < 3) return "底牌未亮完";
  return evaluateBest([...player.hole, ...hand.board]).label;
}

export function seatHandLabel(hand: PokerHand, seatIndex: number): string {
  const seat = hand.seats[seatIndex];
  if (hand.board.length < 5 && hand.street !== "showdown") return "未亮牌";
  return evaluateBest([...seat.hole, ...hand.board]).label;
}

export function minRaiseTo(hand: PokerHand, seatIndex: number): number {
  const seat = hand.seats[seatIndex];
  const floor = currentBet(hand) === 0 ? hand.bigBlind : currentBet(hand) + hand.bigBlind;
  return Math.min(floor, seat.bet + seat.stack);
}

export function maxRaiseTo(hand: PokerHand, seatIndex: number): number {
  const seat = hand.seats[seatIndex];
  return seat.bet + seat.stack;
}

export function glassesTarget(hand: PokerHand): number | null {
  const liveAi = hand.seats
    .map((seat, index) => (!seat.isPlayer && !seat.folded ? index : -1))
    .filter((index) => index >= 0);
  if (liveAi.length === 0) return null;
  if (hand.lastActor != null && liveAi.includes(hand.lastActor)) return hand.lastActor;
  return liveAi[0];
}
