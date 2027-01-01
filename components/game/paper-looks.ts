import type { OpponentId, WeaponId, WorldId } from "@/lib/game/types";

export const PAPER_ASSET_ROOT = "/assets/paper";

export const WORLD_BG: Record<WorldId, string> = {
  village: `${PAPER_ASSET_ROOT}/world_village_bg.webp`,
  elf: `${PAPER_ASSET_ROOT}/world_elf_bg.webp`,
  dwarf: `${PAPER_ASSET_ROOT}/world_dwarf_bg.webp`,
  treant: `${PAPER_ASSET_ROOT}/world_treant_bg.webp`,
  orc: `${PAPER_ASSET_ROOT}/world_orc_bg.webp`,
  dragon: `${PAPER_ASSET_ROOT}/world_dragon_bg.webp`,
  demon: `${PAPER_ASSET_ROOT}/world_demon_bg.webp`,
};

export const WEAPON_ICON: Record<WeaponId, string> = {
  "wood-pistol": `${PAPER_ASSET_ROOT}/weapon_wood-pistol.webp`,
  "sand-nail": `${PAPER_ASSET_ROOT}/weapon_sand-nail.webp`,
  "well-scatter": `${PAPER_ASSET_ROOT}/weapon_well-scatter.webp`,
  "dock-burst": `${PAPER_ASSET_ROOT}/weapon_dock-burst.webp`,
  "chisha-long": `${PAPER_ASSET_ROOT}/weapon_chisha-long.webp`,
  "ruin-arc": `${PAPER_ASSET_ROOT}/weapon_ruin-arc.webp`,
  "drought-cannon": `${PAPER_ASSET_ROOT}/weapon_drought-cannon.webp`,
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
  { key: "ali", name: "狡狐阿狸", title: "滑头牌手", emoji: "🦊", bust: `${PAPER_ASSET_ROOT}/opp_ali_bust.webp`, full: `${PAPER_ASSET_ROOT}/opp_ali_full.webp` },
  { key: "laoxiao", name: "老枭", title: "紧凶观察", emoji: "🦉", bust: `${PAPER_ASSET_ROOT}/opp_laoxiao_bust.webp`, full: `${PAPER_ASSET_ROOT}/opp_laoxiao_full.webp` },
  { key: "tuantuan", name: "团团", title: "装无辜", emoji: "🐰", bust: `${PAPER_ASSET_ROOT}/opp_tuantuan_bust.webp`, full: `${PAPER_ASSET_ROOT}/opp_tuantuan_full.webp` },
  { key: "ahuan", name: "阿浣", title: "松浪跟注", emoji: "🦝", bust: `${PAPER_ASSET_ROOT}/opp_ahuan_bust.webp`, full: `${PAPER_ASSET_ROOT}/opp_ahuan_full.webp` },
  { key: "guazai", name: "呱仔", title: "跟注站", emoji: "🐸", bust: `${PAPER_ASSET_ROOT}/opp_guazai_bust.webp`, full: `${PAPER_ASSET_ROOT}/opp_guazai_full.webp` },
  { key: "yetong", name: "夜瞳", title: "神秘高手", emoji: "🐱", bust: `${PAPER_ASSET_ROOT}/opp_yetong_bust.webp`, full: `${PAPER_ASSET_ROOT}/opp_yetong_full.webp` },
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

export const HERO_FULL = `${PAPER_ASSET_ROOT}/hero_full.webp`;

export function mobAsset(worldId: WorldId, boss: boolean): string {
  if (worldId === "village") {
    return boss ? `${PAPER_ASSET_ROOT}/mob_village_2.webp` : `${PAPER_ASSET_ROOT}/mob_village_1.webp`;
  }
  return `${PAPER_ASSET_ROOT}/mob_${worldId}_${boss ? "boss" : "1"}.webp`;
}
