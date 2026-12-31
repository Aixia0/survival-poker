import type { ArenaPickup, CombatFight, MaterialId, WeaponId } from "./types";
import { MATERIAL_IDS, nextReadyWeapon, WEAPON_INFO } from "./weapons";

export const ARENA_WAVE_COUNT = 4;
export const PICKUP_RADIUS = 22;

export type ArenaEnemy = {
  id: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  radius: number;
  flash: number;
  boss: boolean;
};

export type ArenaShot = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  damage: number;
  pierce: number;
  hitIds: number[];
};

export type ArenaDrop = {
  id: number;
  x: number;
  y: number;
  pickup: ArenaPickup;
};

export type ArenaInput = {
  dx: number;
  dy: number;
};

export type ArenaState = {
  width: number;
  height: number;
  playerX: number;
  playerY: number;
  playerHp: number;
  playerMaxHp: number;
  playerSpeed: number;
  playerRadius: number;
  attackRange: number;
  attackCooldown: number;
  attackTimer: number;
  damage: number;
  pellets: number;
  spread: number;
  pierce: number;
  shotSpeed: number;
  invuln: number;
  wave: number;
  waveCount: number;
  enemies: ArenaEnemy[];
  shots: ArenaShot[];
  drops: ArenaDrop[];
  collected: ArenaPickup[];
  toSpawn: number;
  spawnTimer: number;
  wavePause: number;
  status: "fighting" | "won" | "lost";
  kills: number;
  nextId: number;
  enemyHp: number;
  enemySpeed: number;
  enemyDamage: number;
  enemiesPerWave: number[];
  weaponId: WeaponId;
  ownedWeapons: WeaponId[];
  bossName: string;
  rngState: number;
  damageBonus: number;
  cooldownScale: number;
  extraPellets: number;
};

