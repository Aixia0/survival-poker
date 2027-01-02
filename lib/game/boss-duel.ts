import { evaluateBest, madeStrength } from "./evaluate";
import { applyAction, legalActions, maxRaiseTo, minRaiseTo, startHand, toCall, type PokerHand } from "./poker";
import type { Card, PlayerAction, Street, WorldId } from "./types";
import { worldIndex } from "./worlds";

/** Boss 单挑原型：买入即生命池，净赢 BB 打血。筹码单位 = 0.1BB（盲注 5/10）。 */
export const DUEL = {
  buyInBbTiers: [40, 60, 100] as const,
  defaultBuyInBb: 60,
  bossBaseHpBb: 70,
  bossHpPerWorld: 10,
  eliteHpMult: 1.3,
  tuantuanHpMult: 1.4,
  playerDamageCapBb: 12,
  bossDamageCapBb: 6,
  bossDamageRate: 0.5,
  allinExtraMult: 1.5,
  focusCap: 3,
  pressureCap: 3,
  categoryMult: {
    high: 1, pair: 1.1, twoPair: 1.25, trips: 1.4, straight: 1.6,
    flush: 1.8, fullHouse: 2.1, quads: 2.6, straightFlush: 3.2,
  } as Record<string, number>,
} as const;

export type BossAnimalId = "ali" | "laoxiao" | "tuantuan" | "ahuan" | "guazai" | "yetong";

export const BOSS_ANIMALS: Record<BossAnimalId, { name: string; emoji: string; mechanic: string }> = {
  ali: { name: "狡狐阿狸", emoji: "🦊", mechanic: "河牌诈唬翻倍" },
  laoxiao: { name: "老枭", emoji: "🦉", mechanic: "每3手沉默：转牌后你不能加注" },
  tuantuan: { name: "团团", emoji: "🐰", mechanic: "血池×1.4，宽跟不诈唬" },
  ahuan: { name: "阿浣", emoji: "🦝", mechanic: "赢池偷你1BB或1专注" },
  guazai: { name: "呱仔", emoji: "🐸", mechanic: "每手随机一条街双方强制投入1BB" },
  yetong: { name: "夜瞳", emoji: "🐱", mechanic: "每手一张公共牌隐藏到摊牌" },
};

export type DuelState = {
  animal: BossAnimalId;
  worldId: WorldId;
  elite: boolean;
  buyInBb: number;
  rewardMult: number;
  playerHpBb: number;
  playerMaxHpBb: number;
  bossHpBb: number;
  bossMaxHpBb: number;
  focus: number;
  pressure: number;
  handNo: number;
  button: number;
  hand: PokerHand | null;
  handStartPlayerStack: number;
  handStartBossStack: number;
  playerAllin: boolean;
  bossAllin: boolean;
  mechanicCancelled: boolean;
  bossNoRaise: boolean;
  silenced: boolean;
  hiddenBoardIndex: number | null;
  forcedStreet: Street | null;
  forcedApplied: boolean;
  intel: string | null;
  lastDamage: { toBoss: number; toPlayer: number; label: string } | null;
  status: "fighting" | "won" | "lost";
  log: string[];
};

export function bossHpFor(animal: BossAnimalId, worldId: WorldId, elite: boolean): number {
  let hp = DUEL.bossBaseHpBb + DUEL.bossHpPerWorld * worldIndex(worldId);
  if (elite) hp *= DUEL.eliteHpMult;
  if (animal === "tuantuan") hp *= DUEL.tuantuanHpMult;
  return Math.round(hp);
}

export function createDuel(animal: BossAnimalId, worldId: WorldId, buyInBb: number, elite = false): DuelState {
  const bossHp = bossHpFor(animal, worldId, elite);
  return {
    animal, worldId, elite, buyInBb,
    rewardMult: Math.min(1.5, 60 / buyInBb),
    playerHpBb: buyInBb, playerMaxHpBb: buyInBb,
    bossHpBb: bossHp, bossMaxHpBb: bossHp,
    focus: 0, pressure: 0, handNo: 0, button: 0,
    hand: null, handStartPlayerStack: 0, handStartBossStack: 0,
    playerAllin: false, bossAllin: false,
    mechanicCancelled: false, bossNoRaise: false, silenced: false,
    hiddenBoardIndex: null, forcedStreet: null, forcedApplied: false,
    intel: null, lastDamage: null, status: "fighting",
    log: [`${BOSS_ANIMALS[animal].name} 坐到对面。买入 ${buyInBb}BB 即你的生命池。`],
  };
}

