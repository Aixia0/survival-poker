"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { BossDuelScene } from "@/components/game/boss-duel-scene";
import { deserializeDuel, serializeDuel, type BossAnimalId, type DuelState } from "@/lib/game/boss-duel";
import { duelReward } from "@/lib/game/economy";
import { CombatScene } from "@/components/game/combat-scene";
import { HubScene } from "@/components/game/hub-scene";
import { paperCastBySeat } from "@/components/game/paper-looks";
import { TableScene } from "@/components/game/table-scene";
import { decideAiAction, recordAction, tellText, thinkTimeMs } from "@/lib/game/ai";
import { finishCombat, startCombat, worldName } from "@/lib/game/combat";
import { playerDrawHint } from "@/lib/game/draws";
import { TABLE_CAST } from "@/lib/game/opponents";
import {
  applyAction,
  legalActions,
  maxRaiseTo,
  minRaiseTo,
  playerHandLabel,
  playerSeat,
  playerSeatIndex,
  seatHandLabel,
  startHand,
  tableSizeFromRng,
  toCall,
  type PokerHand,
  type TableSeatInput,
} from "@/lib/game/poker";
import {
  applyDailyGrant,
  backToVillage,
  buyBlueprint,
  buyMaterial,
  buyWeapon,
  craftWeapon,
  createNewGame,
  equipWeapon,
  loadGame,
  saveGame,
  selectWorld,
  settlePokerOutcome,
  simulateBrokeGrant,
  simulateDemonPoker,
  simulateUnlockReady,
} from "@/lib/game/survival";
import type { ArenaPickup, GameState, PlayerAction, WorldId } from "@/lib/game/types";
import { pokerXp, worldById } from "@/lib/game/worlds";

function displaySeatName(seats: PokerHand["seats"], index: number): string {
  const seat = seats[index];
  if (!seat) return "对方";
  if (seat.isPlayer) return seat.name;
  const order = seats.filter((row) => !row.isPlayer).findIndex((row) => row.id === seat.id);
  return paperCastBySeat(Math.max(0, order)).name;
}

function settleFinishedHand(state: GameState, finished: PokerHand): GameState {
  const playerIndex = playerSeatIndex(finished);
  const remaining = finished.seats[playerIndex].stack;
  const delta = remaining - state.buyIn;
  const playerWon = finished.winners.includes(playerIndex);
  const split = playerWon && finished.winners.length > 1;
  const winnerNames = finished.winners.map((index) => displaySeatName(finished.seats, index));
  const levelBefore = state.level;
  const potGold = finished.history.reduce((sum, row) => sum + (row.amount ?? 0), 0);
  const showdown = finished.board.length >= 5 || finished.street === "showdown";
  const withOutcome = settlePokerOutcome(state, remaining, playerWon && !split, split, potGold, showdown);
  const stats = { ...withOutcome.stats };
  for (const seat of finished.seats) {
    if (!seat.opponentId) continue;
    const row = { ...stats[seat.opponentId] };
    row.hands += 1;
    stats[seat.opponentId] = row;
  }
  const unlockedWorld =
    withOutcome.unlockedWorlds.find((id) => !state.unlockedWorlds.includes(id)) ?? null;
  return {
    ...withOutcome,
    stats,
    lastResult: {
      won: playerWon && finished.winners.length === 1,
      split,
      delta,
      playerLabel: finished.board.length >= 3 ? playerHandLabel(finished) : "未摊牌",
      winnerLabel:
        finished.winners.length === 0
          ? "无人摊牌"
          : finished.winners
              .map((index) =>
                finished.board.length >= 5 || finished.street === "showdown"
                  ? `${displaySeatName(finished.seats, index)} ${seatHandLabel(finished, index)}`
                  : displaySeatName(finished.seats, index),
              )
              .join("、"),
      winnerNames,
      pot: Math.abs(delta) || finished.history.reduce((sum, row) => sum + (row.amount ?? 0), 0),
      tableSize: finished.seats.length,
      special: state.specialHand,
      worldId: state.currentWorld,
      xpGain: pokerXp(state.currentWorld, playerWon && !split),
      levelBefore,
      levelAfter: withOutcome.level,
      worldStreak: withOutcome.worldStreaks[state.currentWorld] ?? 0,
      unlockedWorld,
    },
    screen: "result",
  };
}

