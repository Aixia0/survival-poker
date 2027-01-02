import type { WorldId } from "./types";
import { worldIndex } from "./worlds";

/**
 * 经济可调常量集中处（策划规格 P0）。
 * 声望/累计胜场解锁、40-100BB 带入、战斗金币转材料、摊牌赏金都在这里调。
 */
export const ECONOMY = {
  startGold: 2000,
  /** 破产保底：金币低于当前世界最低带入时，委托金补到最低带入（每日一次）。 */
  brokeLoanEnabled: true,
  buyInBbTiers: [40, 60, 100] as const,
  defaultBuyInBb: 60,
  reputation: {
    winBase: 8,
    winPotBbCap: 24,
    winPotBbRate: 0.5,
    showdownBonus: 4,
    bossFirstClear: 35,
  },
  /** 各世界解锁：声望（全局累计）+ 前一世界累计胜场。只涨不跌。 */
  unlock: {
    elf: { reputation: 80, wins: 2 },
    dwarf: { reputation: 110, wins: 3 },
    treant: { reputation: 140, wins: 3 },
    orc: { reputation: 180, wins: 4 },
    dragon: { reputation: 230, wins: 4 },
    demon: { reputation: 290, wins: 5 },
  } as Record<Exclude<WorldId, "village">, { reputation: number; wins: number }>,
  combat: {
    /** 重复通关金币（W1 基准，随世界 +6/级）；首通更高。 */
    repeatWinGold: 19,
    firstWinGold: 40,
    goldPerWorldStep: 6,
    /** 当日第 N 场起金币衰减系数（材料不衰减）。 */
    dailyDecayFrom: 4,
    dailyDecayRate: 0.5,
    /** 通关转材料数量。 */
    winMaterials: 2,
  },
  poker: {
    /** 摊牌获胜赏金（BB 倍数），鼓励打到摊牌。 */
    showdownBountyBb: 0.3,
    /** 特色牌型（葫芦+）赏金（BB 倍数），本期常量预留。 */
    featureHandBountyBb: 1,
  },
} as const;

/** BB 随世界翻倍：W1=10。 */
export function bigBlindForWorld(worldId: WorldId): number {
  return 10 * 2 ** worldIndex(worldId);
}

export function buyInGoldForBb(worldId: WorldId, bb: number): number {
  return bigBlindForWorld(worldId) * bb;
}

export function minBuyInGold(worldId: WorldId): number {
  return buyInGoldForBb(worldId, ECONOMY.buyInBbTiers[0]);
}

/** 单手胜声望 = 8 + min(底池BB,24)×0.5，摊牌胜 +4。 */
export function reputationForWin(potGold: number, worldId: WorldId, showdown: boolean): number {
  const potBb = potGold / bigBlindForWorld(worldId);
  const base =
    ECONOMY.reputation.winBase +
    Math.min(potBb, ECONOMY.reputation.winPotBbCap) * ECONOMY.reputation.winPotBbRate;
  return Math.round(base + (showdown ? ECONOMY.reputation.showdownBonus : 0));
}

export function combatWinGold(worldId: WorldId, firstClear: boolean, fightsToday: number): number {
  const base =
    (firstClear ? ECONOMY.combat.firstWinGold : ECONOMY.combat.repeatWinGold) +
    worldIndex(worldId) * ECONOMY.combat.goldPerWorldStep;
  const decayed = fightsToday >= ECONOMY.combat.dailyDecayFrom
    ? Math.floor(base * ECONOMY.combat.dailyDecayRate)
    : base;
  return Math.max(1, decayed);
}

/** Boss 单挑每日衰减：当日第 1-3 胜全额，4-6 胜半额，7+ 四分之一；精英奖励更高。 */
export function duelReward(winsToday: number, elite: boolean): { reputation: number; goldBonusBb: number; countsWin: boolean; rate: number } {
  const rate = winsToday < 3 ? 1 : winsToday < 6 ? 0.5 : 0.25;
  return {
    rate,
    reputation: Math.round((elite ? 45 : 30) * rate),
    goldBonusBb: Math.round((elite ? 48 : 30) * rate),
    countsWin: winsToday < 5,
  };
}
