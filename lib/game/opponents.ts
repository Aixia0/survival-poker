import type { OpponentId, OpponentStats } from "./types";

export type Opponent = {
  id: OpponentId;
  name: string;
  title: string;
  blurb: string;
  tellHint: string;
};

export const OPPONENTS: Record<OpponentId, Opponent> = {
  akun: {
    id: "akun",
    name: "狡狐阿狸",
    title: "滑头牌手",
    blurb: "好牌会盯着牌背想很久，烂牌往往秒弃。",
    tellHint: "长考后加注，多半是真货。",
  },
  laojin: {
    id: "laojin",
    name: "阿浣",
    title: "松浪跟注",
    blurb: "什么牌都爱跟。筹码见底时，下注会突然变大。",
    tellHint: "她越急，越爱把注码砸大。",
  },
  xiaoman: {
    id: "xiaoman",
    name: "团团",
    title: "装无辜",
    blurb: "笑得很甜，动作却反着来。想得越久，越可能在唬人。",
    tellHint: "长考不一定是强牌，先看她平时的节奏。",
  },
  chisha: {
    id: "chisha",
    name: "夜瞳",
    title: "神秘高手",
    blurb: "前半段装老实，后半段忽然加压。假动作很多，要靠装备和记录拆穿。",
    tellHint: "她会故意学别人的停顿，单靠感觉容易上当。",
  },
};

export const TABLE_CAST: OpponentId[] = ["akun", "laojin", "xiaoman", "chisha", "akun", "laojin"];

export const TABLE_NAMES = ["狡狐阿狸", "阿浣", "团团", "夜瞳", "老枭", "呱仔"];

export function emptyStats(): Record<OpponentId, OpponentStats> {
  return {
    akun: { hands: 0, folds: 0, calls: 0, raises: 0 },
    laojin: { hands: 0, folds: 0, calls: 0, raises: 0 },
    xiaoman: { hands: 0, folds: 0, calls: 0, raises: 0 },
    chisha: { hands: 0, folds: 0, calls: 0, raises: 0 },
  };
}

export function formatStats(stats: OpponentStats): string {
  if (stats.hands === 0) return "还没留下记录";
  const actions = stats.folds + stats.calls + stats.raises || 1;
  const fold = Math.round((stats.folds / actions) * 100);
  const call = Math.round((stats.calls / actions) * 100);
  const raise = Math.round((stats.raises / actions) * 100);
  return `对过 ${stats.hands} 手 · 弃 ${fold}% · 跟 ${call}% · 加 ${raise}%`;
}
