"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { CombatScene } from "@/components/game/combat-scene";
import { HubScene } from "@/components/game/hub-scene";
import { PaperAsset } from "@/components/game/paper-asset";
import { paperCastBySeat, WORLD_BG } from "@/components/game/paper-looks";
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

const STREET_LABEL: Record<PokerHand["street"], string> = {
  preflop: "翻牌前",
  flop: "翻牌",
  turn: "转牌",
  river: "河牌",
  showdown: "摊牌",
};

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
      <div
        className={
          game.screen === "poker" || game.screen === "combat" || hubVisible
            ? "mx-auto flex min-h-dvh w-full max-w-[430px] flex-col"
            : "mx-auto flex min-h-dvh w-full max-w-[430px] flex-col px-3 py-4"
        }
      >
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
    <section className="flex flex-1 flex-col justify-center gap-6 py-8" data-testid="title-screen">
      <PaperAsset
        className="title-hero"
        src={WORLD_BG.village}
        alt="新手村纸景"
        label="纸牌小镇"
        emoji="🏘️"
        width={320}
        height={180}
      />
      <div>
        <p className="text-sm font-bold tracking-[0.3em] text-[var(--world-deep)]">异界牌桌</p>
        <h1 className="mt-3 text-4xl leading-tight">纸牌小镇</h1>
        <p className="mt-4 text-[15px] leading-6">
          你跌进一个推崇扑克的异世界。先听开场，再进新手村。之后是精灵林、矮人矿城、树人古森、兽人荒原、龙裔火山，最后到魔王城。
        </p>
      </div>
      <div className="flex flex-col gap-3">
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
    <section className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4 py-8" data-testid="story-screen">
      <p className="text-sm font-bold tracking-[0.3em] text-[var(--world-deep)]">
        开场 · {game.storyStep + 1}/{STORY_PAGES.length}
      </p>
      <h2 className="text-3xl">跌入异界</h2>
      <p className="leading-6">{page}</p>
      <Button className="w-fit" onClick={onNext} data-testid="story-next">
        {last ? "走进新手村" : "继续"}
      </Button>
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

  return (
    <section className="seatview-poker flex flex-1 flex-col" data-testid="poker-table" data-world={game.currentWorld}>
      <div className="seatview-hud">
        <div>
          <p className="text-sm font-bold tracking-[0.04em] whitespace-nowrap">
            {game.currentWorld === "demon" ? "魔王城特殊牌 · " : `${world.name} · `}
            {hand.seats.length} 人桌 · {STREET_LABEL[hand.street]}
          </p>
          <p className="text-sm">{tellText(hand.lastThinkMs ?? undefined, false)}</p>
          {waiting && !hand.handOver ? (
            <p className="text-sm">{dealing ? "正在发牌。" : `${displaySeatName(hand.seats, hand.toAct)}正在决定。`}</p>
          ) : null}
          {hand.handOver ? <p className="text-sm">摊牌。</p> : null}
          {lastAi && !lastAi.isPlayer && hand.lastActor != null ? (
            <p className="text-sm">{displaySeatName(hand.seats, hand.lastActor)}刚动过。</p>
          ) : null}
        </div>
        <div className="paper-hud justify-end text-right">
          <ResourcePill label="你余" value={player.stack} warn={false} />
          <ResourcePill label="底池" value={hand.pot} warn={false} />
          <ResourcePill label="身上" value={game.gold} warn={false} />
        </div>
      </div>

      <TableScene
        hand={hand}
        dealing={dealing}
        revealShowdown={revealShowdown}
        hint={hint}
        worldId={game.currentWorld}
      />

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
    </section>
  );
}

function ResourcePill({ label, value, warn }: { label: string; value: number; warn: boolean }) {
  return (
    <div className={`paper-pill ${warn ? "is-warn" : ""}`}>
      {label} {value}
    </div>
  );
}

function CombatResultScreen({ game, onContinue }: { game: GameState; onContinue: () => void }) {
  const result = game.lastCombat!;
  return (
    <section className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4" data-testid="combat-result">
      <p className="text-sm font-bold tracking-[0.3em]">{worldName(result.worldId)}</p>
      <h2 className="text-3xl">{result.finaleWon ? "魔王倒下了" : result.won ? "这场打赢了" : "这场没守住"}</h2>
      <p className="leading-6">
        金币变化 {result.goldDelta > 0 ? "+" : ""}
        {result.goldDelta}，现在 {result.goldAfter} 金。经验 +{result.xpGain}，等级 {result.levelBefore} → {result.levelAfter}。
        本场临时拾取 {result.pickups.length} 件，离场后不带走。
        {result.unlockedWorld ? ` ${worldName(result.unlockedWorld)}开通了。` : ""}
      </p>
      <Button className="w-fit" onClick={onContinue} data-testid="combat-continue">
        继续
      </Button>
    </section>
  );
}

function ResultScreen({ game, onContinue }: { game: GameState; onContinue: () => void }) {
  const result = game.lastResult!;
  const title = result.split ? "这手分池" : result.won ? "底池归你" : "这手没守住";
  const extra = result.unlockedWorld
    ? ` ${worldName(result.unlockedWorld)}开通了。`
    : ` 连胜 ${result.worldStreak}。`;
  return (
    <NoticeScreen
      kicker={`${result.special ? "特殊牌 · " : ""}${worldName(result.worldId)} · ${result.tableSize} 人桌`}
      title={title}
      detail={`${result.playerLabel}。赢家：${result.winnerLabel}。金币变化 ${result.delta > 0 ? "+" : ""}${result.delta}。经验已入账，等级 ${result.levelBefore} → ${result.levelAfter}。${extra}`}
      onContinue={onContinue}
    />
  );
}

function NoticeScreen({
  kicker,
  title,
  detail,
  onContinue,
  action = "继续",
}: {
  kicker: string;
  title: string;
  detail: string;
  onContinue: () => void;
  action?: string;
}) {
  return (
    <section className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4" data-testid="hand-result">
      <p className="text-sm font-bold tracking-[0.3em]">{kicker}</p>
      <h2 className="text-3xl">{title}</h2>
      <p className="leading-6">{detail}</p>
      <Button className="w-fit" onClick={onContinue}>
        {action}
      </Button>
    </section>
  );
}
