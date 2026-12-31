"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { CombatScene } from "@/components/game/combat-scene";
import { VillageScene } from "@/components/game/pixel-art";
import { TableScene } from "@/components/game/table-scene";
import { decideAiAction, recordAction, tellText, thinkTimeMs } from "@/lib/game/ai";
import { finishCombat, startCombat, worldName } from "@/lib/game/combat";
import { playerDrawHint } from "@/lib/game/draws";
import { OPPONENTS, TABLE_CAST } from "@/lib/game/opponents";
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
  buyInOptions,
  buyMaterial,
  buyWeapon,
  canFight,
  canSit,
  combatPower,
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
  unlockStatus,
  worldBuyIn,
} from "@/lib/game/survival";
import type { ArenaPickup, BlueprintId, GameState, MaterialId, PlayerAction, WeaponId, WorldId } from "@/lib/game/types";
import {
  BLUEPRINT_IDS,
  BLUEPRINT_INFO,
  canCraft,
  MATERIAL_IDS,
  MATERIAL_INFO,
  SHOP_WEAPON_IDS,
  WEAPON_IDS,
  WEAPON_INFO,
} from "@/lib/game/weapons";
import { levelStats, pokerXp, WORLD_ORDER, worldById, xpToNext } from "@/lib/game/worlds";

const STREET_LABEL: Record<PokerHand["street"], string> = {
  preflop: "翻牌前",
  flop: "翻牌",
  turn: "转牌",
  river: "河牌",
  showdown: "摊牌",
};

