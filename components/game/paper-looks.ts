import type { OpponentId, WeaponId, WorldId } from "@/lib/game/types";

export const PAPER_ASSET_ROOT = "/assets/paper";

const VILLAGE_BG = `${PAPER_ASSET_ROOT}/world_village_bg.webp`;

export const WORLD_BG: Record<WorldId, string> = {
  village: VILLAGE_BG,
  elf: VILLAGE_BG,
  dwarf: VILLAGE_BG,
  treant: VILLAGE_BG,
  orc: VILLAGE_BG,
  dragon: VILLAGE_BG,
  demon: VILLAGE_BG,
};

// 主界面专属全身角色（与牌桌半身像分开设计，透明底）
export const HUB_FOX = `${PAPER_ASSET_ROOT}/hub_fox.webp`;
export const HUB_BUNNY = `${PAPER_ASSET_ROOT}/hub_bunny.webp`;
export const HUB_OWL = `${PAPER_ASSET_ROOT}/hub_owl.webp`;
export const HUB_RACCOON = `${PAPER_ASSET_ROOT}/hub_raccoon.webp`;
export const HUB_FROG = `${PAPER_ASSET_ROOT}/hub_frog.webp`;
export const HUB_CAT = `${PAPER_ASSET_ROOT}/hub_cat.webp`;
export const HUB_BAKED = `${PAPER_ASSET_ROOT}/hub_baked.webp`;
export const BATTLE_EMBLEM = `${PAPER_ASSET_ROOT}/battle_emblem.webp`;
export const BOSS_ARENA = `${PAPER_ASSET_ROOT}/boss_arena.webp`;
export const HUB_FULL_BY_KEY: Record<string, string> = {
  ali: HUB_FOX, laoxiao: HUB_OWL, tuantuan: HUB_BUNNY,
  ahuan: HUB_RACCOON, guazai: HUB_FROG, yetong: HUB_CAT,
};

export const TAVERN_BG = `${PAPER_ASSET_ROOT}/tavern_table_bg.webp`;
export const VILLAGE_LANDSCAPE_BG = `${PAPER_ASSET_ROOT}/world_village_landscape_bg.webp`;

export const WEAPON_ICON: Record<WeaponId, string> = {
  "wood-pistol": `${PAPER_ASSET_ROOT}/cut/weapon_1_wood.webp`,
  "sand-nail": `${PAPER_ASSET_ROOT}/cut/weapon_2_nail.webp`,
  "well-scatter": `${PAPER_ASSET_ROOT}/cut/weapon_3_shotgun.webp`,
  "dock-burst": `${PAPER_ASSET_ROOT}/cut/weapon_4_repeater.webp`,
  "chisha-long": `${PAPER_ASSET_ROOT}/cut/weapon_5_rifle.webp`,
  "ruin-arc": `${PAPER_ASSET_ROOT}/cut/weapon_6_arc.webp`,
  "drought-cannon": `${PAPER_ASSET_ROOT}/cut/weapon_7_cannon.webp`,
};

export type PaperCast = {
  key: string;
  name: string;
  title: string;
  emoji: string;
  bust: string;
  full: string;
};

export const PAPER_CAST: PaperCast[] = [
  { key: "ali", name: "狡狐阿狸", title: "滑头牌手", emoji: "🦊", bust: `${PAPER_ASSET_ROOT}/cut/opp_ali_bust.webp`, full: `${PAPER_ASSET_ROOT}/cut/opp_ali_full.webp` },
  { key: "laoxiao", name: "老枭", title: "紧凶观察", emoji: "🦉", bust: `${PAPER_ASSET_ROOT}/cut/opp_laoxiao_bust.webp`, full: `${PAPER_ASSET_ROOT}/cut/opp_laoxiao_full.webp` },
  { key: "tuantuan", name: "团团", title: "装无辜", emoji: "🐰", bust: `${PAPER_ASSET_ROOT}/cut/opp_tuantuan_bust.webp`, full: `${PAPER_ASSET_ROOT}/cut/opp_tuantuan_full.webp` },
  { key: "ahuan", name: "阿浣", title: "松浪跟注", emoji: "🦝", bust: `${PAPER_ASSET_ROOT}/cut/opp_ahuan_bust.webp`, full: `${PAPER_ASSET_ROOT}/cut/opp_ahuan_full.webp` },
  { key: "guazai", name: "呱仔", title: "跟注站", emoji: "🐸", bust: `${PAPER_ASSET_ROOT}/cut/opp_guazai_bust.webp`, full: `${PAPER_ASSET_ROOT}/cut/opp_guazai_full.webp` },
  { key: "yetong", name: "夜瞳", title: "神秘高手", emoji: "🐱", bust: `${PAPER_ASSET_ROOT}/cut/opp_yetong_bust.webp`, full: `${PAPER_ASSET_ROOT}/cut/opp_yetong_full.webp` },
];

const OPPONENT_CAST_INDEX: Record<OpponentId, number> = {
  akun: 0,
  laojin: 3,
  xiaoman: 2,
  chisha: 5,
};

export function paperCastBySeat(order: number): PaperCast {
  return PAPER_CAST[order % PAPER_CAST.length] ?? PAPER_CAST[0];
}

export function paperCastByOpponent(opponentId: OpponentId | null, order = 0): PaperCast {
  if (!opponentId) return PAPER_CAST[0];
  return PAPER_CAST[OPPONENT_CAST_INDEX[opponentId]] ?? paperCastBySeat(order);
}

// 仓库暂无独立 hero 素材：主角先用团团全身图，避免战斗里渲染成空白兜底形。
export const HERO_FULL = `${PAPER_ASSET_ROOT}/cut/opp_tuantuan_full.webp`;
export const MOB_VILLAGE_DOG = `${PAPER_ASSET_ROOT}/cut/mob_village_dog.webp`;
export const MOB_VILLAGE_BOAR = `${PAPER_ASSET_ROOT}/cut/mob_village_boar.webp`;
export const PAPER_GRAIN = `${PAPER_ASSET_ROOT}/paper-grain.png`;

export function mobAsset(_worldId: WorldId, boss: boolean): string {
  return boss ? MOB_VILLAGE_BOAR : MOB_VILLAGE_DOG;
}
