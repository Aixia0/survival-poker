import { ECONOMY, buyInGoldForBb, minBuyInGold, reputationForWin } from "./economy";
import { emptyStats } from "./opponents";
import type {
  BlueprintId,
  GameState,
  MaterialId,
  Screen,
  WeaponId,
  WorldId,
} from "./types";
import {
  BLUEPRINT_INFO,
  canCraft,
  combatPowerFromLoadout,
  emptyBlueprints,
  emptyMaterials,
  MATERIAL_INFO,
  normalizeBlueprints,
  normalizeEquipped,
  normalizeMaterials,
  normalizeWeapons,
  ownsWeapon,
  STARTER_WEAPON,
  WEAPON_INFO,
} from "./weapons";
import {
  emptyStreaks,
  MAX_LEVEL,
  nextWorldId,
  normalizeStreaks,
  normalizeWorldId,
  normalizeWorldList,
  pokerXp,
  START_LEVEL,
  UNLOCK_NEED,
  WORLD_ORDER,
  worldById,
  xpToNext,
} from "./worlds";

export const START_GOLD = ECONOMY.startGold;
export const DAILY_GRANT = 400;
export const SAVE_KEY = "yijie-paitu-save-v1";
export const STORY_PAGES = [
  "你本是寻常牌桌上的过客。一夜雷雨，桌布卷起，你跌进一个把扑克当神谕的异世界。",
  "这里的村子、森林和城池都围着牌桌转。赢牌能换金币，也能换前往下一处的路引。",
  "村外有怪物成波涌来。牌桌和割草都能攒经验和金币。先在新手村站稳，再去精灵林。",
];