function settleFinishedHand(state: GameState, finished: PokerHand): GameState {
  const playerIndex = playerSeatIndex(finished);
  const remaining = finished.seats[playerIndex].stack;
  const delta = remaining - state.buyIn;
  const playerWon = finished.winners.includes(playerIndex);
  const split = playerWon && finished.winners.length > 1;
  const winnerNames = finished.winners.map((index) => finished.seats[index].name);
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
                  ? `${finished.seats[index].name} ${seatHandLabel(finished, index)}`
                  : finished.seats[index].name,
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

  return (
    <main className="pixel-shell min-h-screen bg-[#140e0a] text-[#f0e2c4]">
      <div
        className={
          game.screen === "poker" || game.screen === "combat"
            ? "flex min-h-screen w-full flex-col"
            : "mx-auto flex min-h-screen w-full max-w-6xl flex-col px-2 py-3 sm:px-6 sm:py-5"
        }
      >
        {game.screen !== "title" &&
        game.screen !== "story" &&
        game.screen !== "poker" &&
        game.screen !== "combat" ? (
          <TopBar game={game} />
        ) : null}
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
        {game.screen === "village" ? (
          <VillageScreen
            game={game}
            panic={panic}
            debug={debug}
            onTable={() => setGame({ ...game, screen: "buyin", specialHand: game.currentWorld === "demon" })}
            onShop={() => setGame({ ...game, screen: "shop" })}
            onFight={() => setGame(startCombat(game))}
            onEquip={(weapon) => setGame(equipWeapon(game, weapon))}
            onSelectWorld={(id) => setGame(selectWorld(game, id))}
            onSimUnlock={() => setGame(simulateUnlockReady(game))}
            onSimGrant={() => setGame(simulateBrokeGrant(game))}
            onSimDemon={() => setGame(simulateDemonPoker(game))}
          />
        ) : null}
        {game.screen === "shop" ? (
          <ShopScreen
            game={game}
            onBack={() => setGame({ ...game, screen: "village" })}
            onBuyWeapon={(id) => setGame(buyWeapon(game, id))}
            onBuyMaterial={(id) => setGame(buyMaterial(game, id))}
            onBuyBlueprint={(id) => setGame(buyBlueprint(game, id))}
            onCraft={(id) => setGame(craftWeapon(game, id))}
            onEquip={(id) => setGame(equipWeapon(game, id))}
          />
        ) : null}
        {game.screen === "buyin" ? (
          <BuyInScreen
            game={game}
            onBack={() => setGame({ ...game, screen: "village", specialHand: false })}
            onSit={sitDown}
          />
        ) : null}
        {game.screen === "poker" && hand ? (
          <PokerScreen game={game} hand={hand} dealing={!tableReady} onAct={act} />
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
      <VillageScene worldId="village" />
      <div className="max-w-2xl">
        <p className="text-[12px] tracking-[0.3em] text-[#c4a574]">异界牌桌</p>
        <h1 className="mt-3 text-4xl leading-tight text-[#f6e7c1] sm:text-5xl">异界牌徒</h1>
        <p className="mt-4 max-w-xl text-[12px] leading-6 text-[#d8c39a] sm:text-[14px]">
          你跌进一个推崇扑克的异世界。先听开场，再进新手村。之后是精灵林、矮人矿城、树人古森、兽人荒原、龙裔火山，最后到魔王城。每处有自己的牌桌和怪物。开通下一处要连胜、等级，并打倒当地头目。
        </p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button size="lg" className="pixel-btn h-11 bg-[#c9843a] px-5 text-[#1a1008] hover:bg-[#e0a45a]" onClick={onStart} data-testid="start-button">
          开始旅程
        </Button>
        {hasSave ? (
          <Button
            size="lg"
            variant="outline"
            className="pixel-btn h-11 border-[#8a6840] bg-transparent px-5 text-[#f0e2c4]"
            onClick={onContinue}
            data-testid="continue-button"
          >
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
      <p className="text-[12px] tracking-[0.3em] text-[#c4a574]">开场 · {game.storyStep + 1}/{STORY_PAGES.length}</p>
      <h2 className="text-3xl">跌入异界</h2>
      <p className="leading-6 text-[#d8c39a]">{page}</p>
      <Button className="pixel-btn w-fit bg-[#c9843a] text-[#1a1008] hover:bg-[#e0a45a]" onClick={onNext} data-testid="story-next">
        {last ? "走进新手村" : "继续"}
      </Button>
    </section>
  );
}

function TopBar({ game }: { game: GameState }) {
  const weapon = WEAPON_INFO[game.equippedWeapon];
  const stats = levelStats(game.level);
  return (
    <header className="mb-3 flex flex-col gap-2 border-b-4 border-[#3b2a1c] pb-3 sm:mb-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-[12px] tracking-[0.3em] text-[#c4a574]">异界牌徒</p>
        <h2 className="text-2xl text-[#f6e7c1]">{worldName(game.currentWorld)}</h2>
      </div>
      <div className="pixel-hud">
        <ResourcePill label="金币" value={game.gold} warn={game.gold < worldBuyIn(game.currentWorld)} />
        <span className="pixel-pill" data-testid="player-level">
          等级 {game.level} · 经验 {game.xp}/{xpToNext(game.level)}
        </span>
        <span className="pixel-pill" data-testid="combat-power">
          战力 {combatPower(game)}
        </span>
        <span className="pixel-pill" data-testid="level-stats">
          伤+{stats.damage} 弹+{stats.extraPellets}
        </span>
        <span className="pixel-pill" data-testid="equipped-weapon">
          {weapon.name}
        </span>
        <span className="pixel-pill" data-testid="win-streak">
          连胜 {game.worldStreaks[game.currentWorld] ?? 0}
        </span>
      </div>
    </header>
  );
}

function ResourcePill({ label, value, warn }: { label: string; value: number; warn: boolean }) {
  return (
    <div className={`pixel-pill ${warn ? "is-warn" : ""}`}>
      {label} {value}
    </div>
  );
}

function VillageScreen({
  game,
  panic,
  debug,
  onTable,
  onShop,
  onFight,
  onEquip,
  onSelectWorld,
  onSimUnlock,
  onSimGrant,
  onSimDemon,
}: {
  game: GameState;
  panic: string[];
  debug: boolean;
  onTable: () => void;
  onShop: () => void;
  onFight: () => void;
  onEquip: (weapon: WeaponId) => void;
  onSelectWorld: (id: WorldId) => void;
  onSimUnlock: () => void;
  onSimGrant: () => void;
  onSimDemon: () => void;
}) {
  const world = worldById(game.currentWorld);
  const seated = canSit(game);
  const fightReady = canFight(game);
  const stats = levelStats(game.level);
  return (
    <div className="grid gap-3 lg:grid-cols-[1.4fr_0.8fr] lg:gap-5" data-testid="village-screen">
      <section className="space-y-3">
        <VillageScene worldId={game.currentWorld} />
        {game.grantNotice ? (
          <div className="pixel-panel px-3 py-2 text-[12px] text-[#f6e7c1]" data-testid="grant-notice">
            {game.grantNotice}
          </div>
        ) : null}
        {game.finaleWon ? (
          <div className="pixel-panel px-3 py-2 text-[12px] text-[#f6e7c1]" data-testid="finale-won">
            魔王已倒。异界牌徒的终局打完了。
          </div>
        ) : null}
        {panic.length > 0 ? (
          <div className="pixel-panel px-3 py-2 text-[12px] text-[#ffd2c4]">{panic.join(" ")}</div>
        ) : (
          <p className="text-[12px] leading-6 text-[#d8c39a]">
            当前在{world.name}。牌桌带入 {world.minBuyIn} 金，盲注 {world.smallBlind}/{world.bigBlind}。升级会提高伤害、射速、弹数和移速。
          </p>
        )}
        <div className="pixel-panel p-3" data-testid="world-map">
          <h3 className="text-[16px] text-[#f6e7c1]">异界地图</h3>
          <p className="mt-1 text-[12px] text-[#cbb892]">开通下一处要连胜、等级，并打倒当前头目。</p>
          <div className="mt-3 space-y-2">
            {WORLD_ORDER.map((id) => {
              const info = worldById(id);
              const status = unlockStatus(game, id);
              const current = game.currentWorld === id;
              return (
                <Button
                  key={id}
                  variant="outline"
                  className="pixel-btn h-auto min-h-11 w-full justify-start whitespace-normal border-[#5a4330] bg-transparent py-2 text-left text-[#f0e2c4]"
                  disabled={!status.unlocked}
                  onClick={() => onSelectWorld(id)}
                  data-testid={`world-${id}`}
                  data-locked={status.unlocked ? "0" : "1"}
                >
                  {info.name}
                  {current ? " · 当前" : ""}
                  {status.unlocked ? ` · 带入 ${info.minBuyIn}` : ` · ${status.reason}`}
                </Button>
              );
            })}
          </div>
        </div>
        <div className="pixel-panel p-3">
          <h3 className="text-[16px] text-[#f6e7c1]">{world.name}牌桌</h3>
          <p className="mt-1 text-[12px] text-[#cbb892]">
            五到七人。盲注 {world.smallBlind}/{world.bigBlind} 金。最低带入 {world.minBuyIn} 金。
          </p>
          <p className="mt-2 text-[12px] leading-6 text-[#d8c39a]">{world.blurb}</p>
          {game.currentWorld === "demon" ? (
            <p className="mt-2 text-[12px] text-[#d8c39a]">魔王城先打特殊牌。赢了才能去割草打魔王。</p>
          ) : null}
          <Button
            className="pixel-btn mt-3 w-full bg-[#c9843a] text-[#1a1008] hover:bg-[#e0a45a]"
            disabled={!seated}
            onClick={onTable}
            data-testid="sit-button"
          >
            {seated
              ? `${game.currentWorld === "demon" ? "特殊牌" : "入座"} · 现有 ${game.gold} 金`
              : `金币不足 ${world.minBuyIn}，先去开战或等补助`}
          </Button>
        </div>
        <Button
          className="pixel-btn h-11 w-full bg-[#c9843a] text-[#1a1008] hover:bg-[#e0a45a]"
          onClick={onShop}
          data-testid="shop-button"
        >
          进商店
        </Button>
        <div className="pixel-panel p-3" data-testid="combat-panel">
          <h3 className="text-[16px] text-[#f6e7c1]">{world.name}割草</h3>
          <p className="mt-1 text-[12px] text-[#cbb892]">
            {world.enemyName}成波涌来，最后是{world.bossName}。手上是{WEAPON_INFO[game.equippedWeapon].name}。
          </p>
          <p className="mt-2 text-[12px] leading-6 text-[#d8c39a]">
            场上掉落只在本场有效。赢了拿金币和经验。等级 {game.level}，伤害 +{stats.damage}，额外弹数 {stats.extraPellets}。
          </p>
          {game.currentWorld === "demon" && !game.demonPokerWon ? (
            <p className="mt-2 text-[12px] text-[#ffd2c4]">先赢魔王城特殊牌，才能开战。</p>
          ) : null}
          <Button
            className="pixel-btn mt-3 w-full bg-[#8d5a2b] text-[#f6e7c1] hover:bg-[#a56c36]"
            onClick={onFight}
            disabled={!fightReady}
            data-testid="fight-button"
          >
            {fightReady ? `开战 · ${world.enemyName}` : game.finaleWon ? "终局已完成" : "先赢特殊牌"}
          </Button>
        </div>
        {debug ? (
          <div className="pixel-panel space-y-2 p-3" data-testid="debug-panel">
            <p className="text-[12px] text-[#c4a574]">调试</p>
            <Button className="pixel-btn w-full" onClick={onSimUnlock} data-testid="sim-unlock">
              模拟开通下一处
            </Button>
            <Button className="pixel-btn w-full" onClick={onSimGrant} data-testid="sim-grant">
              模拟金币清零并领补助
            </Button>
            <Button className="pixel-btn w-full" onClick={onSimDemon} data-testid="sim-demon">
              模拟魔王城特殊牌胜利
            </Button>
          </div>
        ) : null}
      </section>
      <aside className="space-y-3">
        <div className="pixel-panel p-3" data-testid="village-shop">
          <h3 className="text-[16px] text-[#f6e7c1]">商店门口</h3>
          <p className="mt-1 text-[12px] text-[#cbb892]">武器、材料和图纸都在店里。高品质现货很贵。</p>
          <Button
            variant="outline"
            className="pixel-btn mt-3 h-11 w-full border-[#8a6840] bg-transparent text-[#f0e2c4]"
            onClick={onShop}
          >
            进去看看
          </Button>
        </div>
        <div className="pixel-panel p-3" data-testid="weapon-rack">
          <h3 className="text-[16px] text-[#f6e7c1]">武器架</h3>
          <div className="mt-2 space-y-2">
            {WEAPON_IDS.filter((id) => game.weapons.includes(id)).map((id) => (
              <TradeRow
                key={id}
                label={
                  game.equippedWeapon === id
                    ? `${WEAPON_INFO[id].name} · 手上`
                    : `${WEAPON_INFO[id].name} · 换上`
                }
                onClick={() => onEquip(id)}
                disabled={game.equippedWeapon === id}
                testId={`equip-${id}`}
              />
            ))}
          </div>
        </div>
        <div className="pixel-panel p-3">
          <h3 className="text-[16px] text-[#f6e7c1]">材料</h3>
          <div className="mt-2 space-y-2 text-[12px] text-[#d8c39a]">
            {MATERIAL_IDS.map((id) => (
              <p key={id}>
                {MATERIAL_INFO[id].name} {game.materials[id]}
              </p>
            ))}
          </div>
        </div>
        <div className="pixel-panel p-3">
          <h3 className="text-[16px] text-[#f6e7c1]">近况</h3>
          <div className="mt-2 space-y-2 text-[12px] text-[#d8c39a]">
            {game.log.map((line, index) => (
              <p key={`${index}-${line}`}>{line}</p>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}

function ShopScreen({
  game,
  onBack,
  onBuyWeapon,
  onBuyMaterial,
  onBuyBlueprint,
  onCraft,
  onEquip,
}: {
  game: GameState;
  onBack: () => void;
  onBuyWeapon: (id: WeaponId) => void;
  onBuyMaterial: (id: MaterialId) => void;
  onBuyBlueprint: (id: BlueprintId) => void;
  onCraft: (id: BlueprintId) => void;
  onEquip: (id: WeaponId) => void;
}) {
  return (
    <section className="space-y-3 overflow-x-hidden" data-testid="shop-screen">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[12px] tracking-[0.3em] text-[#c4a574]">村里商店</p>
        <Button variant="ghost" className="pixel-btn w-fit text-[#d8c39a]" onClick={onBack} data-testid="shop-back">
          回村里
        </Button>
      </div>
      <h2 className="text-3xl">武器、材料和图纸</h2>
      <p className="text-[12px] leading-6 text-[#d8c39a]">
        现货随时能买。高品质很贵。图纸加材料可以自己打，比直接买现货便宜。
      </p>
      <div className="grid gap-3 lg:grid-cols-3">
        <div className="pixel-panel p-3">
          <h3 className="text-[16px] text-[#f6e7c1]">武器</h3>
          <div className="mt-3 space-y-2">
            {SHOP_WEAPON_IDS.map((id) => {
              const item = WEAPON_INFO[id];
              const owned = game.weapons.includes(id);
              return (
                <TradeRow
                  key={id}
                  label={
                    owned
                      ? `${item.name} · 已有`
                      : `${item.name} · ${item.price} 金 · ${item.detail}`
                  }
                  onClick={() => (owned ? onEquip(id) : onBuyWeapon(id))}
                  disabled={owned ? game.equippedWeapon === id : game.gold < item.price}
                  testId={`buy-weapon-${id}`}
                />
              );
            })}
          </div>
        </div>
        <div className="pixel-panel p-3">
          <h3 className="text-[16px] text-[#f6e7c1]">材料</h3>
          <div className="mt-3 space-y-2">
            {MATERIAL_IDS.map((id) => (
              <TradeRow
                key={id}
                label={`${MATERIAL_INFO[id].name} · ${MATERIAL_INFO[id].price} 金 · 现有 ${game.materials[id]}`}
                onClick={() => onBuyMaterial(id)}
                disabled={game.gold < MATERIAL_INFO[id].price}
                testId={`buy-material-${id}`}
              />
            ))}
          </div>
        </div>
        <div className="pixel-panel p-3">
          <h3 className="text-[16px] text-[#f6e7c1]">图纸</h3>
          <div className="mt-3 space-y-2">
            {BLUEPRINT_IDS.map((id) => {
              const print = BLUEPRINT_INFO[id];
              const ownedPrint = game.blueprints[id];
              const crafted = game.weapons.includes(print.weaponId);
              return (
                <div key={id} className="space-y-2">
                  <TradeRow
                    label={
                      ownedPrint
                        ? `${print.name} · 已有`
                        : `${print.name} · ${print.price} 金`
                    }
                    onClick={() => onBuyBlueprint(id)}
                    disabled={ownedPrint || game.gold < print.price}
                    testId={`buy-print-${id}`}
                  />
                  <TradeRow
                    label={
                      crafted
                        ? `${WEAPON_INFO[print.weaponId].name} · 已打出`
                        : `按图打造 ${WEAPON_INFO[print.weaponId].name}`
                    }
                    onClick={() => onCraft(id)}
                    disabled={!canCraft(game.blueprints, game.materials, game.weapons, id)}
                    testId={`craft-${id}`}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

function TradeRow({
  label,
  onClick,
  disabled,
  testId,
}: {
  label: string;
  onClick: () => void;
  disabled: boolean;
  testId?: string;
}) {
  return (
    <Button
      variant="outline"
      className="pixel-btn h-auto min-h-11 w-full justify-start whitespace-normal border-[#5a4330] bg-transparent py-2 text-left text-[#f0e2c4]"
      disabled={disabled}
      onClick={onClick}
      data-testid={testId}
    >
      {label}
    </Button>
  );
}

function BuyInScreen({
  game,
  onBack,
  onSit,
}: {
  game: GameState;
  onBack: () => void;
  onSit: (buyIn: number) => void;
}) {
  const world = worldById(game.currentWorld);
  return (
    <section className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4" data-testid="buyin-screen">
      <p className="text-[12px] tracking-[0.3em] text-[#c4a574]">
        {game.currentWorld === "demon" ? "魔王城特殊牌" : `${world.name}牌桌`}
      </p>
      <h2 className="text-3xl">带多少金币上桌</h2>
      <p className="leading-6 text-[#d8c39a]">
        桌上五到七人。盲注 {world.smallBlind}/{world.bigBlind}。你现在有 {game.gold} 金。
        {game.currentWorld === "demon" ? " 这是终局特殊牌，赢了才能去打魔王。" : " 赢牌拿金币和经验。"}
      </p>
      <div className="flex flex-wrap gap-2">
        {buyInOptions(game.gold, game.currentWorld).map((value) => (
          <Button
            key={value}
            className="pixel-btn bg-[#c9843a] text-[#1a1008] hover:bg-[#e0a45a]"
            onClick={() => onSit(value)}
            data-testid={`buyin-${value}`}
          >
            带上 {value} 金
          </Button>
        ))}
      </div>
      <Button variant="ghost" className="pixel-btn w-fit text-[#d8c39a]" onClick={onBack}>
        先不坐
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
  const raiseSmall = Math.min(minRaiseTo(hand, playerIndex) + hand.bigBlind, maxRaiseTo(hand, playerIndex));
  const waiting = dealing || (!hand.handOver && !hand.seats[hand.toAct]?.isPlayer);
  const lastAi = hand.lastActor != null ? hand.seats[hand.lastActor] : null;
  const lastOpponent = lastAi && !lastAi.isPlayer && lastAi.opponentId ? OPPONENTS[lastAi.opponentId] : null;
  const hint = player.folded ? null : playerDrawHint(player.hole, hand.board);
  const revealShowdown = hand.handOver && hand.board.length >= 5;
  const world = worldById(game.currentWorld);

  return (
    <section className="seatview-poker flex flex-1 flex-col" data-testid="poker-table">
      <div className="seatview-hud">
        <div>
          <p className="text-[12px] tracking-[0.2em] text-[#c4a574]">
            {game.currentWorld === "demon" ? "魔王城特殊牌 · " : `${world.name} · `}
            {hand.seats.length} 人桌 · {STREET_LABEL[hand.street]}
          </p>
          <p className="text-[12px] text-[#d8c39a]">{tellText(hand.lastThinkMs ?? undefined, false)}</p>
          {waiting && !hand.handOver ? (
            <p className="text-[12px] text-[#c4a574]">
              {dealing ? "正在发牌。" : `${hand.seats[hand.toAct]?.name ?? "对方"}正在决定。`}
            </p>
          ) : null}
          {hand.handOver ? <p className="text-[12px] text-[#f6e7c1]">摊牌。</p> : null}
          {lastOpponent ? (
            <p className="text-[12px] text-[#c4a574]">{lastOpponent.name}刚动过。</p>
          ) : null}
        </div>
        <div className="pixel-hud justify-end text-right">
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

      <div className="pixel-actions seatview-actions">
        <Button
          variant="outline"
          className="pixel-btn border-[#8a6840] bg-transparent text-[#f0e2c4]"
          disabled={!actions.includes("fold") || waiting}
          onClick={() => onAct({ type: "fold" })}
        >
          弃牌
        </Button>
        <Button
          variant="outline"
          className="pixel-btn border-[#8a6840] bg-transparent text-[#f0e2c4]"
          disabled={!actions.includes("check") || waiting}
          onClick={() => onAct({ type: "check" })}
        >
          过牌
        </Button>
        <Button
          className="pixel-btn bg-[#c9843a] text-[#1a1008] hover:bg-[#e0a45a]"
          disabled={!(actions.includes("call") || (actions.includes("allin") && call > 0 && player.stack <= call)) || waiting}
          onClick={() => onAct(player.stack <= call ? { type: "allin" } : { type: "call" })}
        >
          {call > 0 ? `跟 ${Math.min(call, player.stack)}` : "跟注"}
        </Button>
        <Button
          className="pixel-btn bg-[#8d5a2b] text-[#f6e7c1] hover:bg-[#a56c36]"
          disabled={!actions.includes("raise") || waiting}
          onClick={() => onAct({ type: "raise", to: minRaiseTo(hand, playerIndex) })}
        >
          加到 {minRaiseTo(hand, playerIndex)}
        </Button>
        <Button
          className="pixel-btn bg-[#8d5a2b] text-[#f6e7c1] hover:bg-[#a56c36]"
          disabled={!actions.includes("raise") || raiseSmall <= minRaiseTo(hand, playerIndex) || waiting}
          onClick={() => onAct({ type: "raise", to: raiseSmall })}
        >
          加到 {raiseSmall}
        </Button>
        <Button
          variant="destructive"
          className="pixel-btn"
          disabled={!actions.includes("allin") || waiting}
          onClick={() => onAct({ type: "allin" })}
        >
          全下
        </Button>
      </div>
    </section>
  );
}

function CombatResultScreen({ game, onContinue }: { game: GameState; onContinue: () => void }) {
  const result = game.lastCombat!;
  return (
    <section className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4" data-testid="combat-result">
      <p className="text-[12px] tracking-[0.3em] text-[#c4a574]">{worldName(result.worldId)}</p>
      <h2 className="text-3xl">{result.finaleWon ? "魔王倒下了" : result.won ? "这场打赢了" : "这场没守住"}</h2>
      <p className="leading-6 text-[#d8c39a]">
        金币变化 {result.goldDelta > 0 ? "+" : ""}
        {result.goldDelta}，现在 {result.goldAfter} 金。经验 +{result.xpGain}，等级 {result.levelBefore} → {result.levelAfter}。
        本场临时拾取 {result.pickups.length} 件，离场后不带走。
        {result.unlockedWorld ? ` ${worldName(result.unlockedWorld)}开通了。` : ""}
      </p>
      <Button
        className="pixel-btn w-fit bg-[#c9843a] text-[#1a1008] hover:bg-[#e0a45a]"
        onClick={onContinue}
        data-testid="combat-continue"
      >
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
      <p className="text-[12px] tracking-[0.3em] text-[#c4a574]">{kicker}</p>
      <h2 className="text-3xl">{title}</h2>
      <p className="leading-6 text-[#d8c39a]">{detail}</p>
      <Button className="pixel-btn w-fit bg-[#c9843a] text-[#1a1008] hover:bg-[#e0a45a]" onClick={onContinue}>
        {action}
      </Button>
    </section>
  );
}
