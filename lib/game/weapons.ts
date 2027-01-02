import type { BlueprintBag, BlueprintId, MaterialBag, MaterialId, WeaponId } from "./types";

export const STARTER_WEAPON: WeaponId = "wood-pistol";

export const WEAPON_IDS: WeaponId[] = [
  "wood-pistol",
  "sand-nail",
  "well-scatter",
  "dock-burst",
  "chisha-long",
  "ruin-arc",
  "drought-cannon",
];

export const MATERIAL_IDS: MaterialId[] = ["scrap", "powder", "core"];
export const BLUEPRINT_IDS: BlueprintId[] = [
  "scatter-print",
  "burst-print",
  "long-print",
  "arc-print",
  "cannon-print",
];

export type WeaponInfo = {
  id: WeaponId;
  name: string;
  detail: string;
  rarity: "starter" | "common" | "uncommon" | "rare" | "epic" | "legendary";
  price: number;
  power: number;
  damage: number;
  cooldown: number;
  range: number;
  pellets: number;
  spread: number;
  pierce: number;
  shotSpeed: number;
};

export const WEAPON_INFO: Record<WeaponId, WeaponInfo> = {
  "wood-pistol": {
    id: "wood-pistol",
    name: "木柄短铳",
    detail: "新手村里随手能摸到的短铳。单发，够用。",
    rarity: "starter",
    price: 0,
    power: 12,
    damage: 5,
    cooldown: 0.36,
    range: 108,
    pellets: 1,
    spread: 0,
    pierce: 0,
    shotSpeed: 440,
  },
  "sand-nail": {
    id: "sand-nail",
    name: "沙钉手枪",
    detail: "村里铁匠打的钉枪。比短铳稳一点。",
    rarity: "common",
    price: 360,
    power: 16,
    damage: 6,
    cooldown: 0.28,
    range: 126,
    pellets: 1,
    spread: 0,
    pierce: 0,
    shotSpeed: 480,
  },
  "well-scatter": {
    id: "well-scatter",
    name: "井口散弹",
    detail: "近处一喷五钉。远了就散。",
    rarity: "uncommon",
    price: 900,
    power: 19,
    damage: 4,
    cooldown: 0.52,
    range: 104,
    pellets: 6,
    spread: 0.38,
    pierce: 0,
    shotSpeed: 420,
  },
  "dock-burst": {
    id: "dock-burst",
    name: "码头连射",
    detail: "矿城里流出的连发管。打得快。",
    rarity: "rare",
    price: 2000,
    power: 22,
    damage: 4,
    cooldown: 0.13,
    range: 132,
    pellets: 1,
    spread: 0.06,
    pierce: 0,
    shotSpeed: 520,
  },
  "chisha-long": {
    id: "chisha-long",
    name: "赤砂长管",
    detail: "长管单发，能打穿一只怪物。贵。",
    rarity: "rare",
    price: 3800,
    power: 26,
    damage: 16,
    cooldown: 0.58,
    range: 178,
    pellets: 1,
    spread: 0,
    pierce: 2,
    shotSpeed: 620,
  },
  "ruin-arc": {
    id: "ruin-arc",
    name: "废城电弧",
    detail: "龙裔火山拆下来的电弧管。能连穿几只。很贵。",
    rarity: "epic",
    price: 6800,
    power: 30,
    damage: 10,
    cooldown: 0.3,
    range: 148,
    pellets: 1,
    spread: 0,
    pierce: 4,
    shotSpeed: 560,
  },
  "drought-cannon": {
    id: "drought-cannon",
    name: "旱季重炮",
    detail: "村里商店压箱的硬货。一炮很沉，价钱也沉。",
    rarity: "legendary",
    price: 12000,
    power: 36,
    damage: 26,
    cooldown: 0.78,
    range: 152,
    pellets: 1,
    spread: 0,
    pierce: 3,
    shotSpeed: 500,
  },
};

export const MATERIAL_INFO: Record<MaterialId, { name: string; detail: string; price: number }> = {
  scrap: { name: "废铁", detail: "焊枪管和弹仓用的铁片。", price: 60 },
  powder: { name: "火药", detail: "干火药，装钉和散弹都要用。", price: 100 },
  core: { name: "晶核", detail: "火山和魔城里抠出来的晶核。高级图纸才用得上。", price: 200 },
};

export const BLUEPRINT_INFO: Record<
  BlueprintId,
  {
    name: string;
    detail: string;
    price: number;
    weaponId: WeaponId;
    cost: MaterialBag;
  }
> = {
  "scatter-print": {
    name: "散弹图纸",
    detail: "照着图纸，用废铁和火药打井口散弹。",
    price: 480,
    weaponId: "well-scatter",
    cost: { scrap: 2, powder: 1, core: 0 },
  },
  "burst-print": {
    name: "连射图纸",
    detail: "码头连射的图纸。材料比直接买枪便宜。",
    price: 800,
    weaponId: "dock-burst",
    cost: { scrap: 3, powder: 2, core: 0 },
  },
  "long-print": {
    name: "长管图纸",
    detail: "赤砂长管的图纸。要一点晶核。",
    price: 1440,
    weaponId: "chisha-long",
    cost: { scrap: 4, powder: 2, core: 1 },
  },
  "arc-print": {
    name: "电弧图纸",
    detail: "废城电弧的图纸。晶核用量不小。",
    price: 2560,
    weaponId: "ruin-arc",
    cost: { scrap: 5, powder: 3, core: 2 },
  },
  "cannon-print": {
    name: "重炮图纸",
    detail: "旱季重炮的图纸。自己打仍比商店现货便宜。",
    price: 4400,
    weaponId: "drought-cannon",
    cost: { scrap: 6, powder: 4, core: 3 },
  },
};

