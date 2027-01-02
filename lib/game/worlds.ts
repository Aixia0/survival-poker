import type { WorldId } from "./types";

export type MonsterKind =
  | "hound"
  | "sprite"
  | "golem"
  | "sapling"
  | "orc"
  | "drake"
  | "fiend";

export type WorldInfo = {
  id: WorldId;
  name: string;
  blurb: string;
  minBuyIn: number;
  smallBlind: number;
  bigBlind: number;
  enemyPower: number;
  winGold: number;
  enemyName: string;
  bossName: string;
  monsterKind: MonsterKind;
  tableNames: string[];
  sky: string;
  ground: string;
  felt: string;
  rail: string;
};

export const WORLD_ORDER: WorldId[] = [
  "village",
  "elf",
  "dwarf",
  "treant",
  "orc",
  "dragon",
  "demon",
];

export const WORLDS: Record<WorldId, WorldInfo> = {
  village: {
    id: "village",
    name: "新手村",
    blurb: "掉进异界后的第一站。村里人把扑克当神谕，村外有野犬。",
    minBuyIn: 400,
    smallBlind: 5,
    bigBlind: 10,
    enemyPower: 11,
    winGold: 19,
    enemyName: "村外野犬",
    bossName: "村霸野猪",
    monsterKind: "hound",
    tableNames: ["村口牌手", "旅店掌柜", "铁匠学徒", "路过牌客", "井边阿婆", "守夜人"],
    sky: "#3d2a55",
    ground: "#3a2418",
    felt: "#2f5a38",
    rail: "#8d5a2b",
  },
  elf: {
    id: "elf",
    name: "精灵林",
    blurb: "林间牌桌铺在树根上。林精成群，头目是精灵射手长。",
    minBuyIn: 800,
    smallBlind: 10,
    bigBlind: 20,
    enemyPower: 18,
    winGold: 25,
    enemyName: "林间精怪",
    bossName: "精灵射手长",
    monsterKind: "sprite",
    tableNames: ["林间精灵", "藤蔓歌者", "露水侍从", "月弓学徒", "苔径向导", "叶冠祭司"],
    sky: "#1d4a38",
    ground: "#1a3324",
    felt: "#245c3a",
    rail: "#3f7a48",
  },
  dwarf: {
    id: "dwarf",
    name: "矮人矿城",
    blurb: "矿灯下的铁桌。傀儡在巷道里巡逻，头目是矿城监工。",
    minBuyIn: 1600,
    smallBlind: 20,
    bigBlind: 40,
    enemyPower: 27,
    winGold: 31,
    enemyName: "矿坑傀儡",
    bossName: "矿城监工",
    monsterKind: "golem",
    tableNames: ["矿灯矮人", "铁砧牌手", "矿车伙计", "金砂账房", "巷道守卫", "炉边铁匠"],
    sky: "#2a2418",
    ground: "#3a3020",
    felt: "#3a4a28",
    rail: "#7a7468",
  },
  treant: {
    id: "treant",
    name: "树人古森",
    blurb: "古树围成的牌桌。树人幼苗成波涌来，头目是古森树王。",
    minBuyIn: 3200,
    smallBlind: 40,
    bigBlind: 80,
    enemyPower: 38,
    winGold: 37,
    enemyName: "树人幼苗",
    bossName: "古森树王",
    monsterKind: "sapling",
    tableNames: ["年轮长老", "根须行者", "苔冠祭司", "落叶牌手", "树洞隐士", "古森守门"],
    sky: "#1a2e18",
    ground: "#243018",
    felt: "#1d3a28",
    rail: "#6a8a4a",
  },
  orc: {
    id: "orc",
    name: "兽人荒原",
    blurb: "风沙里的骨桌。兽人成群冲锋，头目是兽人酋长。",
    minBuyIn: 6400,
    smallBlind: 80,
    bigBlind: 160,
    enemyPower: 50,
    winGold: 43,
    enemyName: "荒原兽人",
    bossName: "兽人酋长",
    monsterKind: "orc",
    tableNames: ["荒原兽人", "骨饰萨满", "战鼓手", "狼骑兵", "荒原商贩", "部落勇士"],
    sky: "#4a2a18",
    ground: "#3a2414",
    felt: "#4a3a20",
    rail: "#8a5530",
  },
  dragon: {
    id: "dragon",
    name: "龙裔火山",
    blurb: "熔岩边的黑曜石桌。火蜥蜴盘踞岩缝，头目是龙裔祭司。",
    minBuyIn: 12800,
    smallBlind: 160,
    bigBlind: 320,
    enemyPower: 64,
    winGold: 49,
    enemyName: "火山火蜥",
    bossName: "龙裔祭司",
    monsterKind: "drake",
    tableNames: ["龙裔学徒", "熔岩铁匠", "火鳞牌手", "火山祭司", "灰烬行商", "龙巢守卫"],
    sky: "#4a1810",
    ground: "#2a100c",
    felt: "#3a2018",
    rail: "#c45b3a",
  },
  demon: {
    id: "demon",
    name: "魔王城",
    blurb: "终局之地。先打一手特殊牌，再进魔王的割草战场。",
    minBuyIn: 25600,
    smallBlind: 320,
    bigBlind: 640,
    enemyPower: 80,
    winGold: 55,
    enemyName: "魔城魔兵",
    bossName: "魔王",
    monsterKind: "fiend",
    tableNames: ["魔城侍从", "暗影牌官", "锁链看守", "血契账房", "王座近卫", "魔王化身"],
    sky: "#1a0814",
    ground: "#140810",
    felt: "#2a1020",
    rail: "#7a2e24",
  },
};

