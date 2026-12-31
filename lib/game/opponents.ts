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
    name: "瘦猴阿昆",
    title: "惜水的人",
    blurb: "惜水如命。好牌会盯着壶盖想很久，烂牌往往秒弃。",
    tellHint: "长考后加注，多半是真货。",
  },
  laojin: {
    id: "laojin",
    name: "厨娘老金",
    title: "灶台边的人",
    blurb: "手快，爱抢底池。自己粮食见底时，下注会突然变大。",
    tellHint: "她越饿，越爱把注码砸大。",
  },
  xiaoman: {
    id: "xiaoman",
    name: "药贩小满",
    title: "药箱边的人",
    blurb: "说话轻，动作却反着来。想得越久，越可能在唬人。",
    tellHint: "长考不一定是强牌，先看她平时的节奏。",
  },
  chisha: {
    id: "chisha",
    name: "赤砂",
    title: "旱码头来的人",
    blurb: "前半段装老实，后半段忽然加压。假动作很多，要靠装备和记录拆穿。",
    tellHint: "他会故意学别人的停顿，单靠感觉容易上当。",
  },
};

export const TABLE_CAST: OpponentId[] = ["akun", "laojin", "xiaoman", "chisha", "akun", "laojin"];

export const TABLE_NAMES = ["村口牌手", "旅店掌柜", "铁匠学徒", "路过牌客", "井边阿婆", "守夜人"];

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