export const SHOP_WEAPON_IDS: WeaponId[] = [
  "sand-nail",
  "well-scatter",
  "dock-burst",
  "chisha-long",
  "ruin-arc",
  "drought-cannon",
];

export function emptyMaterials(): MaterialBag {
  return { scrap: 0, powder: 0, core: 0 };
}

export function emptyBlueprints(): BlueprintBag {
  return {
    "scatter-print": false,
    "burst-print": false,
    "long-print": false,
    "arc-print": false,
    "cannon-print": false,
  };
}

export function weaponPower(id: WeaponId): number {
  return WEAPON_INFO[id]?.power ?? WEAPON_INFO[STARTER_WEAPON].power;
}

export function combatPowerFromLoadout(equipped: WeaponId, owned: WeaponId[]): number {
  const extra = Math.max(0, owned.filter((id) => id !== STARTER_WEAPON).length - 0);
  return weaponPower(equipped) + Math.min(6, extra);
}

export function ownsWeapon(owned: WeaponId[], id: WeaponId): boolean {
  return owned.includes(id);
}

export function nextReadyWeapon(owned: WeaponId[]): WeaponId | null {
  return SHOP_WEAPON_IDS.find((id) => !owned.includes(id)) ?? null;
}

export function canCraft(
  blueprints: BlueprintBag,
  materials: MaterialBag,
  owned: WeaponId[],
  blueprintId: BlueprintId,
): boolean {
  const print = BLUEPRINT_INFO[blueprintId];
  if (!blueprints[blueprintId]) return false;
  if (owned.includes(print.weaponId)) return false;
  return MATERIAL_IDS.every((id) => materials[id] >= print.cost[id]);
}

export function normalizeWeapons(value: unknown): WeaponId[] {
  const owned = new Set<WeaponId>([STARTER_WEAPON]);
  if (Array.isArray(value)) {
    for (const item of value) {
      if (typeof item === "string" && item in WEAPON_INFO) owned.add(item as WeaponId);
    }
  }
  return WEAPON_IDS.filter((id) => owned.has(id));
}

export function normalizeEquipped(value: unknown, owned: WeaponId[]): WeaponId {
  if (typeof value === "string" && owned.includes(value as WeaponId)) return value as WeaponId;
  return owned[owned.length - 1] ?? STARTER_WEAPON;
}

export function normalizeMaterials(value: unknown): MaterialBag {
  const empty = emptyMaterials();
  if (!value || typeof value !== "object") return empty;
  const bag = value as Partial<MaterialBag>;
  return {
    scrap: Math.max(0, Math.floor(Number(bag.scrap) || 0)),
    powder: Math.max(0, Math.floor(Number(bag.powder) || 0)),
    core: Math.max(0, Math.floor(Number(bag.core) || 0)),
  };
}

export function normalizeBlueprints(value: unknown): BlueprintBag {
  const empty = emptyBlueprints();
  if (!value || typeof value !== "object") return empty;
  const bag = value as Partial<BlueprintBag>;
  return {
    "scatter-print": Boolean(bag["scatter-print"]),
    "burst-print": Boolean(bag["burst-print"]),
    "long-print": Boolean(bag["long-print"]),
    "arc-print": Boolean(bag["arc-print"]),
    "cannon-print": Boolean(bag["cannon-print"]),
  };
}

export const WEAPON_PIXELS: Record<WeaponId, string[]> = {
  "wood-pistol": [
    "............",
    ".....3333...",
    "..ggg3663g..",
    ".g66666663..",
    "..gg..33....",
    "............",
  ],
  "sand-nail": [
    "............",
    "....mmmm....",
    ".ggmm66mmg..",
    "g66666666m..",
    ".gg...mm....",
    "............",
  ],
  "well-scatter": [
    "............",
    "...88888....",
    ".gg866668g..",
    "g666666668..",
    ".gg..888....",
    "............",
  ],
  "dock-burst": [
    "............",
    "..mmmmmmm...",
    "g6mm6666mmg.",
    "g66666666m..",
    ".g...mmm....",
    "............",
  ],
  "chisha-long": [
    "............",
    "mmmmmmmmm...",
    "g66666666mg.",
    ".g6......6..",
    "..gg..33....",
    "............",
  ],
  "ruin-arc": [
    "............",
    "..ddee......",
    "g6deeeedg...",
    "g66ee666d...",
    ".gg..dd.....",
    "............",
  ],
  "drought-cannon": [
    "............",
    ".99999999...",
    "g86666669g..",
    "g66666669...",
    ".gg..999....",
    "............",
  ],
};
