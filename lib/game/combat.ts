import { ARENA_WAVE_COUNT, playerMaxHpFromPower } from "./arena";
import { ECONOMY, combatWinGold } from "./economy";
import { MATERIAL_IDS } from "./weapons";
import {
  calendarDay,
  canFight,
  combatPower,
  grantXp,
  maybeGrantIfBroke,
  tryUnlockNext,
} from "./survival";
import type { ArenaPickup, CombatFight, CombatResult, GameState, WorldId } from "./types";
import { combatXp, levelStats, worldById } from "./worlds";

function randInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

export function loseGoldAmount(gold: number): number {
  if (gold <= 0) return 0;
  return Math.min(gold, Math.max(8, Math.floor(gold * 0.18)));
}

export function startCombat(state: GameState, rng = Math.random): GameState {
  if (!canFight(state, state.currentWorld)) return state;
  const playerPower = combatPower(state);
  const world = worldById(state.currentWorld);
  const stats = levelStats(state.level);
  const enemyPower = world.enemyPower + randInt(rng, 0, 3);
  const playerMaxHp = playerMaxHpFromPower(playerPower);

  const fight: CombatFight = {
    worldId: world.id,
    enemyName: world.enemyName,
    enemyTitle: world.name,
    bossName: world.bossName,
    monsterKind: world.monsterKind,
    playerPower,
    enemyPower,
    playerMaxHp,
    waveCount: ARENA_WAVE_COUNT,
    seed: Math.floor(rng() * 1_000_000_000) || 1,
    weaponId: state.equippedWeapon,
    level: state.level,
    damageBonus: stats.damage,
    cooldownScale: stats.cooldownScale,
    extraPellets: stats.extraPellets,
    speedBonus: stats.speedBonus,
    won: false,
    goldDelta: 0,
    xpGain: 0,
    pickups: [],
    powerBefore: playerPower,
    powerAfter: playerPower,
    bossCleared: false,
    unlockedWorld: null,
  };

  return {
    ...state,
    screen: "combat",
    activeCombat: fight,
    lastCombat: null,
    log: [`你去${world.name}开战。${world.enemyName}成波涌来，最后有${world.bossName}。`, ...state.log].slice(0, 12),
  };
}

export function finishCombat(
  state: GameState,
  won: boolean,
  pickups: ArenaPickup[] = [],
): GameState {
  const fight = state.activeCombat;
  if (!fight || state.screen !== "combat") return state;

  const world = worldById(fight.worldId);
  const firstClear = won && !state.bossesBeaten.includes(world.id);
  const today = calendarDay();
  const fightsToday = state.combatDay?.day === today ? state.combatDay.count : 0;
  const goldDelta = won
    ? combatWinGold(world.id, firstClear, fightsToday)
    : -loseGoldAmount(state.gold);
  const xpGain = combatXp(world.id, won);
  const bossesBeaten =
    won && !state.bossesBeaten.includes(world.id)
      ? [...state.bossesBeaten, world.id]
      : state.bossesBeaten;

  const materials = { ...state.materials };
  if (won) {
    for (let i = 0; i < ECONOMY.combat.winMaterials; i += 1) {
      const id = MATERIAL_IDS[(fightsToday + i) % MATERIAL_IDS.length] ?? "scrap";
      materials[id] += 1;
    }
  }
  let next: GameState = {
    ...state,
    gold: Math.max(0, state.gold + goldDelta),
    bossesBeaten,
    materials,
    reputation: (state.reputation ?? 0) + (firstClear ? ECONOMY.reputation.bossFirstClear : 0),
    combatDay: { day: today, count: fightsToday + 1 },
  };
  next = grantXp(next, xpGain);
  next = tryUnlockNext(next);

  const finaleWon = won && world.id === "demon" ? true : next.finaleWon;
  if (finaleWon && !state.finaleWon) {
    next = {
      ...next,
      finaleWon: true,
      log: [`魔王倒下了。异界牌徒的终局打完。场上拾取只在本场有效。`, ...next.log].slice(0, 12),
    };
  }

  const unlockedWorld =
    next.unlockedWorlds.find((id) => !state.unlockedWorlds.includes(id)) ?? null;

  return settleCombat({
    ...next,
    activeCombat: {
      ...fight,
      won,
      goldDelta,
      xpGain,
      pickups,
      powerAfter: combatPower(next),
      bossCleared: won,
      unlockedWorld,
    },
  });
}

export function settleCombat(state: GameState): GameState {
  const fight = state.activeCombat;
  if (!fight) return state;

  const gold = Math.max(0, state.gold);
  const result: CombatResult = {
    won: fight.won,
    worldId: fight.worldId,
    enemyName: fight.enemyName,
    goldDelta: fight.goldDelta,
    goldAfter: gold,
    xpGain: fight.xpGain,
    levelBefore: fight.level,
    levelAfter: state.level,
    pickups: fight.pickups,
    powerBefore: fight.powerBefore,
    powerAfter: combatPower(state),
    bossCleared: fight.bossCleared,
    unlockedWorld: fight.unlockedWorld,
    finaleWon: state.finaleWon && fight.worldId === "demon" && fight.won,
  };

  const pickupLine =
    fight.pickups.length > 0
      ? `本场临时拾取 ${fight.pickups.length} 件，离场后不带走。`
      : "场上没有捡到东西。";
  const goldLine =
    fight.goldDelta > 0
      ? `赢了 ${fight.goldDelta} 金。`
      : fight.goldDelta < 0
        ? `输掉 ${Math.abs(fight.goldDelta)} 金。`
        : "金币没有变化。";
  const xpLine = `经验 +${fight.xpGain}。`;
  const unlockLine = fight.unlockedWorld ? `${worldById(fight.unlockedWorld).name}开通了。` : "";

  return maybeGrantIfBroke({
    ...state,
    gold,
    activeCombat: null,
    lastCombat: result,
    screen: "combatResult",
    log: [
      `${fight.won ? "战斗获胜" : "战斗落败"}。${goldLine}${xpLine}${pickupLine}${unlockLine}`,
      ...state.log,
    ].slice(0, 12),
  });
}

export function isArenaFight(fight: CombatFight | null | undefined): fight is CombatFight {
  return Boolean(fight && typeof fight.waveCount === "number" && typeof fight.seed === "number");
}

export function worldName(id: WorldId): string {
  return worldById(id).name;
}

export function tierName(id: WorldId): string {
  return worldName(id);
}
