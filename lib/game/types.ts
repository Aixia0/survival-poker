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
  /** 经济量级版本：2=40-100BB 量级；旧存档缺字段时做一次性折算。 */
  economyVersion: number;
  /** 进行中的 Boss 单挑（序列化 DuelState+买入），刷新可恢复，买入不蒸发。 */
  activeDuel: DuelSave | null;
  /** 当日单挑获胜场次（声望/胜场衰减防刷）。 */
  duelDay: { day: string; wins: number } | null;
  /** 主界面场景模式：程序化纸艺 / 旧背景图，持久化。 */
  hubSceneMode: "baked" | "paper" | "image";
  /** 用户是否手动选过场景模式（未选过默认烘焙图）。 */
  hubSceneChosen: boolean;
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

/** Boss 单挑存档：state 为 boss-duel 的 DuelState（JSON 可序列化，含当前手牌）。 */
export type DuelSave = {
  animal: string;
  worldId: WorldId;
  buyInBb: number;
  elite: boolean;
  buyInGold: number;
  state: Record<string, unknown>;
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
