"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { PaperAsset } from "@/components/game/paper-asset";
import { HERO_FULL, mobAsset, PAPER_GRAIN, WEAPON_ICON, WORLD_BG } from "@/components/game/paper-looks";
import {
  createArena,
  remainingInWave,
  resizeArena,
  stepArena,
  type ArenaState,
} from "@/lib/game/arena";
import { worldName } from "@/lib/game/combat";
import type { ArenaPickup, CombatFight } from "@/lib/game/types";
import { WEAPON_INFO } from "@/lib/game/weapons";

type Particle = { x: number; y: number; vx: number; vy: number; life: number; color: string };
type FloatText = { x: number; y: number; text: string; life: number };

const PARTICLE_CAP = 48;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

function drawPaperBody(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  flash: boolean,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = flash ? "#fff6e4" : fill;
  ctx.strokeStyle = "#4a3220";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.48);
  ctx.quadraticCurveTo(-w * 0.55, h * 0.1, -w * 0.28, -h * 0.18);
  ctx.quadraticCurveTo(0, -h * 0.52, w * 0.28, -h * 0.18);
  ctx.quadraticCurveTo(w * 0.55, h * 0.1, 0, h * 0.48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawSpriteOrShape(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  flash: boolean,
) {
  if (image && image.naturalWidth > 0 && image.naturalHeight > 0) {
    ctx.save();
    if (flash) ctx.filter = "brightness(2)";
    const scale = Math.min(w / image.naturalWidth, h / image.naturalHeight);
    const dw = image.naturalWidth * scale;
    const dh = image.naturalHeight * scale;
    ctx.drawImage(image, x - dw / 2, y - dh / 2, dw, dh);
    ctx.restore();
    return;
  }
  drawPaperBody(ctx, x, y, w, h, fill, flash);
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  width: number,
  height: number,
) {
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const dw = image.naturalWidth * scale;
  const dh = image.naturalHeight * scale;
  ctx.drawImage(image, (width - dw) / 2, (height - dh) / 2, dw, dh);
}

function worldMobFilter(worldId: CombatFight["worldId"]): string {
  if (worldId === "elf") return "hue-rotate(28deg) saturate(1.08)";
  if (worldId === "dwarf") return "grayscale(0.35) sepia(0.28) saturate(0.9)";
  if (worldId === "treant") return "hue-rotate(42deg) saturate(0.92) brightness(0.92)";
  if (worldId === "orc") return "sepia(0.35) saturate(1.15) hue-rotate(-8deg)";
  if (worldId === "dragon") return "sepia(0.45) saturate(1.35) hue-rotate(-28deg) brightness(0.78)";
  if (worldId === "demon") return "hue-rotate(250deg) saturate(1.2) brightness(0.72)";
  return "none";
}

export function CombatScene({
  fight,
  onFinish,
}: {
  fight: CombatFight;
  onFinish: (won: boolean, pickups: ArenaPickup[]) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const arenaRef = useRef<ArenaState | null>(null);
  const inputRef = useRef({ dx: 0, dy: 0 });
  const keysRef = useRef(new Set<string>());
  const stickRef = useRef<{ id: number; ox: number; oy: number } | null>(null);
  const finishedRef = useRef(false);
  const onFinishRef = useRef(onFinish);
  const particlesRef = useRef<Particle[]>([]);
  const floatsRef = useRef<FloatText[]>([]);
  const hpRef = useRef<Record<number, number>>({});
  const playerHpRef = useRef(fight.playerMaxHp);
  const shakeRef = useRef(0);
  const tornRef = useRef(0);
  const imagesRef = useRef<{
    hero: HTMLImageElement | null;
    mob: HTMLImageElement | null;
    boss: HTMLImageElement | null;
    bg: HTMLImageElement | null;
    grain: HTMLImageElement | null;
    weapon: HTMLImageElement | null;
  }>({
    hero: null,
    mob: null,
    boss: null,
    bg: null,
    grain: null,
    weapon: null,
  });

  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  const [hud, setHud] = useState({
    hp: fight.playerMaxHp,
    maxHp: fight.playerMaxHp,
    wave: 1,
    waveCount: fight.waveCount,
    remaining: 0,
    kills: 0,
    playerX: 0,
    playerY: 0,
    status: "fighting" as ArenaState["status"],
    weaponId: fight.weaponId,
    pickups: 0,
    drops: 1,
    boss: false,
    wavePause: 0,
    torn: false,
  });
  const [stick, setStick] = useState({ active: false, x: 0, y: 0, dx: 0, dy: 0 });

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      loadImage(HERO_FULL),
      loadImage(mobAsset(fight.worldId, false)),
      loadImage(mobAsset(fight.worldId, true)),
      loadImage(WORLD_BG[fight.worldId]),
      loadImage(PAPER_GRAIN),
      loadImage(WEAPON_ICON[fight.weaponId]),
    ]).then(([hero, mob, boss, bg, grain, weapon]) => {
      if (!cancelled) imagesRef.current = { hero, mob, boss, bg, grain, weapon };
    });
    return () => {
      cancelled = true;
    };
  }, [fight.weaponId, fight.worldId]);

  useEffect(() => {
    finishedRef.current = false;
    particlesRef.current = [];
    floatsRef.current = [];
    hpRef.current = {};
    playerHpRef.current = fight.playerMaxHp;
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    const fit = () => {
      const width = Math.max(240, Math.floor(wrap.clientWidth));
      const height = Math.max(240, Math.floor(wrap.clientHeight));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const nextWidth = Math.floor(width * dpr);
      const nextHeight = Math.floor(height * dpr);
      if (canvas.width !== nextWidth || canvas.height !== nextHeight) {
        canvas.width = nextWidth;
        canvas.height = nextHeight;
      }
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!arenaRef.current) {
        arenaRef.current = createArena(fight, width, height);
      } else if (arenaRef.current.width !== width || arenaRef.current.height !== height) {
        arenaRef.current = resizeArena(arenaRef.current, width, height);
      }
    };

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(wrap);

    const keyName = (event: KeyboardEvent) => event.key.toLowerCase();
    const onKeyDown = (event: KeyboardEvent) => {
      const key = keyName(event);
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
        event.preventDefault();
        keysRef.current.add(key);
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      keysRef.current.delete(keyName(event));
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    let frame = 0;
    let last = performance.now();
    let hudAt = 0;

    const burst = (x: number, y: number, color: string) => {
      for (let i = 0; i < 8; i += 1) {
        if (particlesRef.current.length >= PARTICLE_CAP) particlesRef.current.shift();
        const angle = (Math.PI * 2 * i) / 8;
        particlesRef.current.push({
          x,
          y,
          vx: Math.cos(angle) * (40 + i * 6),
          vy: Math.sin(angle) * (40 + i * 6),
          life: 0.45,
          color,
        });
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const keys = keysRef.current;
      let dx = inputRef.current.dx;
      let dy = inputRef.current.dy;
      if (keys.has("a") || keys.has("arrowleft")) dx -= 1;
      if (keys.has("d") || keys.has("arrowright")) dx += 1;
      if (keys.has("w") || keys.has("arrowup")) dy -= 1;
      if (keys.has("s") || keys.has("arrowdown")) dy += 1;

      if (arenaRef.current) {
        arenaRef.current = stepArena(arenaRef.current, dt, { dx, dy });
        const arena = arenaRef.current;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const shakeX = shakeRef.current > 0 ? (Math.random() - 0.5) * 8 : 0;
          const shakeY = shakeRef.current > 0 ? (Math.random() - 0.5) * 8 : 0;
          shakeRef.current = Math.max(0, shakeRef.current - dt);
          tornRef.current = Math.max(0, tornRef.current - dt);

          ctx.setTransform(1, 0, 0, 1, 0, 0);
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          ctx.setTransform(dpr, 0, 0, dpr, shakeX * dpr, shakeY * dpr);
          ctx.imageSmoothingEnabled = true;

          const bg = imagesRef.current.bg;
          if (bg && bg.naturalWidth > 0) {
            ctx.save();
            ctx.filter = worldMobFilter(fight.worldId);
            drawCover(ctx, bg, arena.width, arena.height);
            ctx.restore();
            ctx.fillStyle = "rgba(62, 107, 72, 0.28)";
            ctx.fillRect(0, 0, arena.width, arena.height);
          } else {
            ctx.fillStyle = getComputedStyle(wrap).getPropertyValue("--world-main").trim() || "#7fb069";
            ctx.fillRect(0, 0, arena.width, arena.height);
          }
          const grain = imagesRef.current.grain;
          if (grain && grain.naturalWidth > 0) {
            ctx.save();
            ctx.globalAlpha = 0.28;
            ctx.globalCompositeOperation = "multiply";
            for (let gx = 0; gx < arena.width; gx += grain.naturalWidth) {
              for (let gy = 0; gy < arena.height; gy += grain.naturalHeight) {
                ctx.drawImage(grain, gx, gy);
              }
            }
            ctx.restore();
          }
          ctx.fillStyle = "rgba(246, 232, 207, 0.12)";
          for (let gx = 0; gx < arena.width; gx += 28) {
            for (let gy = 0; gy < arena.height; gy += 28) {
              if ((gx + gy) % 56 === 0) ctx.fillRect(gx, gy, 10, 10);
            }
          }

          ctx.fillStyle = "#3e6b48";
          ctx.strokeStyle = "#4a3220";
          ctx.lineWidth = 3;
          for (const [tx, ty] of [
            [28, 36],
            [arena.width - 36, 48],
            [40, arena.height - 50],
            [arena.width - 42, arena.height - 40],
          ] as const) {
            ctx.beginPath();
            ctx.moveTo(tx, ty + 28);
            ctx.lineTo(tx - 16, ty + 28);
            ctx.lineTo(tx, ty - 18);
            ctx.lineTo(tx + 16, ty + 28);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
          ctx.strokeStyle = "#4a3220";
          ctx.lineWidth = 4;
          ctx.strokeRect(8, 8, arena.width - 16, arena.height - 16);

          ctx.fillStyle = "rgba(232, 135, 58, 0.16)";
          ctx.beginPath();
          ctx.arc(arena.playerX, arena.playerY, arena.attackRange, 0, Math.PI * 2);
          ctx.fill();

          for (const drop of arena.drops) {
            ctx.fillStyle = drop.pickup.kind === "gold" ? "#e8c36a" : "#f6e8cf";
            ctx.strokeStyle = "#4a3220";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(drop.x - 10, drop.y - 10, 20, 20, 4);
            ctx.fill();
            ctx.stroke();
          }
          for (const shot of arena.shots) {
            ctx.fillStyle = "#e8873a";
            ctx.beginPath();
            ctx.arc(shot.x, shot.y, 5, 0, Math.PI * 2);
            ctx.fill();
          }

          for (const enemy of arena.enemies) {
            const prev = hpRef.current[enemy.id] ?? enemy.hp;
            if (enemy.hp < prev) {
              const dmg = Math.round(prev - enemy.hp);
              floatsRef.current.push({ x: enemy.x, y: enemy.y - 28, text: `-${dmg}`, life: 0.7 });
              burst(enemy.x, enemy.y, "#f6e8cf");
              shakeRef.current = 0.12;
            }
            hpRef.current[enemy.id] = enemy.hp;
            const boxW = enemy.boss ? 128 : 96;
            const boxH = enemy.boss ? 112 : 84;
            ctx.save();
            ctx.filter = enemy.flash > 0 ? "brightness(2)" : worldMobFilter(fight.worldId);
            drawSpriteOrShape(
              ctx,
              enemy.boss ? imagesRef.current.boss : imagesRef.current.mob,
              enemy.x,
              enemy.y,
              boxW,
              boxH,
              enemy.boss ? "#c0392b" : "#c4a15a",
              enemy.flash > 0,
            );
            ctx.restore();
            const barW = enemy.boss ? 64 : 44;
            ctx.fillStyle = "#4a3220";
            ctx.fillRect(enemy.x - barW / 2, enemy.y - boxH / 2 - 10, barW, 6);
            ctx.fillStyle = enemy.boss ? "#e8873a" : "#c0392b";
            ctx.fillRect(enemy.x - barW / 2, enemy.y - boxH / 2 - 10, barW * (enemy.hp / enemy.maxHp), 6);
          }

          if (arena.playerHp < playerHpRef.current) {
            tornRef.current = 0.35;
            shakeRef.current = 0.18;
            burst(arena.playerX, arena.playerY, "#c0392b");
          }
          playerHpRef.current = arena.playerHp;

          drawSpriteOrShape(
            ctx,
            imagesRef.current.hero,
            arena.playerX,
            arena.playerY,
            84,
            112,
            "#f6e8cf",
            arena.invuln > 0 && Math.floor(now / 80) % 2 === 0,
          );
          const weaponArt = imagesRef.current.weapon;
          if (weaponArt && weaponArt.naturalWidth > 0) {
            ctx.save();
            ctx.translate(arena.playerX + 28, arena.playerY + 8);
            const scale = Math.min(52 / weaponArt.naturalWidth, 36 / weaponArt.naturalHeight);
            const dw = weaponArt.naturalWidth * scale;
            const dh = weaponArt.naturalHeight * scale;
            ctx.drawImage(weaponArt, 0, -dh / 2, dw, dh);
            ctx.restore();
          }

          particlesRef.current = particlesRef.current.filter((particle) => {
            particle.life -= dt;
            particle.x += particle.vx * dt;
            particle.y += particle.vy * dt;
            particle.vy += 80 * dt;
            if (particle.life <= 0) return false;
            ctx.globalAlpha = Math.max(0, particle.life * 2);
            ctx.fillStyle = particle.color;
            ctx.fillRect(particle.x, particle.y, 7, 7);
            ctx.globalAlpha = 1;
            return true;
          });

          floatsRef.current = floatsRef.current.filter((item) => {
            item.life -= dt;
            item.y -= 28 * dt;
            if (item.life <= 0) return false;
            ctx.font = "800 18px 'Microsoft YaHei', sans-serif";
            ctx.lineWidth = 4;
            ctx.strokeStyle = "#4a3220";
            ctx.fillStyle = "#fff6e4";
            ctx.strokeText(item.text, item.x, item.y);
            ctx.fillText(item.text, item.x, item.y);
            return true;
          });
        }

        if (now - hudAt > 80) {
          hudAt = now;
          setHud({
            hp: arena.playerHp,
            maxHp: arena.playerMaxHp,
            wave: arena.wave,
            waveCount: arena.waveCount,
            remaining: remainingInWave(arena),
            kills: arena.kills,
            playerX: Math.round(arena.playerX),
            playerY: Math.round(arena.playerY),
            status: arena.status,
            weaponId: arena.weaponId,
            pickups: arena.collected.length,
            drops: arena.drops.length,
            boss: arena.wave >= arena.waveCount,
            wavePause: arena.wavePause,
            torn: tornRef.current > 0,
          });
        }

        if (arena.status !== "fighting" && !finishedRef.current) {
          finishedRef.current = true;
          window.setTimeout(
            () => onFinishRef.current(arena.status === "won", arena.collected),
            420,
          );
        }
      }
      frame = window.requestAnimationFrame(loop);
    };
    frame = window.requestAnimationFrame(loop);

    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [fight]);

  function pointerPos(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function applyStick(x: number, y: number, originX: number, originY: number) {
    const dx = x - originX;
    const dy = y - originY;
    const mag = Math.hypot(dx, dy);
    const max = 46;
    const scale = mag > max ? max / mag : 1;
    const sx = dx * scale;
    const sy = dy * scale;
    inputRef.current = { dx: sx / max, dy: sy / max };
    setStick({ active: true, x: originX, y: originY, dx: sx, dy: sy });
  }

  const weapon = WEAPON_INFO[hud.weaponId];

  return (
    <section
      className="combat-shell"
      data-testid="combat-screen"
      data-enemy-kind={fight.monsterKind}
      data-world={fight.worldId}
      data-boss={fight.bossName}
    >
      <div className="combat-hud">
        <div>
          <p className="text-sm font-bold tracking-[0.04em]">
            割草开战 · {hud.boss ? fight.bossName : fight.enemyName}
          </p>
          <p className="text-sm" data-testid="combat-wave">
            {hud.boss ? "头目波" : `第 ${hud.wave}/${hud.waveCount} 波`} · 剩余 {hud.remaining} · 击倒 {hud.kills}
          </p>
          <p className="combat-hud-weapon text-sm">
            <PaperAsset src={WEAPON_ICON[hud.weaponId]} alt={weapon.name} label={weapon.name} width={28} height={20} />
            {weapon.name} · {worldName(fight.worldId)}
          </p>
        </div>
        <div className="paper-hud justify-end text-right">
          <span className="paper-pill" data-testid="combat-hp">
            你 {hud.hp}/{hud.maxHp}
          </span>
          <span className="paper-pill" data-testid="combat-pickups">
            地上 {hud.drops}
          </span>
        </div>
      </div>

      <div
        ref={wrapRef}
        className={`combat-arena ${hud.torn ? "is-torn" : ""}`}
        data-testid="combat-arena"
        data-player-x={hud.playerX}
        data-player-y={hud.playerY}
        data-wave={hud.wave}
        data-status={hud.status}
        data-pickups={hud.pickups}
        data-drops={hud.drops}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          const pos = pointerPos(event);
          stickRef.current = { id: event.pointerId, ox: pos.x, oy: pos.y };
          applyStick(pos.x, pos.y, pos.x, pos.y);
        }}
        onPointerMove={(event) => {
          const current = stickRef.current;
          if (!current || current.id !== event.pointerId) return;
          const pos = pointerPos(event);
          applyStick(pos.x, pos.y, current.ox, current.oy);
        }}
        onPointerUp={(event) => {
          if (stickRef.current?.id !== event.pointerId) return;
          stickRef.current = null;
          inputRef.current = { dx: 0, dy: 0 };
          setStick({ active: false, x: 0, y: 0, dx: 0, dy: 0 });
        }}
        onPointerCancel={() => {
          stickRef.current = null;
          inputRef.current = { dx: 0, dy: 0 };
          setStick({ active: false, x: 0, y: 0, dx: 0, dy: 0 });
        }}
      >
        <canvas ref={canvasRef} className="combat-canvas" data-testid="combat-canvas" />
        {hud.wavePause > 0 ? (
          <div className="combat-upgrade" data-testid="wave-upgrade-shell">
            <p>波次间歇</p>
            <p className="combat-upgrade-todo">TODO：三选一强化尚未接入玩法，这里只放扑克牌壳。</p>
            <div className="combat-upgrade-cards">
              {["甲", "乙", "丙"].map((label) => (
                <div key={label} className="paper-card-face paper-card">
                  <div className="paper-card-rank">{label}</div>
                  <div className="paper-card-suit">纸</div>
                  <div className="paper-card-rank paper-card-rank-end">{label}</div>
                </div>
              ))}
            </div>
          </div>
        ) : null}
        {stick.active ? (
          <div
            className="combat-stick"
            data-testid="combat-joystick"
            style={{ left: stick.x, top: stick.y }}
          >
            <div className="combat-stick-knob" style={{ transform: `translate(${stick.dx}px, ${stick.dy}px)` }} />
          </div>
        ) : (
          <p className="combat-hint">拖动屏幕或用方向键移动。靠近的怪物会自动挨打。走过掉落就能捡，离场后不带走。</p>
        )}
      </div>

      <div className="combat-bars">
        <div className="combat-bar">
          <div className="combat-bar-label">
            <span>你</span>
            <span>
              {hud.hp}/{hud.maxHp}
            </span>
          </div>
          <div className="combat-bar-track">
            <div
              className="combat-bar-fill"
              style={{ width: `${Math.max(0, Math.round((hud.hp / Math.max(1, hud.maxHp)) * 100))}%` }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
