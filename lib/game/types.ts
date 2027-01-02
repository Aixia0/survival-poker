export type Suit = "s" | "h" | "d" | "c";
export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;

export type Card = {
  rank: Rank;
  suit: Suit;
};

export type WeaponId =
  | "wood-pistol"
  | "sand-nail"
  | "well-scatter"
  | "dock-burst"
  | "chisha-long"
  | "ruin-arc"
  | "drought-cannon";
export type MaterialId = "scrap" | "powder" | "core";
export type BlueprintId = "scatter-print" | "burst-print" | "long-print" | "arc-print" | "cannon-print";
export type WorldId = "village" | "elf" | "dwarf" | "treant" | "orc" | "dragon" | "demon";
export type OpponentId = "akun" | "laojin" | "xiaoman" | "chisha";
export type Screen =
  | "title"
  | "story"
  | "village"
  | "shop"
  | "buyin"
  | "poker"
  | "result"
  | "combat"
  | "combatResult";

export type Street = "preflop" | "flop" | "turn" | "river" | "showdown";
export type PlayerAction =
  | { type: "fold" }
  | { type: "check" }
  | { type: "call" }
  | { type: "raise"; to: number }
  | { type: "allin" };

export type HandCategory =
  | "high"
  | "pair"
  | "twoPair"
  | "trips"
  | "straight"
  | "flush"
  | "fullHouse"
  | "quads"
  | "straightFlush";

export type HandValue = {
  category: HandCategory;
  score: number;
  label: string;
};

export type ActionRecord = {
  seat: number;
  street: Street;
  action: "fold" | "check" | "call" | "raise" | "allin" | "blind";
  amount?: number;
  thinkMs?: number;
};

export type OpponentStats = {
  hands: number;
  folds: number;
  calls: number;
  raises: number;
};

export type MaterialBag = Record<MaterialId, number>;
export type BlueprintBag = Record<BlueprintId, boolean>;

export type ArenaPickup = {
  kind: "chest" | "weapon" | "gold" | "material";
  weaponId: WeaponId | null;
  gold: number;
  material: MaterialId | null;
  materialCount: number;
};

export type CombatFight = {
  worldId: WorldId;
  enemyName: string;
  enemyTitle: string;
  bossName: string;
  monsterKind: string;
  playerPower: number;
  enemyPower: number;
  playerMaxHp: number;
  waveCount: number;
  seed: number;
  weaponId: WeaponId;
  level: number;
  damageBonus: number;
  cooldownScale: number;
  extraPellets: number;
  speedBonus: number;
  won: boolean;
  goldDelta: number;
  xpGain: number;
  pickups: ArenaPickup[];
  powerBefore: number;
  powerAfter: number;
  bossCleared: boolean;
  unlockedWorld: WorldId | null;
};

export type CombatResult = {
  won: boolean;
  worldId: WorldId;
  enemyName: string;
  goldDelta: number;
  goldAfter: number;
  xpGain: number;
  levelBefore: number;
  levelAfter: number;
  pickups: ArenaPickup[];
  powerBefore: number;
  powerAfter: number;
  bossCleared: boolean;
  unlockedWorld: WorldId | null;
  finaleWon: boolean;
};

export type GameState = {
  screen: Screen;
  gold: number;
  weapons: WeaponId[];
  equippedWeapon: WeaponId;
  materials: MaterialBag;
  blueprints: BlueprintBag;
  level: number;
  xp: number;
  currentWorld: WorldId;
  unlockedWorlds: WorldId[];
  bossesBeaten: WorldId[];
  worldStreaks: Record<WorldId, number>;
  /** 全局声望（只涨不跌），旧存档缺字段默认 0 并按已解锁世界折算。 */
  reputation: number;
  /** 各世界累计胜场（只涨不跌）。 */
  worldWins: Record<WorldId, number>;
  /** 当日战斗场次（金币衰减用）。 */
  combatDay: { day: string; count: number } | null;
  demonPokerWon: boolean;
  finaleWon: boolean;
  specialHand: boolean;
  lastGrantDay: string | null;
  stats: Record<OpponentId, OpponentStats>;
  log: string[];
  buyIn: number;
  lastResult: HandResult | null;
  lastCombat: CombatResult | null;
  activeCombat: CombatFight | null;
  grantNotice: string | null;
  storyStep: number;
};

export type HandResult = {
  won: boolean;
  split: boolean;
  delta: number;
  playerLabel: string;
  winnerLabel: string;
  winnerNames: string[];
  pot: number;
  tableSize: number;
  special: boolean;
  worldId: WorldId;
  xpGain: number;
  levelBefore: number;
  levelAfter: number;
  worldStreak: number;
  unlockedWorld: WorldId | null;
};
