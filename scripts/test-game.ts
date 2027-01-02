import { createArena, remainingInWave, stepArena } from "../lib/game/arena";
import { finishCombat, loseGoldAmount, startCombat } from "../lib/game/combat";
import { playerDrawHint } from "../lib/game/draws";
import { evaluateBest, evaluateFive } from "../lib/game/evaluate";
import { applyAction, playerSeat, startHand, tableSizeFromRng } from "../lib/game/poker";
import { createDuel, deserializeDuel, duelPlayerAction, duelRefundGold, playerLegalActions, serializeDuel, startDuelHand, visibleBoard } from "../lib/game/boss-duel";
import { duelReward } from "../lib/game/economy";
import {
  applyDailyGrant,
  buyBlueprint,
  buyMaterial,
  buyWeapon,
  canFight,
  canSit,
  combatPower,
  craftWeapon,
  createNewGame,
  normalizeGameState,
  DAILY_GRANT,
  settlePokerOutcome,
  simulateUnlockReady,
  START_GOLD,
  unlockStatus,
} from "../lib/game/survival";
import type { Card, WorldId } from "../lib/game/types";
import { STARTER_WEAPON, WEAPON_INFO } from "../lib/game/weapons";
import { monsterFighterRows, spriteSignature, TABLE_LOOKS } from "../components/game/sprites";
import { WORLD_ORDER, levelStats, UNLOCK_NEED, worldById, xpToNext } from "../lib/game/worlds";

function card(label: string): Card {
  const suitMap = { s: "s", h: "h", d: "d", c: "c" } as const;
  const rankMap: Record<string, Card["rank"]> = {
    "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8, "9": 9, T: 10, J: 11, Q: 12, K: 13, A: 14,
  };
  return { rank: rankMap[label[0]], suit: suitMap[label[1] as keyof typeof suitMap] };
}

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

function table(size: number, stack = 80) {
  return Array.from({ length: size }, (_, index) => ({
    id: index === 0 ? "player" : `ai-${index}`,
    name: index === 0 ? "你" : `对手${index}`,
    opponentId: index === 0 ? null : ("akun" as const),
    isPlayer: index === 0,
    stack,
  }));
}

const royal = evaluateFive(["As", "Ks", "Qs", "Js", "Ts"].map(card));
const wheel = evaluateFive(["As", "2d", "3c", "4h", "5s"].map(card));
const quads = evaluateFive(["9s", "9h", "9d", "9c", "2s"].map(card));
assert(royal.category === "straightFlush", "royal flush");
assert(wheel.category === "straight" && wheel.label.includes("5"), "wheel");
assert(royal.score > quads.score, "royal beats quads");

const best = evaluateBest(["As", "Ad", "Kc", "Kh", "2s", "3d", "9c"].map(card));
assert(best.category === "twoPair", "best two pair");

assert(tableSizeFromRng(() => 0) === 5, "min table");
assert(tableSizeFromRng(() => 0.99) === 7, "max table");

let hand = startHand({ seats: table(6), button: 0, rng: () => 0.3 });
assert(hand.seats.length === 6, "six-handed table");
assert(hand.pot === 15, "blinds posted");
assert(hand.toAct === 3, "utg acts first");
hand = applyAction(hand, hand.toAct, { type: "call" });
assert(hand.toAct !== 3 || hand.street !== "preflop" || hand.handOver, "action advances");

let folded = startHand({ seats: table(5), button: 0, rng: () => 0.2 });
while (!folded.handOver) {
  const actor = folded.toAct;
  folded = applyAction(folded, actor, folded.seats[actor].isPlayer ? { type: "fold" } : { type: "fold" });
}
assert(folded.handOver, "fold-around ends");
assert(folded.winners.length === 1, "one winner after folds");

const elfDeal = startHand({
  seats: table(5, 80),
  button: 0,
  rng: () => 0.3,
  smallBlind: worldById("elf").smallBlind,
  bigBlind: worldById("elf").bigBlind,
});
assert(elfDeal.pot === 30, "elf blinds posted");
assert(worldById("village").minBuyIn === 400, "village buy-in 40BB");
assert(worldById("elf").minBuyIn === 800, "elf buy-in rises");
assert(worldById("demon").minBuyIn === 25600, "demon buy-in is highest");
assert(UNLOCK_NEED.elf.reputation === 80 && UNLOCK_NEED.elf.wins === 2 && UNLOCK_NEED.elf.level === 2, "elf unlock numbers");
assert(UNLOCK_NEED.demon.reputation === 290 && UNLOCK_NEED.demon.wins === 5 && UNLOCK_NEED.demon.level === 12, "demon unlock numbers");