const STREETS: Street[] = ["preflop", "flop", "turn", "river"];

/** 盲注每 8 手升一级，防单挑拖成马拉松。 */
export function blindLevel(handNo: number): number {
  return Math.min(4, 1 + Math.floor((handNo - 1) / 8));
}

export function startDuelHand(state: DuelState, rng = Math.random): DuelState {
  if (state.status !== "fighting") return state;
  const handNo = state.handNo + 1;
  const playerStack = Math.max(10, Math.round(state.playerHpBb * 10));
  const bossStack = Math.max(10, Math.round(state.bossHpBb * 10));
  const hand = startHand({
    seats: [
      { id: "player", name: "你", opponentId: null, isPlayer: true, stack: playerStack },
      { id: "boss", name: BOSS_ANIMALS[state.animal].name, opponentId: "akun", isPlayer: false, stack: bossStack },
    ],
    button: state.button,
    rng,
    smallBlind: 5 * blindLevel(handNo),
    bigBlind: 10 * blindLevel(handNo),
  });
  const next: DuelState = {
    ...state, hand, handNo,
    button: 1 - state.button,
    handStartPlayerStack: playerStack,
    handStartBossStack: bossStack,
    playerAllin: false, bossAllin: false,
    mechanicCancelled: false,
    bossNoRaise: state.pressure >= DUEL.pressureCap,
    pressure: state.pressure >= DUEL.pressureCap ? 0 : state.pressure,
    silenced: state.animal === "laoxiao" && handNo % 3 === 0,
    hiddenBoardIndex: state.animal === "yetong" ? Math.floor(rng() * 5) : null,
    forcedStreet: state.animal === "guazai" ? STREETS[Math.floor(rng() * 4)] : null,
    forcedApplied: false,
    intel: null, lastDamage: null,
    log: state.log,
  };
  return maybeForceInvest(next);
}

function maybeForceInvest(state: DuelState): DuelState {
  const hand = state.hand;
  if (!hand || hand.handOver || state.mechanicCancelled || state.forcedApplied) return state;
  if (state.animal !== "guazai" || state.forcedStreet !== hand.street) return state;
  const seats = hand.seats.map((seat) => ({ ...seat }));
  let pot = hand.pot;
  for (const seat of seats) {
    const paid = Math.min(10, seat.stack);
    seat.stack -= paid; seat.bet += paid; seat.contributed += paid; pot += paid;
  }
  return {
    ...state, forcedApplied: true,
    hand: { ...hand, seats, pot },
    log: ["呱仔起哄：双方强制投入 1BB。", ...state.log].slice(0, 8),
  };
}

export function duelPhase(state: DuelState): 1 | 2 | 3 {
  const ratio = state.bossHpBb / Math.max(1, state.bossMaxHpBb);
  return ratio < 0.25 ? 3 : ratio < 0.5 ? 2 : 1;
}

export function playerLegalActions(state: DuelState): PlayerAction["type"][] {
  if (!state.hand) return [];
  let actions = legalActions(state.hand, 0);
  if (state.silenced && !state.mechanicCancelled && (state.hand.street === "turn" || state.hand.street === "river")) {
    actions = actions.filter((a) => a !== "raise");
  }
  return actions;
}

export function spendFocus(state: DuelState): DuelState {
  if (state.focus <= 0 || state.mechanicCancelled || !state.hand || state.hand.handOver) return state;
  return {
    ...state, focus: state.focus - 1, mechanicCancelled: true,
    log: ["你消耗 1 专注，抵消了 Boss 本手机制。", ...state.log].slice(0, 8),
  };
}

