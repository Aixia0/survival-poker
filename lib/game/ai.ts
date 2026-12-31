import { madeStrength } from "./evaluate";
import type { Card, OpponentId, PlayerAction, Street } from "./types";

export type AiView = {
  opponentId: OpponentId;
  hole: Card[];
  board: Card[];
  street: Street;
  pot: number;
  aiStack: number;
  playerStack: number;
  aiBet: number;
  playerBet: number;
  toCall: number;
  canCheck: boolean;
  minRaiseTo: number;
  maxRaiseTo: number;
  liveOpponents: number;
  hard?: boolean;
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function raiseTo(view: AiView, extra: number): PlayerAction {
  const target = clamp(view.aiBet + view.toCall + extra, view.minRaiseTo, view.maxRaiseTo);
  if (target >= view.maxRaiseTo) return { type: "allin" };
  if (target <= view.aiBet + view.toCall) {
    return view.canCheck ? { type: "check" } : { type: "call" };
  }
  return { type: "raise", to: target };
}

export function decideAiAction(view: AiView, rng = Math.random): PlayerAction {
  const strength = madeStrength(view.hole, view.board);
  const potOdds = view.toCall === 0 ? 0 : view.toCall / (view.pot + view.toCall);
  const desperate = view.aiStack <= 20;
  const crowded = view.liveOpponents >= 4;
  const roll = rng();

  const foldCut = view.hard ? 0.08 : 0;
  if (view.opponentId === "akun") {
    if (strength < 0.28 - foldCut && view.toCall > 0) return { type: "fold" };
    if (strength < 0.34 - foldCut && view.toCall >= 20) return { type: "fold" };
    if (strength > 0.72) return raiseTo(view, view.street === "preflop" ? 10 : 20);
    if (strength > 0.5 && view.toCall <= 20) return view.canCheck ? { type: "check" } : { type: "call" };
    if (view.canCheck) return { type: "check" };
    if (strength > potOdds + 0.12) return { type: "call" };
    return { type: "fold" };
  }

  if (view.opponentId === "laojin") {
    if (desperate && (view.canCheck || strength > 0.3) && roll > 0.35) {
      return raiseTo(view, 20);
    }
    if (strength > 0.62) return raiseTo(view, 15);
    if (strength > 0.4 || roll > 0.55) {
      if (view.canCheck && strength > 0.48) return raiseTo(view, 10);
      return view.canCheck ? { type: "check" } : { type: "call" };
    }
    if (view.canCheck) return { type: "check" };
    if (view.toCall <= 10 && roll > 0.4) return { type: "call" };
    if (view.hard && view.toCall <= 20) return { type: "call" };
    return { type: "fold" };
  }

  if (view.opponentId === "xiaoman") {
    const bluff = roll > 0.72 && strength < 0.42 && !crowded;
    if (bluff) return raiseTo(view, 15);
    if (strength > 0.7) {
      if (view.canCheck && roll > 0.45) return { type: "check" };
      return raiseTo(view, 10);
    }
    if (strength > 0.46) return view.canCheck ? { type: "check" } : { type: "call" };
    if (view.canCheck) return { type: "check" };
    if (strength > potOdds) return { type: "call" };
    if (view.hard && strength > 0.28) return { type: "call" };
    return { type: "fold" };
  }

  if (view.street === "preflop" || view.street === "flop") {
    if (strength > 0.68) return view.canCheck ? { type: "check" } : { type: "call" };
    if (strength < 0.32 - foldCut && view.toCall > 0) return { type: "fold" };
    if (roll > (view.hard ? 0.62 : 0.8)) return raiseTo(view, view.hard ? 20 : 15);
    return view.canCheck ? { type: "check" } : strength > 0.4 - foldCut ? { type: "call" } : { type: "fold" };
  }
  if (strength > 0.6 || roll > 0.62) return raiseTo(view, 20);
  if (view.canCheck) return { type: "check" };
  if (strength > 0.42) return { type: "call" };
  return { type: "fold" };
}

export function thinkTimeMs(
  opponentId: OpponentId,
  hole: Card[],
  board: Card[],
  action: PlayerAction,
  rng = Math.random,
): number {
  const strength = madeStrength(hole, board);
  const aggressive = action.type === "raise" || action.type === "allin";
  let ms = 700 + rng() * 500;

  if (opponentId === "akun") {
    ms = strength > 0.62 || aggressive ? 1800 + rng() * 900 : 420 + rng() * 280;
  } else if (opponentId === "laojin") {
    ms = 380 + rng() * 320;
  } else if (opponentId === "xiaoman") {
    const bluffing = aggressive && strength < 0.45;
    ms = bluffing || strength < 0.35 ? 1700 + rng() * 800 : 500 + rng() * 350;
  } else {
    ms = rng() > 0.5 ? 1600 + rng() * 700 : 480 + rng() * 400;
  }

  return Math.round(ms);
}

export function tellText(thinkMs: number | undefined, hasWatch: boolean): string {
  if (thinkMs == null) return "桌上还有人在看牌。";
  if (!hasWatch) {
    if (thinkMs >= 1500) return "刚才那人停顿了一下。";
    if (thinkMs <= 600) return "刚才那人几乎没想。";
    return "刚才那人想了想。";
  }
  const seconds = (thinkMs / 1000).toFixed(1);
  if (thinkMs >= 1500) return `长考 ${seconds} 秒。`;
  if (thinkMs <= 600) return `秒动 ${seconds} 秒。`;
  return `停了 ${seconds} 秒。`;
}

export function glassesRead(hole: Card[], board: Card[], rng = Math.random): string {
  const strength = madeStrength(hole, board);
  const truth = strength >= 0.55;
  const shown = rng() > 0.22 ? truth : !truth;
  return shown ? "裂镜里，他更像拿着货。" : "裂镜里，他更像在撑。";
}

export function recordAction(
  stats: { folds: number; calls: number; raises: number },
  action: PlayerAction,
): void {
  if (action.type === "fold") stats.folds += 1;
  else if (action.type === "raise" || action.type === "allin") stats.raises += 1;
  else stats.calls += 1;
}