const fresh = createNewGame();
assert(fresh.gold === START_GOLD, "starting gold");
assert(fresh.weapons.includes(STARTER_WEAPON), "starts with a ready pistol");
assert(fresh.currentWorld === "village", "starts in the starter village");
assert(fresh.level === 1, "starts at level 1");
assert(!canSit({ ...fresh, gold: 0 }), "broke player cannot sit");
assert(canSit({ ...fresh, gold: 400 }), "village min buy-in can sit");
assert(fresh.gold === 2000, "start gold 2000");
assert(!unlockStatus(fresh, "elf").unlocked, "elf forest stays locked at the start");
assert(unlockStatus(fresh, "elf").reason.includes("声望"), "locked world explains the reputation need");

const granted = applyDailyGrant({ ...fresh, gold: 0 }, "2026-12-29");
assert(granted.gold === DAILY_GRANT, "daily grant restores gold");
const grantedAgain = applyDailyGrant({ ...granted, gold: 0 }, "2026-12-29");
assert(grantedAgain.gold === 0, "grant is once per day");

const bought = buyWeapon({ ...fresh, gold: 500 }, "sand-nail");
assert(bought.gold === 140 && bought.weapons.includes("sand-nail"), "shop sells a ready weapon at new price scale");
assert(combatPower(bought) > combatPower(fresh), "better weapon raises power");
const tooPoor = buyWeapon({ ...fresh, gold: 10 }, "sand-nail");
assert(tooPoor.gold === 10 && !tooPoor.weapons.includes("sand-nail"), "broke player cannot buy weapons");
const pricey = buyWeapon({ ...fresh, gold: 500 }, "drought-cannon");
assert(pricey.gold === 500 && !pricey.weapons.includes("drought-cannon"), "legendary shop weapon stays expensive");
assert(WEAPON_INFO["drought-cannon"].price === 12000, "high quality weapon price scaled");

const withMats = buyMaterial(buyMaterial({ ...fresh, gold: 2000 }, "scrap"), "powder");
const withPrint = buyBlueprint(withMats, "scatter-print");
assert(withPrint.blueprints["scatter-print"], "shop sells blueprints");
const crafted = craftWeapon(
  {
    ...withPrint,
    materials: { scrap: 2, powder: 1, core: 0 },
  },
  "scatter-print",
);
assert(crafted.weapons.includes("well-scatter"), "blueprint crafts a weapon");

let streak = settlePokerOutcome({ ...fresh, buyIn: 600, gold: 1400 }, 900, true, false, 600, true);
assert(streak.worldStreaks.village === 1, "one win is not enough");
assert(streak.xp > 0 || streak.level > 1, "poker win grants xp");
assert(!streak.unlockedWorlds.includes("elf"), "one win does not unlock the elf forest");
streak = settlePokerOutcome({ ...streak, buyIn: 600, gold: streak.gold - 600 }, 1000, true, false, 600, true);
assert(streak.worldWins.village === 2 && streak.reputation === 48, "wins and reputation only rise");
assert(streak.worldStreaks.village === 2, "village streak reaches 2");
assert(!streak.unlockedWorlds.includes("elf"), "streak alone does not unlock the next world");

const afterBoss = finishCombat(
  startCombat({ ...streak, gold: 800 }, () => 0.2),
  true,
  [],
);
assert(afterBoss.bossesBeaten.includes("village"), "village boss can be beaten");
assert(afterBoss.level >= 2, "combat and poker xp can reach level 2");
assert(afterBoss.unlockedWorlds.includes("elf"), "streak, level, and boss unlock the elf forest");

const lockedSit = canSit({ ...fresh, currentWorld: "elf", gold: 500 }, "elf");
assert(!lockedSit, "locked world table cannot be sat");

const simulated = simulateUnlockReady(fresh);
assert(simulated.unlockedWorlds.includes("elf"), "simulated unlock opens the next world");
const elfFight = startCombat({ ...simulated, currentWorld: "elf" }, () => 0.2);
assert(elfFight.activeCombat?.monsterKind === "sprite", "elf fight uses forest sprites");
assert(elfFight.activeCombat?.bossName === "精灵射手长", "elf fight ends with the archer captain");
assert(elfFight.activeCombat?.enemyName === "林间精怪", "elf fight names its own monsters");
assert(worldById("elf").minBuyIn === 800 && worldById("elf").winGold === 25, "elf buy-in and gold stay");
assert(canSit({ ...simulated, currentWorld: "elf" }, "elf"), "unlocked elf table can be sat");

const dealt = startHand({ seats: table(7), button: 2, rng: () => 0.4 });
assert(playerSeat(dealt).hole.length === 2, "player dealt in");