/** 夜瞳隐藏牌对双方 AI/情报都不可见（抵消机制或摊牌后才可见）。 */
export function visibleBoard(state: DuelState): Card[] {
  const hand = state.hand;
  if (!hand) return [];
  if (state.hiddenBoardIndex == null || state.mechanicCancelled || hand.handOver) return hand.board;
  return hand.board.filter((_, i) => i !== state.hiddenBoardIndex);
}

function applyPlayerSideEffects(state: DuelState, action: PlayerAction): DuelState {
  let next = state;
  if (action.type === "fold") {
    next = { ...next, focus: Math.min(DUEL.focusCap, next.focus + 1) };
  }
  if (action.type === "raise" || action.type === "allin") {
    next = { ...next, pressure: Math.min(DUEL.pressureCap, next.pressure + 1), playerAllin: next.playerAllin || action.type === "allin" };
  }
  if (action.type === "check" && next.hand) {
    const boss = next.hand.seats[1];
    const strength = madeStrength(boss.hole, visibleBoard(next));
    const tier = strength >= 0.7 ? "很强" : strength >= 0.5 ? "不弱" : strength >= 0.35 ? "一般" : "偏弱";
    next = { ...next, intel: `情报：${BOSS_ANIMALS[next.animal].name} 这手牌${tier}。` };
  }
  return next;
}

export function duelPlayerAction(state: DuelState, action: PlayerAction): DuelState {
  if (!state.hand || state.hand.handOver || state.hand.toAct !== 0) return state;
  if (!playerLegalActions(state).includes(action.type)) return state; // 老枭沉默在逻辑层拦截 raise
  const withEffects = applyPlayerSideEffects(state, action);
  const hand = applyAction(state.hand, 0, action);
  return afterAction({ ...withEffects, hand });
}

export function decideBossAction(state: DuelState, rng = Math.random): PlayerAction {
  const hand = state.hand!;
  const boss = hand.seats[1];
  const strength = madeStrength(boss.hole, visibleBoard(state));
  const call = toCall(hand, 1);
  const potBb = hand.pot / 10;
  const phase = duelPhase(state);
  let bluffRate = state.animal === "tuantuan" ? 0 : 0.08;
  if (state.animal === "ali" && hand.street === "river" && !state.mechanicCancelled) bluffRate *= 2;
  if (phase === 3) bluffRate += 0.05;
  if (phase === 2) bluffRate += 0.03;
  const bluffing = strength < 0.42 && rng() < bluffRate;
  const wideCall = state.animal === "tuantuan" || state.animal === "ahuan" || state.animal === "guazai";
  const callThreshold = wideCall ? 0.16 : state.animal === "laoxiao" ? 0.3 : 0.24;
  const canRaise = !state.bossNoRaise;
  const raiseSize = Math.max(20, Math.round(hand.pot * (strength > 0.75 ? 1.1 : 0.8)));
  const doRaise = (): PlayerAction => {
    if (!canRaise) return call > 0 ? { type: "call" } : { type: "check" };
    const target = Math.min(maxRaiseTo(hand, 1), Math.max(minRaiseTo(hand, 1), boss.bet + call + raiseSize));
    return target >= maxRaiseTo(hand, 1) ? { type: "allin" } : { type: "raise", to: target };
  };
  if (bluffing && canRaise) return doRaise();
  if (strength > 0.72) return doRaise();
  if (strength > 0.5 && rng() < (phase >= 2 ? 0.65 : 0.45)) return doRaise();
  if (call === 0) return { type: "check" };
  const potOdds = call / Math.max(1, hand.pot + call);
  if (strength >= callThreshold || strength > potOdds + 0.08 || (wideCall && potBb <= 6 && rng() < 0.5)) {
    return boss.stack <= call ? { type: "allin" } : { type: "call" };
  }
  return { type: "fold" };
}

export function duelBossAction(state: DuelState, rng = Math.random): DuelState {
  if (!state.hand || state.hand.handOver || state.hand.toAct !== 1) return state;
  const action = decideBossAction(state, rng);
  const hand = applyAction(state.hand, 1, action);
  return afterAction({ ...state, hand, bossAllin: state.bossAllin || action.type === "allin" });
}