function buildTable(buyIn: number, worldId: WorldId, special: boolean, rng = Math.random): TableSeatInput[] {
  const world = worldById(worldId);
  const size = tableSizeFromRng(rng);
  const seats: TableSeatInput[] = [
    {
      id: "player",
      name: "你",
      opponentId: null,
      isPlayer: true,
      stack: buyIn,
    },
  ];
  for (let i = 0; i < size - 1; i += 1) {
    const opponentId = TABLE_CAST[i];
    const swing = special ? 1.05 + rng() * 0.45 : 0.75 + rng() * 0.5;
    seats.push({
      id: `ai-${i}`,
      name: world.tableNames[i] ?? `牌手${i + 1}`,
      opponentId,
      isPlayer: false,
      stack: Math.max(world.minBuyIn, Math.round(buyIn * swing)),
    });
  }
  return seats;
}

function settleDuelGame(state: GameState, won: boolean, rewardMult: number, buyInGold: number, elite: boolean): GameState {
  const today = new Date().toISOString().slice(0, 10);
  const winsToday = state.duelDay?.day === today ? state.duelDay.wins : 0;
  const prize = duelReward(winsToday, elite);
  const reward = won ? buyInGold + Math.round(prize.goldBonusBb * worldById(state.currentWorld).bigBlind * rewardMult) : 0;
  const worldWins = { ...state.worldWins };
  if (won && prize.countsWin) worldWins[state.currentWorld] = (worldWins[state.currentWorld] ?? 0) + 1;
  return {
    ...state, gold: state.gold + reward,
    reputation: (state.reputation ?? 0) + (won ? prize.reputation : 0),
    worldWins, activeDuel: null,
    duelDay: won ? { day: today, wins: winsToday + 1 } : state.duelDay,
    screen: "village" as const,
    log: [won ? `Boss 单挑${elite ? "精英" : ""}获胜，带回 ${reward} 金，声望 +${prize.reputation}${prize.rate < 1 ? "（今日衰减）" : ""}。` : "Boss 单挑落败，买入打光了。", ...state.log].slice(0, 12),
  };
}

