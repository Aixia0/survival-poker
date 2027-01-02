import type { Card, HandCategory, HandValue, Rank } from "./types";

const CATEGORY_BASE: Record<HandCategory, number> = {
  high: 0,
  pair: 1,
  twoPair: 2,
  trips: 3,
  straight: 4,
  flush: 5,
  fullHouse: 6,
  quads: 7,
  straightFlush: 8,
};

const CATEGORY_LABEL: Record<HandCategory, string> = {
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

function combinations<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];
  const walk = (start: number, path: T[]) => {
    if (path.length === size) {
      result.push([...path]);
      return;
    }
    for (let i = start; i < items.length; i += 1) {
      path.push(items[i]);
      walk(i + 1, path);
      path.pop();
    }
  };
  walk(0, []);
  return result;
}

function rankCounts(cards: Card[]): Map<Rank, number> {
  const counts = new Map<Rank, number>();
  for (const card of cards) {
    counts.set(card.rank, (counts.get(card.rank) ?? 0) + 1);
  }
  return counts;
}

function isFlush(cards: Card[]): boolean {
  return cards.every((card) => card.suit === cards[0].suit);
}

function straightHigh(cards: Card[]): number | null {
  const unique = [...new Set(cards.map((card) => card.rank))].sort((a, b) => b - a);
  if (unique.length !== 5) return null;
  if (unique[0] - unique[4] === 4) return unique[0];
  if (unique[0] === 14 && unique[1] === 5 && unique[2] === 4 && unique[3] === 3 && unique[4] === 2) {
    return 5;
  }
  return null;
}

function pack(category: HandCategory, kickers: number[]): HandValue {
  let score = CATEGORY_BASE[category] * 15 ** 5;
  for (let i = 0; i < 5; i += 1) {
    score += (kickers[i] ?? 0) * 15 ** (4 - i);
  }
  const kickerText = kickers
    .filter(Boolean)
    .slice(0, 2)
    .map((rank) => (rank === 14 ? "A" : rank === 13 ? "K" : rank === 12 ? "Q" : rank === 11 ? "J" : String(rank)))
    .join("");
  return {
    category,
    score,
    label: kickerText ? `${CATEGORY_LABEL[category]} ${kickerText}` : CATEGORY_LABEL[category],
  };
}

export function evaluateFive(cards: Card[]): HandValue {
  const counts = rankCounts(cards);
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const flush = isFlush(cards);
  const straight = straightHigh(cards);
  const ranksDesc = cards.map((card) => card.rank).sort((a, b) => b - a);

  if (flush && straight) return pack("straightFlush", [straight]);
  if (groups[0][1] === 4) return pack("quads", [groups[0][0], groups[1][0]]);
  if (groups[0][1] === 3 && groups[1][1] === 2) return pack("fullHouse", [groups[0][0], groups[1][0]]);
  if (flush) return pack("flush", ranksDesc);
  if (straight) return pack("straight", [straight]);
  if (groups[0][1] === 3) {
    const kickers = groups.filter((group) => group[1] === 1).map((group) => group[0]);
    return pack("trips", [groups[0][0], ...kickers]);
  }
  if (groups[0][1] === 2 && groups[1][1] === 2) {
    const highPair = Math.max(groups[0][0], groups[1][0]);
    const lowPair = Math.min(groups[0][0], groups[1][0]);
    return pack("twoPair", [highPair, lowPair, groups[2][0]]);
  }
  if (groups[0][1] === 2) {
    const kickers = groups.filter((group) => group[1] === 1).map((group) => group[0]);
    return pack("pair", [groups[0][0], ...kickers]);
  }
  return pack("high", ranksDesc);
}

export function evaluateBest(cards: Card[]): HandValue {
  if (cards.length < 5) {
    throw new Error("Need at least five cards to evaluate a hand");
  }
  if (cards.length === 5) return evaluateFive(cards);
  let best = evaluateFive(cards.slice(0, 5));
  for (const combo of combinations(cards, 5)) {
    const value = evaluateFive(combo);
    if (value.score > best.score) best = value;
  }
  return best;
}

export function compareHands(a: Card[], b: Card[]): number {
  return evaluateBest(a).score - evaluateBest(b).score;
}

export function preflopStrength(hole: Card[]): number {
  const [a, b] = [...hole].sort((x, y) => y.rank - x.rank);
  const pair = a.rank === b.rank;
  const suited = a.suit === b.suit;
  const gap = a.rank - b.rank;
  const high = a.rank;
  const low = b.rank;

  if (pair) return 0.52 + (high - 2) * 0.035;
  let score = (high - 2) * 0.018 + (low - 2) * 0.01;
  if (suited) score += 0.08;
  if (gap === 1) score += 0.07;
  else if (gap === 2) score += 0.03;
  if (high >= 13 && low >= 10) score += 0.12;
  if (high === 14) score += 0.08;
  return Math.max(0.08, Math.min(0.92, score));
}

export function madeStrength(hole: Card[], board: Card[]): number {
  if (board.length < 3 || hole.length + board.length < 5) return preflopStrength(hole);
  const value = evaluateBest([...hole, ...board]);
  const categoryScore: Record<HandCategory, number> = {
    high: 0.18,
    pair: 0.38,
    twoPair: 0.58,
    trips: 0.7,
    straight: 0.8,
    flush: 0.84,
    fullHouse: 0.9,
    quads: 0.96,
    straightFlush: 0.99,
  };
  return categoryScore[value.category];
}