assert(playerDrawHint(["Ah", "Kh"].map(card), [])?.kind === "strong-preflop", "aks is strong preflop");
assert(playerDrawHint(["7h", "2c"].map(card), []) == null, "72o is not strong preflop");
assert(
  playerDrawHint(["Ah", "Kh"].map(card), ["2h", "9h", "3c"].map(card))?.kind === "flush-draw",
  "flush draw after flop",
);
assert(
  playerDrawHint(["9c", "8d"].map(card), ["7h", "6s", "2c"].map(card))?.kind === "straight-draw",
  "open-ended straight draw",
);
assert(
  playerDrawHint(["Ah", "Ad"].map(card), ["Ac", "Kh", "2s"].map(card))?.kind === "made-strong",
  "trips count as strong made hand",
);
assert(
  playerDrawHint(["2c", "7d"].map(card), ["9h", "Js", "3c"].map(card)) == null,
  "weak flop has no strong draw",
);

assert(loseGoldAmount(0) === 0, "zero gold loses no gold");
assert(loseGoldAmount(500) === 90, "loss drops a gold slice");
assert(levelStats(1).damage === 0 && levelStats(5).extraPellets === 1, "leveling raises base combat stats");
assert(xpToNext(1) === 40, "first level needs 40 xp");

const started = startCombat({ ...fresh, gold: 0 }, () => 0.2);
assert(started.screen === "combat" && started.activeCombat, "zero gold can still start a fight");
assert((started.activeCombat?.waveCount ?? 0) === 4, "fight has waves and a boss");
assert(started.activeCombat?.enemyName === "村外野犬", "village fight uses hounds");
assert(started.activeCombat?.bossName === "村霸野猪", "village fight ends in a boss");
assert(started.activeCombat?.monsterKind === "hound", "village monsters are hounds");
assert(
  spriteSignature(monsterFighterRows("hound")) !== spriteSignature(monsterFighterRows("hound", true)),
  "village boss looks different from hounds",
);
const monsterLooks = WORLD_ORDER.map((id) => spriteSignature(monsterFighterRows(worldById(id).monsterKind)));
assert(new Set(monsterLooks).size === WORLD_ORDER.length, "each world has its own monster look");
const bossLooks = WORLD_ORDER.map((id) => spriteSignature(monsterFighterRows(worldById(id).monsterKind, true)));
assert(new Set(bossLooks).size === WORLD_ORDER.length, "each world has its own boss look");
const tableLooks = WORLD_ORDER.flatMap((id) => worldById(id).tableNames.map((name) => TABLE_LOOKS[name]));
assert(tableLooks.every(Boolean), "every table opponent has a portrait");
assert(new Set(tableLooks.map((rows) => spriteSignature(rows!))).size === tableLooks.length, "table opponents look distinct");

let arena = createArena(started.activeCombat!, 360, 520);
assert(arena.drops.length >= 1, "a chest is on the field at the start");
const startX = arena.playerX;
const startY = arena.playerY;
arena = stepArena(arena, 0.05, { dx: 1, dy: 0 });
assert(arena.playerX > startX && arena.playerY === startY, "player can move on the field");

for (let i = 0; i < 20; i += 1) {
  arena = stepArena(arena, 0.05, { dx: 1, dy: 0 });
}
assert(arena.collected.length >= 1, "walking onto a chest picks it up");

for (let i = 0; i < 40; i += 1) {
  arena = stepArena(arena, 0.05, { dx: 0, dy: 0 });
}
assert(arena.enemies.length > 0, "first wave spawns enemies");
assert(remainingInWave(arena) > 0, "wave still has enemies to clear");

let kite = createArena(started.activeCombat!, 360, 520);
for (let i = 0; i < 3600 && kite.status === "fighting"; i += 1) {
  const threat = kite.enemies[0];
  const dx = threat ? Math.sign(kite.playerX - threat.x) || 1 : 0.4;
  const dy = threat ? Math.sign(kite.playerY - threat.y) || -0.2 : 0.3;
  kite = stepArena(kite, 0.05, { dx, dy });
}
assert(kite.status === "won" || kite.status === "lost", "arena fight reaches a settleable end");

const climbStart = startCombat({ ...fresh, gold: 40 }, () => 0.2);
const settledWin = finishCombat(climbStart, true, climbStart.activeCombat ? [] : []);
assert(settledWin.screen === "combatResult" && settledWin.lastCombat?.won, "win settles after the field fight");
assert(settledWin.gold > 40, "win restores gold");
assert(settledWin.xp > 0 || settledWin.level > 1, "combat win grants xp");
assert(settledWin.currentWorld === "village", "win does not auto-travel");

const armed = { ...fresh, gold: 200, weapons: [STARTER_WEAPON, "sand-nail" as const], equippedWeapon: "sand-nail" as const };
const startedLoss = startCombat(armed, () => 0.1);
const settledLoss = finishCombat(startedLoss, false, []);
assert(settledLoss.gold === 400, "loss drops gold then broke loan tops up to min buy-in");
assert(settledLoss.weapons.includes("sand-nail"), "loss keeps weapons");