export function GameApp() {
  const [game, setGame] = useState<GameState>(() => ({ ...createNewGame(), screen: "village" as const }));
  const [hand, setHand] = useState<PokerHand | null>(null);
  const [ready, setReady] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [tableReady, setTableReady] = useState(true);
  const [debug, setDebug] = useState(false);
  const [duel, setDuel] = useState<{ animal: BossAnimalId; buyInBb: number; elite: boolean; buyInGold: number; initialState: DuelState | null; settled?: boolean } | null>(null);
  const settledHand = useRef<PokerHand | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const saved = loadGame();
      if (saved) {
        setGame(applyDailyGrant({ ...saved, screen: "village" as const, activeCombat: null, specialHand: false }));
        const restored = deserializeDuel(saved.activeDuel);
        if (restored && saved.activeDuel && restored.status !== "fighting") {
          // 旧存档停在已结束未结算：恢复时补结算，不丢买入奖励
          setGame((state) => settleDuelGame(state, restored.status === "won", restored.rewardMult, saved.activeDuel!.buyInGold, saved.activeDuel!.elite));
        } else if (restored && saved.activeDuel) {
          setDuel({
            animal: restored.animal, buyInBb: saved.activeDuel.buyInBb,
            elite: saved.activeDuel.elite, buyInGold: saved.activeDuel.buyInGold,
            initialState: restored,
          });
        }
      } else {
        setGame((state) => applyDailyGrant(state));
        setShowHint(true);
      }
      setDebug(new URLSearchParams(window.location.search).get("debug") === "1");
      setReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (ready) saveGame(game);
  }, [game, ready]);

  // AI 决策与思考时长同步算好：倒计时环要与实际思考时长对齐，不能等 effect 里才知道
  const aiPlan = useMemo(() => {
    if (!hand || hand.handOver || !tableReady) return null;
    const actor = hand.seats[hand.toAct];
    if (!actor || actor.isPlayer) return null;
    const view = {
      opponentId: actor.opponentId ?? "akun",
      hole: actor.hole,
      board: hand.board,
      street: hand.street,
      pot: hand.pot,
      aiStack: actor.stack,
      playerStack: playerSeat(hand).stack,
      aiBet: actor.bet,
      playerBet: playerSeat(hand).bet,
      toCall: toCall(hand, hand.toAct),
      canCheck: toCall(hand, hand.toAct) === 0,
      minRaiseTo: minRaiseTo(hand, hand.toAct),
      maxRaiseTo: maxRaiseTo(hand, hand.toAct),
      liveOpponents: hand.seats.filter((seat) => !seat.folded).length - 1,
      hard: game.specialHand,
    };
    const action = decideAiAction(view);
    const wait = thinkTimeMs(view.opponentId, actor.hole, hand.board, action);
    return { action, wait, opponentId: actor.opponentId };
  }, [hand, tableReady, game.specialHand]);

  useEffect(() => {
    if (!hand || hand.handOver || !aiPlan) return;
    const { action, wait } = aiPlan;
    const timer = window.setTimeout(() => {
      if (hand.handOver) return;
      const currentActor = hand.seats[hand.toAct];
      if (!currentActor || currentActor.isPlayer) return;
      const next = applyAction(hand, hand.toAct, action, wait);
      setHand(next);
      setGame((state) => {
        const stats = { ...state.stats };
        if (currentActor.opponentId) {
          const row = { ...stats[currentActor.opponentId] };
          recordAction(row, action);
          stats[currentActor.opponentId] = row;
        }
        return { ...state, stats };
      });
    }, wait);
    return () => window.clearTimeout(timer);
  }, [hand, aiPlan]);

  // 摊牌结算停留：不再自动跳转，等玩家看清赢家/牌型后点「继续」再结算（leaveTable 的 handOver 分支）

  const world = worldById(game.currentWorld);
  const panic = useMemo(() => {
    const lines: string[] = [];
    if (game.gold < world.minBuyIn) lines.push("金币不够入座。可以去割草，或等今日补助。");
    if (game.gold <= 0) lines.push("金币见底。每日登录会补一些金币。");
    return lines;
  }, [game.gold, world.minBuyIn]);

  function sitDown(buyIn: number) {
    const current = worldById(game.currentWorld);
    const special = game.currentWorld === "demon";
    const nextHand = startHand({
      seats: buildTable(buyIn, game.currentWorld, special),
      smallBlind: current.smallBlind,
      bigBlind: current.bigBlind,
    });
    settledHand.current = null;
    setTableReady(false);
    setHand(nextHand);
    setGame((state) => ({ ...state, buyIn, specialHand: special, screen: "poker" as const }));
    window.setTimeout(() => setTableReady(true), 980);
  }

  function startDuel(animal: BossAnimalId, buyInBb: number, elite: boolean) {
    const buyInGold = buyInBb * worldById(game.currentWorld).bigBlind;
    if (game.gold < buyInGold) return;
    setGame((state) => ({ ...state, gold: state.gold - buyInGold, screen: "village" as const }));
    setDuel({ animal, buyInBb, elite, buyInGold, initialState: null });
  }

  function finishDuel(won: boolean, rewardMult: number) {
    // 结算立即落盘（清 activeDuel+发奖），界面停留展示由场景延时关闭，刷新不丢奖励
    setDuel((current) => {
      if (!current || current.settled) return current;
      setGame((state) => settleDuelGame(state, won, rewardMult, current.buyInGold, current.elite));
      return { ...current, settled: true };
    });
  }

  function leaveDuel(refundGold: number) {
    setDuel(null);
    setGame((state) => ({
      ...state, gold: state.gold + refundGold, activeDuel: null, screen: "village" as const,
      log: [`认输回村，按剩余生命池退还 ${refundGold} 金。`, ...state.log].slice(0, 12),
    }));
  }

  function act(action: PlayerAction) {
    if (!hand) return;
    const index = playerSeatIndex(hand);
    const next = applyAction(hand, index, action);
    setHand(next);
  }

  // 离桌：未打完按弃牌结算——身后筹码带回，已投入底池的注留下；金币不蒸发也不白退
  function leaveTable() {
    if (!hand) return;
    if (hand.handOver) {
      settledHand.current = hand;
      setGame((state) => (state.screen === "poker" ? settleFinishedHand(state, hand) : state));
      return;
    }
    settledHand.current = hand;
    const remaining = playerSeat(hand).stack;
    setHand(null);
    setGame((state) => backToVillage(settlePokerOutcome(state, remaining, false, false)));
  }

  // 战斗撤退：不扣金币不给经验，临时拾取按规则不带走
  function leaveCombat() {
    setGame((state) =>
      state.screen === "combat"
        ? { ...state, screen: "village" as const, activeCombat: null }
        : state,
    );
  }

  function finishResult() {
    settledHand.current = null;
    setHand(null);
    setGame((state) => backToVillage(state));
  }

  const hubVisible = game.screen === "village" || game.screen === "shop" || game.screen === "buyin";

  return (
    <main className="paper-shell min-h-dvh" data-world={game.currentWorld}>
      <div key={game.screen} className="paper-transition" aria-hidden />
      <p className="paper-rotate-hint" aria-hidden>📱 横过来玩，画面更大</p>
      <div className="paper-stage">
        {ready && showHint && hubVisible ? (
          <button type="button" onClick={() => setShowHint(false)} style={{position:"absolute",left:"50%",top:"12%",transform:"translateX(-50%)",zIndex:30,background:"#fdf3dc",border:"2px solid #4A3220",borderRadius:999,padding:"8px 16px",fontWeight:700,color:"#4A3220",boxShadow:"0 4px 0 rgba(74,50,32,.35)",cursor:"pointer"}}>👋 点牌桌入座打牌赚金，点村口小径出村割草（点我关闭）</button>
        ) : null}
        {ready && hubVisible && !duel ? (
          <HubScene
            game={game}
            panic={panic}
            debug={debug}
            overlay={game.screen === "shop" ? "shop" : game.screen === "buyin" ? "buyin" : null}
            onTable={() => setGame({ ...game, screen: "buyin", specialHand: game.currentWorld === "demon" })}
            onShop={() => setGame({ ...game, screen: "shop" })}
            onFight={() => setGame(startCombat(game))}
            onCloseOverlay={() => setGame({ ...game, screen: "village", specialHand: false })}
            onSit={sitDown}
            onDuel={startDuel}
            onEquip={(weapon) => setGame(equipWeapon(game, weapon))}
            onSelectWorld={(id) => setGame(selectWorld(game, id))}
            onBuyWeapon={(id) => setGame(buyWeapon(game, id))}
            onBuyMaterial={(id) => setGame(buyMaterial(game, id))}
            onBuyBlueprint={(id) => setGame(buyBlueprint(game, id))}
            onCraft={(id) => setGame(craftWeapon(game, id))}
            onSimUnlock={() => setGame(simulateUnlockReady(game))}
            onSimGrant={() => setGame(simulateBrokeGrant(game))}
            onSimDemon={() => setGame(simulateDemonPoker(game))}
            onSceneMode={(mode) => setGame((state) => ({ ...state, hubSceneMode: mode, hubSceneChosen: true }))}
          />
        ) : null}
        {duel ? (
          <BossDuelScene
            animal={duel.animal}
            worldId={game.currentWorld}
            buyInBb={duel.buyInBb}
            elite={duel.elite}
            buyInGold={duel.buyInGold}
            initialState={duel.initialState}
            onFinish={finishDuel}
            onClose={() => setDuel(null)}
            onLeave={leaveDuel}
            onStateChange={(state) =>
              state.status === "fighting" && !duel.settled ? setGame((game) => ({ ...game, activeDuel: serializeDuel(state, duel.buyInGold) })) : undefined
            }
          />
        ) : null}
        {!duel && game.screen === "poker" && hand ? (
          <PokerScreen
            game={game}
            hand={hand}
            dealing={!tableReady}
            thinkMs={aiPlan?.wait ?? null}
            onAct={act}
            onLeave={leaveTable}
          />
        ) : null}
        {game.screen === "result" && game.lastResult ? (
          <ResultScreen game={game} onContinue={finishResult} />
        ) : null}
        {game.screen === "combat" && game.activeCombat ? (
          <CombatScene
            key={`${game.activeCombat.worldId}-${game.activeCombat.seed}`}
            fight={game.activeCombat}
            onFinish={(won, pickups: ArenaPickup[]) => setGame((state) => finishCombat(state, won, pickups))}
            onLeave={leaveCombat}
          />
        ) : null}
        {game.screen === "combatResult" && game.lastCombat ? (
          <CombatResultScreen game={game} onContinue={finishResult} />
        ) : null}
      </div>
    </main>
  );
}

