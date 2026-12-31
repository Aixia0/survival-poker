import { evaluateBest } from "./evaluate";
import type { Card, HandCategory, Suit } from "./types";

export type DrawKind =
  | "flush-draw"
  | "straight-draw"
  | "combo-draw"
  | "made-strong"
  | "strong-preflop";

export type DrawHint = {
  kind: DrawKind;
  label: string;
  hot: boolean;
};

const MADE_STRONG: HandCategory[] = [
  "twoPair",
  "trips",
  "straight",
  "flush",
  "fullHouse",
  "quads",
  "straightFlush",
];

function suitCounts(cards: Card[]): Map<Suit, number> {
  const counts = new Map<Suit, number>();
  for (const card of cards) {
    counts.set(card.suit, (counts.get(card.suit) ?? 0) + 1);
  }
  return counts;
}

function uniqueRanks(cards: Card[]): number[] {
  const ranks = new Set<number>(cards.map((card) => card.rank));
  if (ranks.has(14)) ranks.add(1);
  return [...ranks].sort((a, b) => a - b);
}

function hasMadeFlush(cards: Card[]): boolean {
  return [...suitCounts(cards).values()].some((count) => count >= 5);
}

function hasFlushDraw(cards: Card[]): boolean {
  if (hasMadeFlush(cards)) return false;
  return [...suitCounts(cards).values()].some((count) => count === 4);
}

function hasMadeStraight(cards: Card[]): boolean {
  const ranks = uniqueRanks(cards);
  for (let i = 0; i <= ranks.length - 5; i += 1) {
    if (ranks[i + 4] - ranks[i] === 4) return true;
  }
  return false;
}

function hasOpenEndedStraightDraw(cards: Card[]): boolean {
  if (hasMadeStraight(cards)) return false;
  const ranks = uniqueRanks(cards);
  for (let start = 1; start <= 10; start += 1) {
    const window = [start, start + 1, start + 2, start + 3];
    if (window.every((rank) => ranks.includes(rank))) {
      const lowOpen = start > 1;
      const highOpen = start + 3 < 14;
      if (lowOpen && highOpen) return true;
    }
  }
  return false;
}

function isStrongPreflop(hole: Card[]): boolean {
  if (hole.length < 2) return false;
  const [a, b] = [...hole].sort((x, y) => y.rank - x.rank);
  if (a.rank === b.rank && a.rank >= 10) return true;
  const high = a.rank;
  const low = b.rank;
  const suited = a.suit === b.suit;
  if (high === 14 && low === 13) return true;
  if (high === 14 && low === 12 && suited) return true;
  return false;
}

function madeLabel(category: HandCategory): string {
  const labels: Record<HandCategory, string> = {
    high: "高牌",
    pair: "一对",
    twoPair: "两对",
    trips: "三条",
    straight: "顺子",
    flush: "同花",
    fullHouse: "葫芦",
    quads: "四条",
    straightFlush: "同花顺",
  };
  return labels[category];
}

export function playerDrawHint(hole: Card[], board: Card[]): DrawHint | null {
  if (hole.length < 2) return null;

  if (board.length === 0) {
    if (!isStrongPreflop(hole)) return null;
    const pair = hole[0].rank === hole[1].rank;
    return {
      kind: "strong-preflop",
      label: pair ? "口袋对子" : "强起手牌",
      hot: true,
    };
  }

  if (board.length < 3) return null;

  const cards = [...hole, ...board];
  const made = evaluateBest(cards);
  if (MADE_STRONG.includes(made.category)) {
    return {
      kind: "made-strong",
      label: madeLabel(made.category),
      hot: true,
    };
  }

  if (board.length >= 5) return null;

  const flushDraw = hasFlushDraw(cards);
  const straightDraw = hasOpenEndedStraightDraw(cards);
  if (flushDraw && straightDraw) {
    return { kind: "combo-draw", label: "同花顺听牌", hot: true };
  }
  if (flushDraw) {
    return { kind: "flush-draw", label: "同花听牌", hot: true };
  }
  if (straightDraw) {
    return { kind: "straight-draw", label: "两头顺听牌", hot: true };
  }
  return null;
}
