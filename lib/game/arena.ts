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
  kx: number;
  ky: number;
  wobble: number;
};

export type ArenaEvent =
  | { type: "shoot"; x: number; y: number; angle: number }
  | { type: "hit"; x: number; y: number; damage: number; crit: boolean; boss: boolean }
  | { type: "kill"; x: number; y: number; boss: boolean; combo: number }
  | { type: "playerHurt"; x: number; y: number; damage: number }
  | { type: "bossSpawn"; x: number; y: number }
  | { type: "pickup"; x: number; y: number }
  | { type: "orb"; x: number; y: number; kind: "gold" | "xp" };

export type ArenaOrb = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: "gold" | "xp";
  value: number;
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
  events: ArenaEvent[];
  orbs: ArenaOrb[];
  orbGold: number;
  orbXp: number;
  combo: number;
  comboTimer: number;
  maxCombo: number;
  elapsed: number;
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
  if (wave >= waveCount) return 10;
  return 14 + wave * 5 + Math.floor(enemyPower / 8);
}

export const MAX_ONSCREEN = 30;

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
    playerSpeed: 134 + fight.playerPower * 0.7 + (fight.speedBonus || 0),
    playerRadius: 14,
    attackRange: weapon.range + fight.playerPower * 0.5,
    attackCooldown: Math.max(0.12, weapon.cooldown * (fight.cooldownScale || 1)),
    attackTimer: 0.15,
    damage: weapon.damage + (fight.damageBonus || 0),
    pellets: weapon.pellets + (fight.extraPellets || 0),
    spread: weapon.pellets + (fight.extraPellets || 0) > 1 ? Math.max(weapon.spread, 0.12) : weapon.spread,
    pierce: weapon.pierce,
    shotSpeed: weapon.shotSpeed,
    invuln: 0.5,
    wave: 1,
    waveCount,
    enemies: [],
    shots: [],
    drops: [],
    collected: [],
    toSpawn: enemiesPerWave[0] ?? 4,
    spawnTimer: 0.05,
    wavePause: 0,
    status: "fighting",
    kills: 0,
    nextId: 1,
    enemyHp: 4 + Math.floor(fight.enemyPower / 5),
    enemySpeed: 70 + fight.enemyPower * 0.55,
    enemyDamage: 5 + Math.floor(fight.enemyPower / 10),
    enemiesPerWave,
    weaponId: weapon.id,
    ownedWeapons: [weapon.id],
    bossName: fight.bossName,
    rngState: fight.seed || 1,
    damageBonus: fight.damageBonus || 0,
    cooldownScale: fight.cooldownScale || 1,
    extraPellets: fight.extraPellets || 0,
    events: [],
    orbs: [],
    orbGold: 0,
    orbXp: 0,
    combo: 0,
    comboTimer: 0,
    maxCombo: 0,
    elapsed: 0,
  };
  spawnDrop(state, width / 2 + 46, height / 2 + 8, {
    kind: "chest",
    weaponId: null,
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

function spawnEnemy(state: ArenaState, boss = false, anchor?: { x: number; y: number }) {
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
  if (anchor) {
    x = clamp(anchor.x + (nextRng(state) - 0.5) * 90, margin, state.width - margin);
    y = clamp(anchor.y + (nextRng(state) - 0.5) * 90, margin, state.height - margin);
  }
  const hp = boss
    ? state.enemyHp * 14 + 42
    : state.enemyHp + Math.floor(nextRng(state) * 3);
  state.enemies.push({
    id: state.nextId,
    x,
    y,
    hp,
    maxHp: hp,
    speed: boss ? state.enemySpeed * 0.58 : state.enemySpeed * (0.9 + nextRng(state) * 0.35),
    damage: boss ? state.enemyDamage + 5 : state.enemyDamage,
    radius: boss ? 26 : 12,
    flash: 0,
    boss,
    kx: 0,
    ky: 0,
    wobble: nextRng(state) * Math.PI * 2,
  });
  if (boss) state.events.push({ type: "bossSpawn", x, y });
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
  if (state.kills === 1 || roll < 0.07) {
    spawnDrop(state, x, y, {
      kind: "chest",
      weaponId: nextReadyWeapon(state.ownedWeapons),
      gold: 12 + Math.floor(nextRng(state) * 10),
      material: MATERIAL_IDS[Math.floor(nextRng(state) * MATERIAL_IDS.length)] ?? "scrap",
      materialCount: 1,
    });
    return;
  }
  if (roll < 0.13) {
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
  if (roll < 0.22) {
    spawnDrop(state, x, y, {
      kind: "gold",
      weaponId: null,
      gold: 6 + Math.floor(nextRng(state) * 8),
      material: null,
      materialCount: 0,
    });
    return;
  }
  if (roll < 0.3) {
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
  // 暂停/结束帧不产生新事件：清空避免消费方每帧重复粒子/音效。
  if (state.status !== "fighting") return state.events.length ? { ...state, events: [] } : state;
  const next: ArenaState = {
    ...state,
    enemies: state.enemies.map((enemy) => ({ ...enemy })),
    shots: state.shots.map((shot) => ({ ...shot, hitIds: [...shot.hitIds] })),
    drops: state.drops.map((drop) => ({ ...drop, pickup: { ...drop.pickup } })),
    collected: state.collected.map((pickup) => ({ ...pickup })),
    ownedWeapons: [...state.ownedWeapons],
    events: [],
    orbs: state.orbs.map((orb) => ({ ...orb })),
  };
  next.elapsed += clamp(dt, 0, 0.05);
  if (next.comboTimer > 0) {
    next.comboTimer -= clamp(dt, 0, 0.05);
    if (next.comboTimer <= 0) next.combo = 0;
  }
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
      next.spawnTimer = 0.1;
    }
  } else if (next.toSpawn > 0 && next.enemies.length < MAX_ONSCREEN) {
    next.spawnTimer -= step;
    if (next.spawnTimer <= 0) {
      const batch = Math.min(next.toSpawn, bossWave ? 3 : 5);
      spawnEnemy(next, false);
      const anchor = next.enemies[next.enemies.length - 1];
      for (let i = 1; i < batch; i += 1) spawnEnemy(next, false, anchor);
      next.toSpawn -= batch;
      next.spawnTimer = bossWave ? 1.0 : 0.7;
    }
  }

  const target = nearestEnemy(next);
  if (target && next.attackTimer <= 0) {
    const d = dist(next.playerX, next.playerY, target.x, target.y);
    if (d <= next.attackRange) {
      const lead = Math.min(0.35, d / Math.max(1, next.shotSpeed));
      const base = Math.atan2(
        target.y + ((next.playerY - target.y) / Math.max(1, d)) * target.speed * lead - next.playerY,
        target.x + ((next.playerX - target.x) / Math.max(1, d)) * target.speed * lead - next.playerX,
      );
      next.events.push({ type: "shoot", x: next.playerX, y: next.playerY, angle: base });
      for (let i = 0; i < next.pellets; i += 1) {
        const offset = next.pellets === 1 ? 0 : (i - (next.pellets - 1) / 2) * next.spread;
        const angle = base + offset;
        next.shots.push({
          x: next.playerX,
          y: next.playerY,
          vx: Math.cos(angle) * next.shotSpeed,
          vy: Math.sin(angle) * next.shotSpeed,
          life: 0.85,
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
      if (dist(shot.x, shot.y, enemy.x, enemy.y) <= enemy.radius + 9) {
        const crit = nextRng(next) < 0.16;
        const dealt = crit ? shot.damage * 2 : shot.damage;
        enemy.hp -= dealt;
        enemy.flash = 0.14;
        const kb = enemy.boss ? 26 : crit ? 190 : 120;
        const sp = Math.max(1, Math.hypot(shot.vx, shot.vy));
        enemy.kx += (shot.vx / sp) * kb;
        enemy.ky += (shot.vy / sp) * kb;
        next.events.push({ type: "hit", x: enemy.x, y: enemy.y, damage: dealt, crit, boss: enemy.boss });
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
    enemy.wobble -= step;
    const lunging = !enemy.boss && d < 86 && d > 30 && enemy.wobble <= 0;
    if (lunging) enemy.wobble = 1.6 + (enemy.id % 5) * 0.22;
    const moveSpeed = enemy.speed * (enemy.wobble > 1.25 && !enemy.boss ? 2.15 : 1);
    if (d > 0.001) {
      enemy.x += ((next.playerX - enemy.x) / d) * moveSpeed * step;
      enemy.y += ((next.playerY - enemy.y) / d) * moveSpeed * step;
    }
    enemy.x += enemy.kx * step;
    enemy.y += enemy.ky * step;
    enemy.kx *= Math.max(0, 1 - step * 9);
    enemy.ky *= Math.max(0, 1 - step * 9);
    for (const other of next.enemies) {
      if (other === enemy || other.hp <= 0) continue;
      const od = dist(enemy.x, enemy.y, other.x, other.y);
      const minD = enemy.radius + other.radius;
      if (od > 0.001 && od < minD) {
        enemy.x += ((enemy.x - other.x) / od) * (minD - od) * 0.32;
        enemy.y += ((enemy.y - other.y) / od) * (minD - od) * 0.32;
      }
    }
    enemy.x = clamp(enemy.x, enemy.radius, next.width - enemy.radius);
    enemy.y = clamp(enemy.y, enemy.radius, next.height - enemy.radius);
    if (next.invuln <= 0 && dist(enemy.x, enemy.y, next.playerX, next.playerY) <= enemy.radius + next.playerRadius) {
      next.playerHp = Math.max(0, next.playerHp - enemy.damage);
      next.invuln = 0.45;
      next.combo = 0;
      next.comboTimer = 0;
      next.events.push({ type: "playerHurt", x: next.playerX, y: next.playerY, damage: enemy.damage });
    }
  }

  const dead = next.enemies.filter((enemy) => enemy.hp <= 0);
  for (const enemy of dead) {
    next.kills += 1;
    next.combo += 1;
    next.comboTimer = 2.5;
    next.maxCombo = Math.max(next.maxCombo, next.combo);
    next.events.push({ type: "kill", x: enemy.x, y: enemy.y, boss: enemy.boss, combo: next.combo });
    const orbCount = enemy.boss ? 10 : 2;
    for (let i = 0; i < orbCount; i += 1) {
      const a = nextRng(next) * Math.PI * 2;
      next.orbs.push({
        id: next.nextId,
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(a) * (50 + nextRng(next) * 70),
        vy: Math.sin(a) * (50 + nextRng(next) * 70),
        kind: i % 2 === 0 ? "gold" : "xp",
        value: enemy.boss ? 3 : 1,
      });
      next.nextId += 1;
    }
    rollKillDrop(next, enemy.x, enemy.y, enemy.boss);
  }
  if (next.orbs.length > 90) next.orbs.splice(0, next.orbs.length - 90);
  next.enemies = next.enemies.filter((enemy) => enemy.hp > 0);

  next.orbs = next.orbs.filter((orb) => {
    const d = dist(orb.x, orb.y, next.playerX, next.playerY);
    if (d < 26) {
      if (orb.kind === "gold") next.orbGold += orb.value;
      else next.orbXp += orb.value;
      next.events.push({ type: "orb", x: next.playerX, y: next.playerY, kind: orb.kind });
      return false;
    }
    if (d < 150) {
      const pull = 560 * step;
      orb.vx += ((next.playerX - orb.x) / Math.max(1, d)) * pull;
      orb.vy += ((next.playerY - orb.y) / Math.max(1, d)) * pull;
    }
    orb.vx *= Math.max(0, 1 - step * 3.2);
    orb.vy *= Math.max(0, 1 - step * 3.2);
    orb.x += orb.vx * step;
    orb.y += orb.vy * step;
    return true;
  });
  for (const drop of next.drops) {
    const d = dist(drop.x, drop.y, next.playerX, next.playerY);
    if (d > 30 && d < 120) {
      drop.x += ((next.playerX - drop.x) / d) * 150 * step;
      drop.y += ((next.playerY - drop.y) / d) * 150 * step;
    }
  }
  const collectedBefore = next.collected.length;
  collectDrops(next);
  if (next.collected.length > collectedBefore) {
    next.events.push({ type: "pickup", x: next.playerX, y: next.playerY });
  }

  if (next.playerHp <= 0) {
    next.status = "lost";
    return next;
  }

  if (next.toSpawn <= 0 && next.enemies.length === 0 && next.wavePause <= 0) {
    if (next.wave >= next.waveCount) {
      next.status = "won";
    } else {
      next.wavePause = 0.7;
    }
  }

  return next;
}

export function remainingInWave(state: ArenaState): number {
  return state.toSpawn + state.enemies.length;
}