function PokerScreen({
  game,
  hand,
  dealing,
  thinkMs,
  onAct,
  onLeave,
}: {
  game: GameState;
  hand: PokerHand;
  dealing: boolean;
  thinkMs: number | null;
  onAct: (action: PlayerAction) => void;
  onLeave: () => void;
}) {
  const playerIndex = playerSeatIndex(hand);
  const player = hand.seats[playerIndex];
  const call = toCall(hand, playerIndex);
  const actions = legalActions(hand, playerIndex);
  const minRaise = minRaiseTo(hand, playerIndex);
  const maxRaise = maxRaiseTo(hand, playerIndex);
  const halfPot = Math.min(maxRaise, Math.max(minRaise, player.bet + Math.max(hand.bigBlind, Math.floor(hand.pot / 2))));
  const fullPot = Math.min(maxRaise, Math.max(minRaise, player.bet + Math.max(hand.bigBlind, hand.pot)));
  const [raiseTo, setRaiseTo] = useState(minRaise);
  const effectiveRaiseTo = Math.min(Math.max(raiseTo, minRaise), Math.max(minRaise, maxRaise));
  const waiting = dealing || (!hand.handOver && !hand.seats[hand.toAct]?.isPlayer);
  const lastAi = hand.lastActor != null ? hand.seats[hand.lastActor] : null;
  const hint = player.folded ? null : playerDrawHint(player.hole, hand.board);
  const revealShowdown = hand.handOver && hand.board.length >= 5;
  const world = worldById(game.currentWorld);
  const logs = [
    dealing ? "正在发牌" : null,
    waiting && !hand.handOver && !dealing ? `${displaySeatName(hand.seats, hand.toAct)}正在决定` : null,
    hand.handOver ? "摊牌" : null,
    lastAi && !lastAi.isPlayer && hand.lastActor != null ? `${displaySeatName(hand.seats, hand.lastActor)}刚动过` : null,
    tellText(hand.lastThinkMs ?? undefined, false),
  ].filter((line): line is string => Boolean(line));

  return (
    <section className="seatview-poker flex flex-1 flex-col" data-testid="poker-table" data-world={game.currentWorld}>
      <div className="seatview-hud">
        <button type="button" className="paper-back-btn" onClick={onLeave} data-testid="poker-leave">
          ← 回村里
        </button>
        <span className="seatview-hud-world">{game.currentWorld === "demon" ? "魔王城特殊牌" : world.name}</span>
        <span className="seatview-hud-pot">底池 {hand.pot}</span>
        <span className="seatview-hud-stack">你 {player.stack}</span>
      </div>

      <TableScene
        hand={hand}
        dealing={dealing}
        revealShowdown={revealShowdown}
        hint={hint}
        worldId={game.currentWorld}
        logs={logs}
        thinkMs={thinkMs}
      />

      {hand.handOver ? (
        <div className="paper-control-row paper-showdown-controls">
          <Button className="paper-btn-raise paper-showdown-continue" onClick={onLeave} data-testid="showdown-continue">
            继续 →
          </Button>
        </div>
      ) : (
      <div className="paper-control-row">
      <div className="paper-raise-bar" key={`${hand.street}-${hand.toAct}-${minRaise}`}>
        <label className="paper-raise-label">
          加注到 {effectiveRaiseTo}
          <input
            type="range"
            min={minRaise}
            max={Math.max(minRaise, maxRaise)}
            value={effectiveRaiseTo}
            disabled={!actions.includes("raise") || waiting}
            onChange={(event) => setRaiseTo(Number(event.target.value))}
          />
        </label>
        <div className="paper-raise-shortcuts">
          <Button
            className="paper-btn-raise"
            disabled={!actions.includes("raise") || waiting}
            onClick={() => onAct({ type: "raise", to: halfPot })}
          >
            ½池
          </Button>
          <Button
            className="paper-btn-raise"
            disabled={!actions.includes("raise") || waiting}
            onClick={() => onAct({ type: "raise", to: fullPot })}
          >
            满池
          </Button>
          <Button
            className="paper-btn-allin"
            disabled={!actions.includes("allin") || waiting}
            onClick={() => onAct({ type: "allin" })}
          >
            全下
          </Button>
        </div>
      </div>
      <div className="paper-actions seatview-actions">
        <Button
          variant="outline"
          className="paper-btn-fold"
          disabled={!actions.includes("fold") || waiting}
          onClick={() => onAct({ type: "fold" })}
        >
          弃牌
        </Button>
        <Button
          variant="outline"
          className="paper-btn-check"
          disabled={!actions.includes("check") || waiting}
          onClick={() => onAct({ type: "check" })}
        >
          过牌
        </Button>
        <Button
          className="paper-btn-call"
          disabled={!(actions.includes("call") || (actions.includes("allin") && call > 0 && player.stack <= call)) || waiting}
          onClick={() => onAct(player.stack <= call ? { type: "allin" } : { type: "call" })}
        >
          {call > 0 ? `跟 ${Math.min(call, player.stack)}` : "跟注"}
        </Button>
        <Button
          className="paper-btn-raise"
          disabled={!actions.includes("raise") || waiting}
          onClick={() => onAct({ type: "raise", to: effectiveRaiseTo })}
        >
          加注
        </Button>
      </div>
      </div>
      )}
    </section>
  );
}

