"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { chestPickupRows, monsterFighterRows, playerFighterRows } from "@/components/game/pixel-art";
import { PIXEL_PALETTE } from "@/components/game/sprites";
import {
  createArena,
  remainingInWave,
  resizeArena,
  stepArena,
  type ArenaState,
} from "@/lib/game/arena";
import { worldName } from "@/lib/game/combat";
import type { ArenaPickup, CombatFight } from "@/lib/game/types";
import { WEAPON_INFO, WEAPON_PIXELS } from "@/lib/game/weapons";
import { worldById } from "@/lib/game/worlds";

const PALETTE = PIXEL_PALETTE;

function drawSprite(
  ctx: CanvasRenderingContext2D,
  rows: string[],
  x: number,
  y: number,
  scale: number,
  flash: boolean,
) {
  const width = (rows[0]?.length ?? 0) * scale;
  const height = rows.length * scale;
  const left = Math.round(x - width / 2);
  const top = Math.round(y - height / 2);
  for (let row = 0; row < rows.length; row += 1) {
    const line = rows[row] ?? "";
    for (let col = 0; col < line.length; col += 1) {
      const cell = line[col] ?? ".";
      if (cell === ".") continue;
      ctx.fillStyle = flash ? "#f6e7c1" : (PALETTE[cell] ?? "#c4a574");
      ctx.fillRect(left + col * scale, top + row * scale, scale, scale);
    }
  }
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
  });
  const [stick, setStick] = useState({ active: false, x: 0, y: 0, dx: 0, dy: 0 });

  useEffect(() => {
    finishedRef.current = false;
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
          const world = worldById(fight.worldId);
          ctx.imageSmoothingEnabled = false;
          ctx.fillStyle = world.ground;
          ctx.fillRect(0, 0, arena.width, arena.height);
          ctx.fillStyle = world.sky;
          ctx.globalAlpha = 0.35;
          for (let x = 0; x < arena.width; x += 20) {
            ctx.fillRect(x, 0, 10, arena.height);
          }
          ctx.globalAlpha = 1;
          ctx.fillStyle = "#c9843a";
          ctx.globalAlpha = 0.18;
          ctx.beginPath();
          ctx.arc(arena.playerX, arena.playerY, arena.attackRange, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;

          for (const drop of arena.drops) {
            if (drop.pickup.kind === "chest") {
              drawSprite(ctx, chestPickupRows, drop.x, drop.y, 3, false);
            } else if (drop.pickup.kind === "weapon" && drop.pickup.weaponId) {
              drawSprite(ctx, WEAPON_PIXELS[drop.pickup.weaponId], drop.x, drop.y, 3, false);
            } else {
              ctx.fillStyle = drop.pickup.kind === "gold" ? "#e0a45a" : "#c4a574";
              ctx.fillRect(Math.round(drop.x - 6), Math.round(drop.y - 6), 12, 12);
            }
          }
          for (const shot of arena.shots) {
            ctx.fillStyle = "#e0a45a";
            ctx.fillRect(Math.round(shot.x - 3), Math.round(shot.y - 3), 6, 6);
          }
          for (const enemy of arena.enemies) {
            drawSprite(
              ctx,
              monsterFighterRows(fight.monsterKind, enemy.boss),
              enemy.x,
              enemy.y,
              enemy.boss ? 4 : 3,
              enemy.flash > 0,
            );
            const barW = enemy.boss ? 36 : 22;
            ctx.fillStyle = "#1a1008";
            ctx.fillRect(enemy.x - barW / 2, enemy.y - (enemy.boss ? 34 : 22), barW, 4);
            ctx.fillStyle = enemy.boss ? "#e0a45a" : "#c45b3a";
            ctx.fillRect(
              enemy.x - barW / 2,
              enemy.y - (enemy.boss ? 34 : 22),
              barW * (enemy.hp / enemy.maxHp),
              4,
            );
          }
          drawSprite(
            ctx,
            playerFighterRows,
            arena.playerX,
            arena.playerY,
            3,
            arena.invuln > 0 && Math.floor(now / 80) % 2 === 0,
          );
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
          <p className="text-[12px] tracking-[0.2em] text-[#c4a574]">
            割草开战 · {hud.boss ? fight.bossName : fight.enemyName}
          </p>
          <p className="text-[12px] text-[#d8c39a]" data-testid="combat-wave">
            {hud.boss ? "头目波" : `第 ${hud.wave}/${hud.waveCount} 波`} · 剩余 {hud.remaining}
          </p>
          <p className="text-[12px] text-[#c4a574]">
            {weapon.name} · {worldName(fight.worldId)} · 击倒 {hud.kills} · 拾取 {hud.pickups}
          </p>
        </div>
        <div className="pixel-hud justify-end text-right">
          <span className="pixel-pill" data-testid="combat-hp">
            你 {hud.hp}/{hud.maxHp}
          </span>
          <span className="pixel-pill" data-testid="combat-pickups">
            地上 {hud.drops}
          </span>
        </div>
      </div>

      <div
        ref={wrapRef}
        className="combat-arena"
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