function nextRng(state: ArenaState): number {
  state.rngState = (Math.imul(state.rngState, 1664525) + 1013904223) >>> 0;
  return state.rngState / 0x100000000;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

export function playerMaxHpFromPower(power: number): number {
  return 36 + power * 2;
}

export function enemiesForWave(wave: number, enemyPower: number, waveCount: number): number {
  if (wave >= waveCount) return 3;
  return 4 + wave * 2 + Math.floor(enemyPower / 18);
}

function applyWeapon(state: ArenaState, weaponId: WeaponId) {
  const weapon = WEAPON_INFO[weaponId] ?? WEAPON_INFO["wood-pistol"];
  state.weaponId = weaponId;
  state.damage = weapon.damage + state.damageBonus;
  state.attackCooldown = Math.max(0.12, weapon.cooldown * state.cooldownScale);
  state.attackRange = weapon.range;
  state.pellets = weapon.pellets + state.extraPellets;
  state.spread = state.pellets > 1 ? Math.max(weapon.spread, 0.12) : weapon.spread;
  state.pierce = weapon.pierce;
  state.shotSpeed = weapon.shotSpeed;
}

export function createArena(fight: CombatFight, width: number, height: number): ArenaState {
  const waveCount = fight.waveCount || ARENA_WAVE_COUNT;
  const enemiesPerWave = Array.from({ length: waveCount }, (_, index) =>
    enemiesForWave(index + 1, fight.enemyPower, waveCount),
  );
  const weapon = WEAPON_INFO[fight.weaponId] ?? WEAPON_INFO["wood-pistol"];
  const state: ArenaState = {
    width,
    height,
    playerX: width / 2,
    playerY: height / 2,
    playerHp: fight.playerMaxHp,
    playerMaxHp: fight.playerMaxHp,
    playerSpeed: 118 + fight.playerPower * 0.6 + (fight.speedBonus || 0),
    playerRadius: 14,
    attackRange: weapon.range + fight.playerPower * 0.4,
    attackCooldown: Math.max(0.12, weapon.cooldown * (fight.cooldownScale || 1)),
    attackTimer: 0.15,
    damage: weapon.damage + (fight.damageBonus || 0),
    pellets: weapon.pellets + (fight.extraPellets || 0),
    spread: weapon.pellets + (fight.extraPellets || 0) > 1 ? Math.max(weapon.spread, 0.12) : weapon.spread,
    pierce: weapon.pierce,
    shotSpeed: weapon.shotSpeed,
    invuln: 0.4,
    wave: 1,
    waveCount,
    enemies: [],
    shots: [],
    drops: [],
    collected: [],
    toSpawn: enemiesPerWave[0] ?? 4,
    spawnTimer: 0.2,
    wavePause: 0,
    status: "fighting",
    kills: 0,
    nextId: 1,
    enemyHp: 8 + Math.floor(fight.enemyPower / 2),
    enemySpeed: 34 + fight.enemyPower * 0.35,
    enemyDamage: 3 + Math.floor(fight.enemyPower / 9),
    enemiesPerWave,
    weaponId: weapon.id,
    ownedWeapons: [weapon.id],
    bossName: fight.bossName,
    rngState: fight.seed || 1,
    damageBonus: fight.damageBonus || 0,
    cooldownScale: fight.cooldownScale || 1,
    extraPellets: fight.extraPellets || 0,
  };
  spawnDrop(state, width / 2 + 46, height / 2 + 8, {
    kind: "chest",
    weaponId: nextReadyWeapon(state.ownedWeapons),
    gold: 18,
    material: "scrap",
    materialCount: 1,
  });
  return state;
}

export function resizeArena(state: ArenaState, width: number, height: number): ArenaState {
  if (width <= 0 || height <= 0) return state;
  const sx = width / Math.max(1, state.width);
  const sy = height / Math.max(1, state.height);
  return {
    ...state,
    width,
    height,
    playerX: clamp(state.playerX * sx, state.playerRadius, width - state.playerRadius),
    playerY: clamp(state.playerY * sy, state.playerRadius, height - state.playerRadius),
    enemies: state.enemies.map((enemy) => ({
      ...enemy,
      x: clamp(enemy.x * sx, enemy.radius, width - enemy.radius),
      y: clamp(enemy.y * sy, enemy.radius, height - enemy.radius),
    })),
    shots: state.shots.map((shot) => ({ ...shot, x: shot.x * sx, y: shot.y * sy })),
    drops: state.drops.map((drop) => ({ ...drop, x: drop.x * sx, y: drop.y * sy })),
  };
}

function spawnDrop(state: ArenaState, x: number, y: number, pickup: ArenaPickup) {
  state.drops.push({
    id: state.nextId,
    x: clamp(x, 16, state.width - 16),
    y: clamp(y, 16, state.height - 16),
    pickup,
  });
  state.nextId += 1;
}

function spawnEnemy(state: ArenaState, boss = false) {
  const margin = 18;
  const edge = Math.floor(nextRng(state) * 4);
  let x = margin;
  let y = margin;
  if (edge === 0) {
    x = margin + nextRng(state) * (state.width - margin * 2);
    y = margin;
  } else if (edge === 1) {
    x = state.width - margin;
    y = margin + nextRng(state) * (state.height - margin * 2);
  } else if (edge === 2) {
    x = margin + nextRng(state) * (state.width - margin * 2);
    y = state.height - margin;
  } else {
    x = margin;
    y = margin + nextRng(state) * (state.height - margin * 2);
  }
  const hp = boss
    ? state.enemyHp * 6 + 24
    : state.enemyHp + Math.floor(nextRng(state) * 3);
  state.enemies.push({
    id: state.nextId,
    x,
    y,
    hp,
    maxHp: hp,
    speed: boss ? state.enemySpeed * 0.62 : state.enemySpeed * (0.88 + nextRng(state) * 0.24),
    damage: boss ? state.enemyDamage + 4 : state.enemyDamage,
    radius: boss ? 22 : 12,
    flash: 0,
    boss,
  });
  state.nextId += 1;
}

function nearestEnemy(state: ArenaState): ArenaEnemy | null {
  let best: ArenaEnemy | null = null;
  let bestDist = Infinity;
  for (const enemy of state.enemies) {
    const d = dist(state.playerX, state.playerY, enemy.x, enemy.y);
    if (d < bestDist) {
      best = enemy;
      bestDist = d;
    }
  }
  return best;
}

function rollKillDrop(state: ArenaState, x: number, y: number, boss: boolean) {
  if (boss) {
    spawnDrop(state, x, y, {
      kind: "chest",
      weaponId: nextReadyWeapon(state.ownedWeapons),
      gold: 28,
      material: "core",
      materialCount: 1,
    });
    return;
  }
  const roll = nextRng(state);
  if (state.kills === 1 || roll < 0.16) {
    spawnDrop(state, x, y, {
      kind: "chest",
      weaponId: nextReadyWeapon(state.ownedWeapons),
      gold: 12 + Math.floor(nextRng(state) * 10),
      material: MATERIAL_IDS[Math.floor(nextRng(state) * MATERIAL_IDS.length)] ?? "scrap",
      materialCount: 1,
    });
    return;
  }
  if (roll < 0.3) {
    const weaponId = nextReadyWeapon(state.ownedWeapons);
    if (weaponId) {
      spawnDrop(state, x, y, {
        kind: "weapon",
        weaponId,
        gold: 0,
        material: null,
        materialCount: 0,
      });
      return;
    }
  }
  if (roll < 0.46) {
    spawnDrop(state, x, y, {
      kind: "gold",
      weaponId: null,
      gold: 6 + Math.floor(nextRng(state) * 8),
      material: null,
      materialCount: 0,
    });
    return;
  }
  if (roll < 0.58) {
    const material = (MATERIAL_IDS[Math.floor(nextRng(state) * MATERIAL_IDS.length)] ?? "scrap") as MaterialId;
    spawnDrop(state, x, y, {
      kind: "material",
      weaponId: null,
      gold: 0,
      material,
      materialCount: 1,
    });
  }
}

function collectDrops(state: ArenaState) {
  const kept: ArenaDrop[] = [];
  for (const drop of state.drops) {
    if (dist(state.playerX, state.playerY, drop.x, drop.y) <= PICKUP_RADIUS + state.playerRadius) {
      state.collected.push(drop.pickup);
      if (drop.pickup.weaponId) {
        if (!state.ownedWeapons.includes(drop.pickup.weaponId)) {
          state.ownedWeapons.push(drop.pickup.weaponId);
        }
        applyWeapon(state, drop.pickup.weaponId);
      }
    } else {
      kept.push(drop);
    }
  }
  state.drops = kept;
}

export function stepArena(state: ArenaState, dt: number, input: ArenaInput): ArenaState {
  if (state.status !== "fighting") return state;
  const next: ArenaState = {
    ...state,
    enemies: state.enemies.map((enemy) => ({ ...enemy })),
    shots: state.shots.map((shot) => ({ ...shot, hitIds: [...shot.hitIds] })),
    drops: state.drops.map((drop) => ({ ...drop, pickup: { ...drop.pickup } })),
    collected: state.collected.map((pickup) => ({ ...pickup })),
    ownedWeapons: [...state.ownedWeapons],
  };
  const step = clamp(dt, 0, 0.05);

  const mag = Math.hypot(input.dx, input.dy);
  const nx = mag > 1 ? input.dx / mag : input.dx;
  const ny = mag > 1 ? input.dy / mag : input.dy;
  next.playerX = clamp(
    next.playerX + nx * next.playerSpeed * step,
    next.playerRadius,
    next.width - next.playerRadius,
  );
  next.playerY = clamp(
    next.playerY + ny * next.playerSpeed * step,
    next.playerRadius,
    next.height - next.playerRadius,
  );

  next.invuln = Math.max(0, next.invuln - step);
  next.attackTimer -= step;

  const bossWave = next.wave >= next.waveCount;
  if (next.wavePause > 0) {
    next.wavePause -= step;
    if (next.wavePause <= 0) {
      next.wave += 1;
      if (next.wave >= next.waveCount) {
        spawnEnemy(next, true);
        next.toSpawn = next.enemiesPerWave[next.wave - 1] ?? 3;
      } else {
        next.toSpawn = next.enemiesPerWave[next.wave - 1] ?? 4;
      }
      next.spawnTimer = 0.15;
    }
  } else if (next.toSpawn > 0) {
    next.spawnTimer -= step;
    if (next.spawnTimer <= 0) {
      spawnEnemy(next, false);
      next.toSpawn -= 1;
      next.spawnTimer = bossWave ? 0.42 : 0.28;
    }
  }

  const target = nearestEnemy(next);
  if (target && next.attackTimer <= 0) {
    const d = dist(next.playerX, next.playerY, target.x, target.y);
    if (d <= next.attackRange) {
      const base = Math.atan2(target.y - next.playerY, target.x - next.playerX);
      for (let i = 0; i < next.pellets; i += 1) {
        const offset = next.pellets === 1 ? 0 : (i - (next.pellets - 1) / 2) * next.spread;
        const angle = base + offset;
        next.shots.push({
          x: next.playerX,
          y: next.playerY,
          vx: Math.cos(angle) * next.shotSpeed,
          vy: Math.sin(angle) * next.shotSpeed,
          life: 0.7,
          damage: next.damage,
          pierce: next.pierce,
          hitIds: [],
        });
      }
      next.attackTimer = next.attackCooldown;
    }
  }

  next.shots = next.shots.filter((shot) => {
    shot.x += shot.vx * step;
    shot.y += shot.vy * step;
    shot.life -= step;
    if (shot.life <= 0) return false;
    for (const enemy of next.enemies) {
      if (enemy.hp <= 0 || shot.hitIds.includes(enemy.id)) continue;
      if (dist(shot.x, shot.y, enemy.x, enemy.y) <= enemy.radius + 5) {
        enemy.hp -= shot.damage;
        enemy.flash = 0.12;
        shot.hitIds.push(enemy.id);
        if (shot.pierce <= 0) return false;
        shot.pierce -= 1;
      }
    }
    return shot.x >= -8 && shot.y >= -8 && shot.x <= next.width + 8 && shot.y <= next.height + 8;
  });

  for (const enemy of next.enemies) {
    enemy.flash = Math.max(0, enemy.flash - step);
    if (enemy.hp <= 0) continue;
    const d = dist(enemy.x, enemy.y, next.playerX, next.playerY);
    if (d > 0.001) {
      enemy.x += ((next.playerX - enemy.x) / d) * enemy.speed * step;
      enemy.y += ((next.playerY - enemy.y) / d) * enemy.speed * step;
    }
    enemy.x = clamp(enemy.x, enemy.radius, next.width - enemy.radius);
    enemy.y = clamp(enemy.y, enemy.radius, next.height - enemy.radius);
    if (next.invuln <= 0 && dist(enemy.x, enemy.y, next.playerX, next.playerY) <= enemy.radius + next.playerRadius) {
      next.playerHp = Math.max(0, next.playerHp - enemy.damage);
      next.invuln = 0.55;
    }
  }

  const dead = next.enemies.filter((enemy) => enemy.hp <= 0);
  for (const enemy of dead) {
    next.kills += 1;
    rollKillDrop(next, enemy.x, enemy.y, enemy.boss);
  }
  next.enemies = next.enemies.filter((enemy) => enemy.hp > 0);

  collectDrops(next);

  if (next.playerHp <= 0) {
    next.status = "lost";
    return next;
  }

  if (next.toSpawn <= 0 && next.enemies.length === 0 && next.wavePause <= 0) {
    if (next.wave >= next.waveCount) {
      next.status = "won";
    } else {
      next.wavePause = 0.9;
    }
  }

  return next;
}

export function remainingInWave(state: ArenaState): number {
  return state.toSpawn + state.enemies.length;
}