const pickupWin = finishCombat(
  startCombat({ ...fresh, gold: 100 }, () => 0.2),
  true,
  [{ kind: "chest", weaponId: "sand-nail", gold: 18, material: "scrap", materialCount: 1 }],
);
assert(!pickupWin.weapons.includes("sand-nail"), "combat pickup weapons stay temporary");
assert(pickupWin.materials.scrap === 1, "combat win converts to materials");
assert(pickupWin.gold === 400, "first clear gold 40, field gold does not persist");
assert(pickupWin.reputation === 35, "boss first clear reputation +35");

const demonLocked = {
  ...fresh,
  unlockedWorlds: ["village", "elf", "dwarf", "treant", "orc", "dragon", "demon"] as WorldId[],
  currentWorld: "demon" as const,
  demonPokerWon: false,
};
assert(!canFight(demonLocked), "demon fight stays locked until the special hand is won");
assert(canFight({ ...demonLocked, demonPokerWon: true }), "demon fight opens after the special hand");

// QA 回归：割草事件不重复消费
{
  let a = createArena(started.activeCombat!, 800, 450);
  a = { ...a, status: "won", events: [{ type: "kill", x: 1, y: 1, boss: true, combo: 9 }] };
  const once = stepArena(a, 0.016, { dx: 0, dy: 0 });
  assert(once.events.length === 0, "finished arena clears events, no repeat particles/sfx");
  const again = stepArena(once, 0.016, { dx: 0, dy: 0 });
  assert(again.events.length === 0, "paused frames stay event-free");
}
// QA 回归：旧存档迁移
{
  const legacy = normalizeGameState({
    ...fresh, gold: 592, reputation: undefined as never, worldWins: undefined as never,
    economyVersion: undefined as never, unlockedWorlds: ["village", "elf"],
    worldStreaks: { ...fresh.worldStreaks, village: 1 },
  });
  assert(legacy.gold === 2368, "legacy gold scaled x4");
  assert(legacy.worldWins.village >= 2, "worldWins folded from unlocked progress");
  assert(legacy.economyVersion === 2, "migration version stamped");
  const again = normalizeGameState(legacy);
  assert(again.gold === legacy.gold, "migration runs once only");
  const brokeLegacy = normalizeGameState({ ...fresh, gold: 0, reputation: undefined as never, worldWins: undefined as never, economyVersion: undefined as never });
  assert(brokeLegacy.gold === 0, "broke legacy stays on daily grant path");
}
// QA 回归：Boss 单挑存档/退款/沉默/夜瞳/衰减
{
  let duel = startDuelHand(createDuel("laoxiao", "village", 60), () => 0.42);
  duel = { ...duel, handNo: 3, silenced: true, hand: duel.hand ? { ...duel.hand, street: "turn", toAct: 0 } : null };
  assert(!playerLegalActions(duel).includes("raise"), "laoxiao silence removes raise");
  const blocked = duelPlayerAction(duel, { type: "raise", to: 100 });
  assert(blocked === duel, "silence blocks raise at logic layer");
  const saved = serializeDuel(duel, 600);
  const restored = deserializeDuel(JSON.parse(JSON.stringify(saved)));
  assert(restored && restored.playerHpBb === duel.playerHpBb && restored.hand, "duel survives save round-trip");
  assert(duelRefundGold({ ...duel, playerHpBb: 30, playerMaxHpBb: 60 }, 600) === 300, "refund by remaining hp ratio");
  let yetong = startDuelHand(createDuel("yetong", "village", 60), () => 0.1);
  yetong = { ...yetong, hiddenBoardIndex: 1, hand: yetong.hand ? { ...yetong.hand, board: ["As", "Kd", "Qc"].map(card) } : null };
  assert(visibleBoard(yetong).length === 2, "yetong hidden card invisible to AI/intel");
  assert(duelReward(0, false).reputation === 30 && duelReward(3, false).reputation === 15, "duel reputation decays daily");
  assert(duelReward(0, true).reputation > duelReward(0, false).reputation, "elite duel pays more");
  assert(!duelReward(5, false).countsWin, "world wins stop counting after daily cap");
}

assert(fresh.hubSceneMode === "baked", "baked hub is default");
assert(normalizeGameState({ ...fresh, hubSceneMode: "paper", hubSceneChosen: true }).hubSceneMode === "paper", "chosen scene mode persists");
assert(normalizeGameState({ ...fresh, hubSceneMode: "paper", hubSceneChosen: false }).hubSceneMode === "baked", "unchosen legacy defaults to baked");

console.log("game tests passed");