function afterAction(state: DuelState): DuelState {
  let next = maybeForceInvest(state);
  if (next.hand?.handOver) next = settleDuelHand(next);
  return next;
}

export function settleDuelHand(state: DuelState): DuelState {
  const hand = state.hand!;
  const playerDeltaBb = (hand.seats[0].stack - state.handStartPlayerStack) / 10;
  const showdown = hand.board.length >= 5 && !hand.seats[0].folded && !hand.seats[1].folded;
  let toBoss = 0;
  let toPlayer = 0;
  let label = "打平";
  let focus = state.focus;
  if (playerDeltaBb > 0) {
    let extra = 0;
    if (showdown) {
      const category = evaluateBest([...hand.seats[0].hole, ...hand.board]).category;
      const mult = DUEL.categoryMult[category] ?? 1;
      extra = playerDeltaBb * (mult - 1);
      if (state.playerAllin) extra *= DUEL.allinExtraMult;
      label = `${evaluateBest([...hand.seats[0].hole, ...hand.board]).label} ×${mult}`;
    } else {
      label = "偷鸡成功";
    }
    toBoss = Math.min(DUEL.playerDamageCapBb, playerDeltaBb + extra);
  } else if (playerDeltaBb < 0) {
    const net = -playerDeltaBb;
    toPlayer = state.playerAllin
      ? Math.min(DUEL.playerDamageCapBb, net)
      : Math.min(DUEL.bossDamageCapBb, net * DUEL.bossDamageRate);
    label = showdown ? evaluateBest([...hand.seats[1].hole, ...hand.board]).label : "被偷鸡";
    if (state.animal === "ahuan" && !state.mechanicCancelled) {
      if (focus > 0) focus -= 1;
      else {
        const cap = state.playerAllin ? DUEL.playerDamageCapBb : DUEL.bossDamageCapBb;
        toPlayer = Math.min(cap, toPlayer + 1); // 偷的 1BB 计入封顶内
      }
      label += " · 阿浣偷走1BB/专注";
    }
  }
  toBoss = Math.round(toBoss * 10) / 10;
  toPlayer = Math.round(toPlayer * 10) / 10;
  const bossHpBb = Math.max(0, Math.round((state.bossHpBb - toBoss) * 10) / 10);
  const playerHpBb = Math.max(0, Math.round((state.playerHpBb - toPlayer) * 10) / 10);
  const status = bossHpBb <= 0 ? "won" : playerHpBb <= 0 ? "lost" : "fighting";
  return {
    ...state, bossHpBb, playerHpBb, focus, status,
    lastDamage: { toBoss, toPlayer, label },
    log: [
      toBoss > 0 ? `你打掉 ${BOSS_ANIMALS[state.animal].name} ${toBoss}BB（${label}）。`
        : toPlayer > 0 ? `${BOSS_ANIMALS[state.animal].name} 打掉你 ${toPlayer}BB（${label}）。`
        : "这手打平。",
      ...state.log,
    ].slice(0, 8),
  };
}

/** 单挑状态进存档：DuelState 全字段 JSON 可序列化（含当前手牌），刷新可恢复。 */
export function serializeDuel(state: DuelState, buyInGold: number): import("./types").DuelSave {
  return {
    animal: state.animal, worldId: state.worldId, buyInBb: state.buyInBb,
    elite: state.elite, buyInGold,
    state: JSON.parse(JSON.stringify(state)) as Record<string, unknown>,
  };
}

export function deserializeDuel(save: import("./types").DuelSave | null | undefined): DuelState | null {
  if (!save || !save.state || typeof save.state !== "object") return null;
  const state = save.state as unknown as DuelState;
  if (!state.animal || !(state.animal in BOSS_ANIMALS) || typeof state.playerHpBb !== "number") return null;
  if (state.status !== "fighting") return null;
  return state.hand ? state : startDuelHand(state);
}

/** 认输/离开退款：按剩余生命池比例退买入。 */
export function duelRefundGold(state: DuelState, buyInGold: number): number {
  const ratio = Math.max(0, Math.min(1, state.playerHpBb / Math.max(1, state.playerMaxHpBb)));
  return Math.floor(buyInGold * ratio);
}