export function calendarDay(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function createNewGame(): GameState {
  return {
    screen: "title",
    gold: START_GOLD,
    weapons: [STARTER_WEAPON],
    equippedWeapon: STARTER_WEAPON,
    materials: emptyMaterials(),
    blueprints: emptyBlueprints(),
    level: START_LEVEL,
    xp: 0,
    currentWorld: "village",
    unlockedWorlds: ["village"],
    bossesBeaten: [],
    worldStreaks: emptyStreaks(),
    reputation: 0,
    worldWins: emptyStreaks(),
    combatDay: null,
    economyVersion: 2,
    activeDuel: null,
    duelDay: null,
    hubSceneMode: "baked",
    hubSceneChosen: false,
    demonPokerWon: false,
    finaleWon: false,
    specialHand: false,
    lastGrantDay: null,
    stats: emptyStats(),
    log: ["你跌进推崇扑克的异世界。先听完开场，再进新手村。"],
    buyIn: 0,
    lastResult: null,
    lastCombat: null,
    activeCombat: null,
    grantNotice: null,
    storyStep: 0,
  };
}

function pushLog(state: GameState, line: string): GameState {
  return { ...state, log: [line, ...state.log].slice(0, 12) };
}

export function combatPower(state: GameState): number {
  return combatPowerFromLoadout(state.equippedWeapon, state.weapons) + Math.max(0, state.level - 1);
}

export function applyDailyGrant(state: GameState, today = calendarDay()): GameState {
  const floor = minBuyInGold(state.currentWorld);
  if (state.gold >= floor) return { ...state, grantNotice: null };
  if (state.lastGrantDay === today) {
    return {
      ...state,
      grantNotice: "今天的保底委托已经领过。可以去割草赚材料和金币，或等明日委托。",
    };
  }
  const grant = floor - state.gold;
  return pushLog(
    {
      ...state,
      gold: floor,
      lastGrantDay: today,
      grantNotice: `金币不够带入。保底委托补了 ${grant} 金，凑齐最低带入 ${floor} 金。`,
    },
    `保底委托补了 ${grant} 金，凑齐最低带入。`,
  );
}

export function maybeGrantIfBroke(state: GameState, today = calendarDay()): GameState {
  if (!ECONOMY.brokeLoanEnabled) return state;
  if (state.gold >= minBuyInGold(state.currentWorld)) return state;
  return applyDailyGrant(state, today);
}

export function worldBuyIn(worldId: WorldId): number {
  return worldById(worldId).minBuyIn;
}

export function buyInOptions(amount: number, worldId: WorldId): number[] {
  const options = ECONOMY.buyInBbTiers.map((bb) => buyInGoldForBb(worldId, bb));
  return options.filter((value) => value <= amount);
}

export function defaultBuyIn(amount: number, worldId: WorldId): number | null {
  const options = buyInOptions(amount, worldId);
  const preferred = buyInGoldForBb(worldId, ECONOMY.defaultBuyInBb);
  return options.includes(preferred) ? preferred : (options[options.length - 1] ?? null);
}

export function isWorldUnlocked(state: GameState, worldId: WorldId): boolean {
  return state.unlockedWorlds.includes(worldId);
}

export function canSit(state: GameState, worldId = state.currentWorld): boolean {
  if (!isWorldUnlocked(state, worldId)) return false;
  if (worldId === "demon" && state.finaleWon) return false;
  return state.gold >= worldBuyIn(worldId);
}

export function canFight(state: GameState, worldId = state.currentWorld): boolean {
  if (!isWorldUnlocked(state, worldId)) return false;
  if (worldId === "demon") return state.demonPokerWon && !state.finaleWon;
  return true;
}

export function unlockStatus(state: GameState, worldId: WorldId): {
  unlocked: boolean;
  reason: string;
} {
  if (worldId === "village" || isWorldUnlocked(state, worldId)) {
    return { unlocked: true, reason: "已开通" };
  }
  const need = UNLOCK_NEED[worldId as Exclude<WorldId, "village">];
  if (!need) return { unlocked: false, reason: "尚未开通" };
  const from = worldById(need.from);
  const wins = state.worldWins?.[need.from] ?? 0;
  const boss = state.bossesBeaten.includes(need.from);
  const missing: string[] = [];
  if ((state.reputation ?? 0) < need.reputation) missing.push(`声望 ${state.reputation ?? 0}/${need.reputation}`);
  if (wins < need.wins) missing.push(`${from.name}累计胜场 ${wins}/${need.wins}`);
  if (state.level < need.level) missing.push(`等级 ${state.level}/${need.level}`);
  if (!boss) missing.push(`击败${from.bossName}`);
  return {
    unlocked: false,
    reason: missing.length > 0 ? `未开通：${missing.join(" · ")}` : "条件已齐，回村后开通",
  };
}

export function tryUnlockNext(state: GameState): GameState {
  const nextId = nextWorldId(
    WORLD_ORDER.filter((id) => state.unlockedWorlds.includes(id)).at(-1) ?? "village",
  );
  if (!nextId) return state;
  const need = UNLOCK_NEED[nextId as Exclude<WorldId, "village">];
  if (!need) return state;
  if ((state.reputation ?? 0) < need.reputation) return state;
  if ((state.worldWins?.[need.from] ?? 0) < need.wins) return state;
  if (state.level < need.level) return state;
  if (!state.bossesBeaten.includes(need.from)) return state;
  if (state.unlockedWorlds.includes(nextId)) return state;
  return pushLog(
    {
      ...state,
      unlockedWorlds: WORLD_ORDER.filter(
        (id) => state.unlockedWorlds.includes(id) || id === nextId,
      ),
    },
    `${worldById(nextId).name}开通了。`,
  );
}

export function grantXp(state: GameState, amount: number): GameState {
  let level = state.level;
  let xp = state.xp + Math.max(0, Math.floor(amount));
  const notes: string[] = [];
  while (level < MAX_LEVEL && xp >= xpToNext(level)) {
    xp -= xpToNext(level);
    level += 1;
    notes.push(`升到 ${level} 级。伤害、射速、弹数和移速都涨了。`);
  }
  if (level >= MAX_LEVEL) xp = 0;
  let next: GameState = { ...state, level, xp };
  for (const note of notes) next = pushLog(next, note);
  return tryUnlockNext(next);
}

export function applyHandResult(state: GameState, remaining: number, buyIn: number): GameState {
  const delta = remaining - buyIn;
  const next: GameState = {
    ...state,
    gold: state.gold - buyIn + remaining,
  };
  const verb = delta > 0 ? "赢了" : delta < 0 ? "输掉" : "打平";
  return pushLog(next, `这手牌你${verb} ${Math.abs(delta)} 金。`);
}

export function settlePokerOutcome(
  state: GameState,
  remaining: number,
  playerWon: boolean,
  split: boolean,
  potGold = 0,
  showdown = false,
): GameState {
  let next = applyHandResult(state, remaining, state.buyIn);
  const worldId = state.currentWorld;
  const won = playerWon && !split;
  const xpGain = pokerXp(worldId, won);
  next = grantXp(next, xpGain);

  const streaks = { ...next.worldStreaks };
  if (won) {
    streaks[worldId] = (streaks[worldId] ?? 0) + 1;
  } else {
    streaks[worldId] = 0;
  }
  const worldWins = { ...emptyStreaks(), ...(next.worldWins ?? {}) };
  let reputation = next.reputation ?? 0;
  if (won) {
    worldWins[worldId] = (worldWins[worldId] ?? 0) + 1;
    const gained = reputationForWin(potGold, worldId, showdown);
    reputation += gained;
    const bounty = showdown
      ? Math.round(ECONOMY.poker.showdownBountyBb * worldById(worldId).bigBlind)
      : 0;
    next = pushLog(
      { ...next, gold: next.gold + bounty },
      `声望 +${gained}${bounty > 0 ? `，摊牌赏金 +${bounty} 金` : ""}。`,
    );
  }
  next = { ...next, worldStreaks: streaks, worldWins, reputation, specialHand: false };

  if (worldId === "demon" && won) {
    next = pushLog({ ...next, demonPokerWon: true }, "魔王城特殊牌赢了。可以去打魔王。");
  } else if (worldId === "demon" && !won) {
    next = pushLog({ ...next, demonPokerWon: false }, "魔王城特殊牌没守住。再坐一次。");
  }

  next = tryUnlockNext(next);
  return maybeGrantIfBroke(next);
}

export function buyWeapon(state: GameState, weaponId: WeaponId): GameState {
  const item = WEAPON_INFO[weaponId];
  if (!item || item.price <= 0) return state;
  if (ownsWeapon(state.weapons, weaponId)) return state;
  if (state.gold < item.price) return state;
  return pushLog(
    {
      ...state,
      gold: state.gold - item.price,
      weapons: [...state.weapons, weaponId],
      equippedWeapon: weaponId,
    },
    `村里商店收下 ${item.price} 金，给你${item.name}。`,
  );
}

export function buyMaterial(state: GameState, materialId: MaterialId): GameState {
  const item = MATERIAL_INFO[materialId];
  if (!item || state.gold < item.price) return state;
  return pushLog(
    {
      ...state,
      gold: state.gold - item.price,
      materials: { ...state.materials, [materialId]: state.materials[materialId] + 1 },
    },
    `村里商店收下 ${item.price} 金，给你 1 ${item.name}。`,
  );
}

export function buyBlueprint(state: GameState, blueprintId: BlueprintId): GameState {
  const item = BLUEPRINT_INFO[blueprintId];
  if (!item || state.blueprints[blueprintId] || state.gold < item.price) return state;
  return pushLog(
    {
      ...state,
      gold: state.gold - item.price,
      blueprints: { ...state.blueprints, [blueprintId]: true },
    },
    `村里商店收下 ${item.price} 金，给你${item.name}。`,
  );
}

export function craftWeapon(state: GameState, blueprintId: BlueprintId): GameState {
  if (!canCraft(state.blueprints, state.materials, state.weapons, blueprintId)) return state;
  const print = BLUEPRINT_INFO[blueprintId];
  const materials = { ...state.materials };
  materials.scrap -= print.cost.scrap;
  materials.powder -= print.cost.powder;
  materials.core -= print.cost.core;
  return pushLog(
    {
      ...state,
      materials,
      weapons: [...state.weapons, print.weaponId],
      equippedWeapon: print.weaponId,
    },
    `你按${print.name}打出了${WEAPON_INFO[print.weaponId].name}。`,
  );
}

export function equipWeapon(state: GameState, weaponId: WeaponId): GameState {
  if (!ownsWeapon(state.weapons, weaponId) || state.equippedWeapon === weaponId) return state;
  return pushLog({ ...state, equippedWeapon: weaponId }, `你换上了${WEAPON_INFO[weaponId].name}。`);
}

export function selectWorld(state: GameState, worldId: WorldId): GameState {
  if (!isWorldUnlocked(state, worldId)) return state;
  if (state.currentWorld === worldId) return state;
  return pushLog({ ...state, currentWorld: worldId }, `你走进${worldById(worldId).name}。`);
}

export function advanceStory(state: GameState): GameState {
  const nextStep = state.storyStep + 1;
  if (nextStep >= STORY_PAGES.length) {
    return pushLog(
      { ...state, screen: "village", storyStep: STORY_PAGES.length },
      "你走进新手村。村里的牌桌和商店都开着。",
    );
  }
  return { ...state, screen: "story", storyStep: nextStep };
}

export function simulateUnlockReady(state: GameState): GameState {
  const current = state.currentWorld;
  const nextId = nextWorldId(current);
  if (!nextId) return state;
  const need = UNLOCK_NEED[nextId as Exclude<WorldId, "village">];
  const streaks = { ...state.worldStreaks };
  const worldWins = { ...emptyStreaks(), ...(state.worldWins ?? {}), [current]: Math.max(state.worldWins?.[current] ?? 0, need.wins) };
  const bosses = state.bossesBeaten.includes(current)
    ? state.bossesBeaten
    : [...state.bossesBeaten, current];
  let next: GameState = {
    ...state,
    worldStreaks: streaks,
    worldWins,
    reputation: Math.max(state.reputation ?? 0, need.reputation),
    bossesBeaten: bosses,
    screen: "village",
  };
  while (next.level < need.level) {
    next = grantXp(next, xpToNext(next.level));
  }
  next = tryUnlockNext(next);
  return pushLog(next, `模拟开通${worldById(nextId).name}的条件。`);
}

export function simulateBrokeGrant(state: GameState, today = calendarDay()): GameState {
  return applyDailyGrant({ ...state, gold: 0, screen: "village" }, today);
}

export function simulateDemonPoker(state: GameState): GameState {
  if (!isWorldUnlocked(state, "demon")) return state;
  return pushLog(
    { ...state, currentWorld: "demon", demonPokerWon: true, screen: "village" },
    "模拟魔王城特殊牌胜利。可以开战。",
  );
}

export function backToVillage(state: GameState): GameState {
  return maybeGrantIfBroke({
    ...state,
    screen: "village",
    specialHand: false,
    lastResult: state.lastResult,
    grantNotice: state.gold > 0 ? null : state.grantNotice,
  });
}

function isGameState(value: unknown): value is GameState {
  if (!value || typeof value !== "object") return false;
  const state = value as GameState;
  return typeof state.gold === "number" && typeof state.screen === "string";
}

function migrateScreen(screen: string): Screen {
  if (
    screen === "title" ||
    screen === "story" ||
    screen === "village" ||
    screen === "shop" ||
    screen === "buyin" ||
    screen === "poker" ||
    screen === "result" ||
    screen === "combat" ||
    screen === "combatResult"
  ) {
    return screen;
  }
  if (screen === "camp") return "village";
  return "village";
}

export function normalizeGameState(raw: GameState): GameState {
  const weapons = normalizeWeapons(raw.weapons);
  const equippedWeapon = normalizeEquipped(raw.equippedWeapon, weapons);
  const screen = migrateScreen(String(raw.screen));
  const safeScreen =
    screen === "combat" || screen === "poker" || screen === "buyin" || screen === "result"
      ? "village"
      : screen === "combatResult" && !raw.lastCombat
        ? "village"
        : screen;
  const unlockedWorlds = normalizeWorldList(raw.unlockedWorlds);
  // 旧存档迁移（key 不变）：pre-P0 存档无声望/胜场字段，金币是旧量级（买入40金）。
  const legacyEconomy = raw.economyVersion == null && raw.reputation == null && raw.worldWins == null;
  const rawGold = Math.max(0, Math.floor(Number(raw.gold) || 0));
  // 旧金币×4 折算并补齐到至少起始金（有金币才补，0 金走保底委托），只折算一次靠 economyVersion 落盘。
  const migratedGold = legacyEconomy && rawGold > 0 ? Math.max(rawGold * 4, ECONOMY.startGold) : rawGold;
  // worldWins 折算：已解锁进度证明前置世界胜场达标；再与连胜取大，避免老玩家被胜场门槛卡回。
  const foldedWins = normalizeStreaks(raw.worldWins);
  const streaksForFold = normalizeStreaks(raw.worldStreaks);
  WORLD_ORDER.forEach((id, index) => {
    foldedWins[id] = Math.max(foldedWins[id] ?? 0, streaksForFold[id] ?? 0);
    const nextId = WORLD_ORDER[index + 1];
    if (nextId && unlockedWorlds.includes(nextId)) {
      const need = UNLOCK_NEED[nextId as Exclude<WorldId, "village">];
      if (need) foldedWins[id] = Math.max(foldedWins[id] ?? 0, need.wins);
    }
  });
  const currentWorld = unlockedWorlds.includes(normalizeWorldId(raw.currentWorld))
    ? normalizeWorldId(raw.currentWorld)
    : "village";
  return {
    ...createNewGame(),
    ...raw,
    screen: safeScreen === "title" ? "title" : safeScreen,
    gold: migratedGold,
    weapons,
    equippedWeapon,
    materials: normalizeMaterials(raw.materials),
    blueprints: normalizeBlueprints(raw.blueprints),
    level: Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(raw.level) || 1))),
    xp: Math.max(0, Math.floor(Number(raw.xp) || 0)),
    currentWorld,
    unlockedWorlds,
    bossesBeaten: Array.isArray(raw.bossesBeaten)
      ? WORLD_ORDER.filter((id) => raw.bossesBeaten.includes(id))
      : [],
    worldStreaks: normalizeStreaks(raw.worldStreaks),
    reputation: Math.max(
      0,
      Math.floor(Number(raw.reputation) || 0),
      // 旧存档无声望字段：按已解锁世界折算，避免老玩家进度倒退。
      raw.reputation == null
        ? Math.max(0, (unlockedWorlds.length - 1)) * 80 + (Array.isArray(raw.bossesBeaten) ? raw.bossesBeaten.length : 0) * ECONOMY.reputation.bossFirstClear
        : 0,
    ),
    worldWins: foldedWins,
    combatDay:
      raw.combatDay && typeof raw.combatDay.day === "string"
        ? { day: raw.combatDay.day, count: Math.max(0, Math.floor(Number(raw.combatDay.count) || 0)) }
        : null,
    economyVersion: 2,
    activeDuel:
      raw.activeDuel && typeof raw.activeDuel === "object" && raw.activeDuel.state
        ? raw.activeDuel
        : null,
    duelDay:
      raw.duelDay && typeof raw.duelDay.day === "string"
        ? { day: raw.duelDay.day, wins: Math.max(0, Math.floor(Number(raw.duelDay.wins) || 0)) }
        : null,
    hubSceneMode: raw.hubSceneChosen && (raw.hubSceneMode === "paper" || raw.hubSceneMode === "image") ? raw.hubSceneMode : "baked",
    hubSceneChosen: Boolean(raw.hubSceneChosen),
    demonPokerWon: Boolean(raw.demonPokerWon),
    finaleWon: Boolean(raw.finaleWon),
    specialHand: false,
    lastGrantDay: typeof raw.lastGrantDay === "string" ? raw.lastGrantDay : null,
    stats: raw.stats ?? emptyStats(),
    log: Array.isArray(raw.log) ? raw.log.slice(0, 12) : createNewGame().log,
    buyIn: 0,
    lastResult: raw.lastResult ?? null,
    lastCombat: raw.lastCombat ?? null,
    activeCombat: null,
    grantNotice: raw.grantNotice ?? null,
    storyStep: Math.max(0, Math.floor(Number(raw.storyStep) || 0)),
  };
}

export function loadGame(): GameState | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(SAVE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    return isGameState(parsed) ? normalizeGameState(parsed) : null;
  } catch {
    return null;
  }
}

export function saveGame(state: GameState) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SAVE_KEY, JSON.stringify(state));
}