function CombatResultScreen({ game, onContinue }: { game: GameState; onContinue: () => void }) {
  const result = game.lastCombat!;
  const title = result.finaleWon ? "🏆 魔王倒下了" : result.won ? "🎉 这场打赢了" : "🍂 这场没守住";
  return (
    <section className="paper-result-screen" data-testid="combat-result">
      <div className="paper-result-card">
        <p className="paper-result-kicker">{worldName(result.worldId)} · 村外守卫战</p>
        <h2 className="paper-result-title">{title}</h2>
        <div className="paper-result-pills">
          <span className="paper-result-pill is-gold">
            <span className="paper-chip paper-chip-gold" aria-hidden />
            金币 {result.goldDelta > 0 ? "+" : ""}{result.goldDelta} · 现有 {result.goldAfter}
          </span>
          <span className="paper-result-pill is-xp">⭐ 经验 +{result.xpGain}</span>
          <span className="paper-result-pill">
            等级 {result.levelBefore} → {result.levelAfter}
            {result.levelAfter > result.levelBefore ? " · 升级啦" : ""}
          </span>
          <span className="paper-result-pill">🧺 临时拾取 {result.pickups.length} 件</span>
        </div>
        <p className="paper-result-detail">
          临时拾取离场后不带走。
          {result.unlockedWorld ? `${worldName(result.unlockedWorld)}开通了，去告示牌看看。` : ""}
        </p>
        <Button className="paper-result-btn" onClick={onContinue} data-testid="combat-continue">
          回村里
        </Button>
      </div>
    </section>
  );
}

