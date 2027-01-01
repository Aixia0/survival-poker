"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { CombatScene } from "@/components/game/combat-scene";
import { HubScene } from "@/components/game/hub-scene";
import { PaperAsset } from "@/components/game/paper-asset";
import { paperCastBySeat, VILLAGE_LANDSCAPE_BG } from "@/components/game/paper-looks";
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
  advanceStory,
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
  STORY_PAGES,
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
  const withOutcome = settlePokerOutcome(state, remaining, playerWon && !split, split);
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

export function GameApp() {
  const [game, setGame] = useState<GameState>(() => createNewGame());
  const [hand, setHand] = useState<PokerHand | null>(null);
  const [hasSave, setHasSave] = useState(false);
  const [tableReady, setTableReady] = useState(true);
  const [debug, setDebug] = useState(false);
  const settledHand = useRef<PokerHand | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const saved = loadGame();
      setHasSave(Boolean(saved && saved.screen !== "title"));
      setDebug(new URLSearchParams(window.location.search).get("debug") === "1");
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (game.screen !== "title") saveGame(game);
  }, [game]);

  useEffect(() => {
    if (!hand || hand.handOver) return;
    if (!tableReady) return;
    const actor = hand.seats[hand.toAct];
    if (!actor || actor.isPlayer) return;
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
  }, [hand, tableReady, game.specialHand]);

  useEffect(() => {
    if (!hand?.handOver) return;
    if (settledHand.current === hand) return;
    const timer = window.setTimeout(() => {
      if (settledHand.current === hand) return;
      settledHand.current = hand;
      setGame((state) => (state.screen === "poker" ? settleFinishedHand(state, hand) : state));
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [hand]);

  const world = worldById(game.currentWorld);
  const panic = useMemo(() => {
    const lines: string[] = [];
    if (game.gold < world.minBuyIn) lines.push("金币不够入座。可以去割草，或等今日补助。");
    if (game.gold <= 0) lines.push("金币见底。每日登录会补一些金币。");
    return lines;
  }, [game.gold, world.minBuyIn]);

  function startRun() {
    const next = applyDailyGrant({ ...createNewGame(), screen: "story" as const, storyStep: 0 });
    settledHand.current = null;
    setHand(null);
    setGame(next);
    setHasSave(true);
  }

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

  function act(action: PlayerAction) {
    if (!hand) return;
    const index = playerSeatIndex(hand);
    const next = applyAction(hand, index, action);
    setHand(next);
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
        {game.screen === "title" ? (
          <TitleScreen
            hasSave={hasSave}
            onStart={startRun}
            onContinue={() => {
              const saved = loadGame();
              if (saved) {
                const restored =
                  saved.screen === "poker" || saved.screen === "combat" || saved.screen === "buyin"
                    ? { ...saved, screen: "village" as const, activeCombat: null, specialHand: false }
                    : saved.screen === "story"
                      ? saved
                      : saved;
                setGame(applyDailyGrant(restored));
              }
            }}
          />
        ) : null}
        {game.screen === "story" ? (
          <StoryScreen game={game} onNext={() => setGame(advanceStory(game))} />
        ) : null}
        {hubVisible ? (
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
            onEquip={(weapon) => setGame(equipWeapon(game, weapon))}
            onSelectWorld={(id) => setGame(selectWorld(game, id))}
            onBuyWeapon={(id) => setGame(buyWeapon(game, id))}
            onBuyMaterial={(id) => setGame(buyMaterial(game, id))}
            onBuyBlueprint={(id) => setGame(buyBlueprint(game, id))}
            onCraft={(id) => setGame(craftWeapon(game, id))}
            onSimUnlock={() => setGame(simulateUnlockReady(game))}
            onSimGrant={() => setGame(simulateBrokeGrant(game))}
            onSimDemon={() => setGame(simulateDemonPoker(game))}
          />
        ) : null}
        {game.screen === "poker" && hand ? (
          <PokerScreen
            key={`${hand.street}-${hand.toAct}-${hand.handOver ? "over" : "live"}`}
            game={game}
            hand={hand}
            dealing={!tableReady}
            onAct={act}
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
          />
        ) : null}
        {game.screen === "combatResult" && game.lastCombat ? (
          <CombatResultScreen game={game} onContinue={finishResult} />
        ) : null}
      </div>
    </main>
  );
}

function TitleScreen({
  hasSave,
  onStart,
  onContinue,
}: {
  hasSave: boolean;
  onStart: () => void;
  onContinue: () => void;
}) {
  return (
    <section className="paper-title-screen" data-testid="title-screen">
      <PaperAsset
        className="title-hero"
        src={VILLAGE_LANDSCAPE_BG}
        alt="新手村纸景"
        label="纸牌小镇"
        emoji="🏘️"
        width={320}
        height={180}
      />
      <div className="paper-title-card">
        <p className="text-sm font-bold tracking-[0.3em] text-[var(--world-deep)]">异界牌桌</p>
        <h1 className="mt-3 text-4xl leading-tight">纸牌小镇</h1>
        <p className="mt-4 text-[15px] leading-6">
          你跌进一个推崇扑克的异世界。先听开场，再进新手村。之后是精灵林、矮人矿城、树人古森、兽人荒原、龙裔火山，最后到魔王城。
        </p>
      </div>
      <div className="paper-title-actions">
        <Button size="lg" className="h-12 px-5" onClick={onStart} data-testid="start-button">
          开始旅程
        </Button>
        {hasSave ? (
          <Button size="lg" variant="outline" className="h-12 px-5" onClick={onContinue} data-testid="continue-button">
            继续上一局
          </Button>
        ) : null}
      </div>
    </section>
  );
}

function StoryScreen({ game, onNext }: { game: GameState; onNext: () => void }) {
  const page = STORY_PAGES[Math.min(game.storyStep, STORY_PAGES.length - 1)] ?? STORY_PAGES[0];
  const last = game.storyStep >= STORY_PAGES.length - 1;
  return (
    <section className="paper-result-screen" data-testid="story-screen"><div className="paper-result-card">
      <p className="text-sm font-bold tracking-[0.3em] text-[var(--world-deep)]">
        开场 · {game.storyStep + 1}/{STORY_PAGES.length}
      </p>
      <h2 className="text-3xl">跌入异界</h2>
      <p className="leading-6">{page}</p>
      <Button className="paper-result-btn" onClick={onNext} data-testid="story-next">
        {last ? "走进新手村" : "继续"}
      </Button>
      </div>
    </section>
  );
}

function PokerScreen({
  game,
  hand,
  dealing,
  onAct,
}: {
  game: GameState;
  hand: PokerHand;
  dealing: boolean;
  onAct: (action: PlayerAction) => void;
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
      />

      <div className="paper-control-row">
      <div className="paper-raise-bar">
        <label className="paper-raise-label">
          加注到 {raiseTo}
          <input
            type="range"
            min={minRaise}
            max={Math.max(minRaise, maxRaise)}
            value={Math.min(Math.max(raiseTo, minRaise), Math.max(minRaise, maxRaise))}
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
          onClick={() => onAct({ type: "raise", to: raiseTo })}
        >
          加注
        </Button>
      </div>
      </div>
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