export type UnlockNeed = {
  from: WorldId;
  /** 全局声望门槛（只涨不跌），数值见 economy.ts ECONOMY.unlock。 */
  reputation: number;
  /** 前一世界累计胜场门槛（只涨不跌）。 */
  wins: number;
  level: number;
};

export const UNLOCK_NEED: Record<Exclude<WorldId, "village">, UnlockNeed> = {
  elf: { from: "village", reputation: 80, wins: 2, level: 2 },
  dwarf: { from: "elf", reputation: 110, wins: 3, level: 4 },
  treant: { from: "dwarf", reputation: 140, wins: 3, level: 6 },
  orc: { from: "treant", reputation: 180, wins: 4, level: 8 },
  dragon: { from: "orc", reputation: 230, wins: 4, level: 10 },
  demon: { from: "dragon", reputation: 290, wins: 5, level: 12 },
};

export const START_LEVEL = 1;
export const MAX_LEVEL = 20;

export function worldById(id: WorldId): WorldInfo {
  return WORLDS[id] ?? WORLDS.village;
}

export function worldIndex(id: WorldId): number {
  const index = WORLD_ORDER.indexOf(id);
  return index < 0 ? 0 : index;
}

export function nextWorldId(id: WorldId): WorldId | null {
  const index = WORLD_ORDER.indexOf(id);
  if (index < 0 || index >= WORLD_ORDER.length - 1) return null;
  return WORLD_ORDER[index + 1] ?? null;
}

export function xpToNext(level: number): number {
  return 40 + Math.max(0, level - 1) * 20;
}

export function pokerXp(worldId: WorldId, won: boolean): number {
  const step = worldIndex(worldId);
  return won ? 24 + step * 10 : 8 + step * 2;
}

export function combatXp(worldId: WorldId, won: boolean): number {
  const step = worldIndex(worldId);
  return won ? 32 + step * 12 : 10;
}

export type LevelStats = {
  damage: number;
  cooldownScale: number;
  extraPellets: number;
  speedBonus: number;
};

export function levelStats(level: number): LevelStats {
  const extra = Math.max(0, Math.floor(level) - 1);
  return {
    damage: extra,
    cooldownScale: Math.max(0.55, 1 - extra * 0.04),
    extraPellets: Math.floor(extra / 4),
    speedBonus: extra * 4,
  };
}

export function emptyStreaks(): Record<WorldId, number> {
  return {
    village: 0,
    elf: 0,
    dwarf: 0,
    treant: 0,
    orc: 0,
    dragon: 0,
    demon: 0,
  };
}

export function normalizeWorldId(value: unknown): WorldId {
  return typeof value === "string" && value in WORLDS ? (value as WorldId) : "village";
}

export function normalizeWorldList(value: unknown): WorldId[] {
  const unlocked = new Set<WorldId>(["village"]);
  if (Array.isArray(value)) {
    for (const item of value) {
      if (typeof item === "string" && item in WORLDS) unlocked.add(item as WorldId);
    }
  }
  return WORLD_ORDER.filter((id) => unlocked.has(id));
}

export function normalizeStreaks(value: unknown): Record<WorldId, number> {
  const empty = emptyStreaks();
  if (!value || typeof value !== "object") return empty;
  const bag = value as Partial<Record<WorldId, number>>;
  for (const id of WORLD_ORDER) {
    empty[id] = Math.max(0, Math.floor(Number(bag[id]) || 0));
  }
  return empty;
}