function ResultScreen({ game, onContinue }: { game: GameState; onContinue: () => void }) {
  const result = game.lastResult!;
  const title = result.split ? "🤝 这手分池" : result.won ? "🎉 底池归你" : "🍂 这手没守住";
  return (
    <section className="paper-result-screen" data-testid="hand-result">
      <div className="paper-result-card">
        <p className="paper-result-kicker">
          {result.special ? "特殊牌 · " : ""}{worldName(result.worldId)} · {result.tableSize} 人桌
        </p>
        <h2 className="paper-result-title">{title}</h2>
        <div className="paper-result-pills">
          <span className="paper-result-pill">🃏 你的牌 · {result.playerLabel}</span>
          <span className="paper-result-pill is-gold">
            <span className="paper-chip paper-chip-gold" aria-hidden />
            金币 {result.delta > 0 ? "+" : ""}{result.delta}
          </span>
          <span className="paper-result-pill is-xp">⭐ 经验 +{result.xpGain}</span>
          <span className="paper-result-pill">
            等级 {result.levelBefore} → {result.levelAfter}
            {result.levelAfter > result.levelBefore ? " · 升级啦" : ""}
          </span>
        </div>
        <p className="paper-result-detail">
          赢家：{result.winnerLabel}。
          {result.unlockedWorld
            ? `${worldName(result.unlockedWorld)}开通了，去告示牌看看。`
            : `当前连胜 ${result.worldStreak}。`}
        </p>
        <Button className="paper-result-btn" onClick={onContinue}>
          回村里
        </Button>
      </div>
    </section>
  );
}
