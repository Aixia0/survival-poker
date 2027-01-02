"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { PaperAsset } from "@/components/game/paper-asset";
import { HERO_FULL, mobAsset, PAPER_GRAIN, WEAPON_ICON } from "@/components/game/paper-looks";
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

type Particle = {
  x: number; y: number; vx: number; vy: number; life: number; maxLife: number;
  color: string; size: number; rot: number; vr: number; grav: number; shape: "shard" | "spark" | "shell" | "ring";
};
type FloatText = { x: number; y: number; text: string; life: number; crit: boolean; vx: number };

const PARTICLE_CAP = 260;
const PAPER_COLORS = ["#f6e8cf", "#e8873a", "#2a7f8e", "#f4a7b9", "#e8c36a", "#8fb573"];

/** WebAudio 合成短音：无外部文件，首次用户交互后初始化。 */
let audioCtx: AudioContext | null = null;
function ensureAudio() {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === "suspended") void audioCtx.resume();
  return audioCtx;
}
let lastShotSfx = 0;
function sfx(kind: "shoot" | "hit" | "kill" | "crit" | "hurt" | "pickup" | "boss" | "combo") {
  const ctx = audioCtx;
  if (!ctx || ctx.state !== "running") return;
  const now = ctx.currentTime;
  if (kind === "shoot") {
    if (now - lastShotSfx < 0.07) return;
    lastShotSfx = now;
  }
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain); gain.connect(ctx.destination);
  const conf: Record<string, [number, number, number, OscillatorType, number]> = {
    shoot: [620, 180, 0.06, "square", 0.05],
    hit: [240, 120, 0.05, "triangle", 0.06],
    kill: [520, 90, 0.14, "sawtooth", 0.09],
    crit: [980, 240, 0.16, "square", 0.1],
    hurt: [160, 70, 0.2, "sawtooth", 0.12],
    pickup: [760, 1180, 0.12, "sine", 0.08],
    boss: [98, 55, 0.7, "sawtooth", 0.16],
    combo: [660, 1320, 0.18, "triangle", 0.1],
  };
  const [f0, f1, dur, type, vol] = conf[kind];
  osc.type = type;
  osc.frequency.setValueAtTime(f0, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, f1), now + dur);
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.start(now); osc.stop(now + dur + 0.02);
}

type WaveUpgrade = {
  id: string;
  icon: string;
  name: string;
  detail: string;
  apply: (arena: ArenaState) => void;
};

const WAVE_UPGRADES: WaveUpgrade[] = [
  {
    id: "heal",
    icon: "🍙",
    name: "吃个饭团",
    detail: "回复 35% 生命",
    apply: (a) => { a.playerHp = Math.min(a.playerMaxHp, a.playerHp + Math.ceil(a.playerMaxHp * 0.35)); },
  },
  {
    id: "damage",
    icon: "💥",
    name: "纸弹加料",
    detail: "伤害 +2（本场）",
    apply: (a) => { a.damageBonus += 2; a.damage += 2; },
  },
  {
    id: "rapid",
    icon: "⚡",
    name: "手速拉满",
    detail: "攻速 +18%（本场）",
    apply: (a) => { a.cooldownScale *= 0.85; a.attackCooldown = Math.max(0.1, a.attackCooldown * 0.85); },
  },
  {
    id: "speed",
    icon: "👟",
    name: "纸鞋轻功",
    detail: "移速 +15%（本场）",
    apply: (a) => { a.playerSpeed *= 1.15; },
  },
  {
    id: "range",
    icon: "🎯",
    name: "眼神变好",
    detail: "射程 +30（本场）",
    apply: (a) => { a.attackRange += 30; },
  },
  {
    id: "pellet",
    icon: "✨",
    name: "多打一发",
    detail: "子弹 +1（本场）",
    apply: (a) => { a.extraPellets += 1; a.pellets += 1; a.spread = Math.max(a.spread, 0.12); },
  },
  {
    id: "maxhp",
    icon: "❤️",
    name: "纸甲加厚",
    detail: "生命上限 +12 并回复 12",
    apply: (a) => { a.playerMaxHp += 12; a.playerHp = Math.min(a.playerMaxHp, a.playerHp + 12); },
  },
];

function upgradesForWave(wave: number): WaveUpgrade[] {
  const start = ((wave - 1) * 3) % WAVE_UPGRADES.length;
  return [0, 1, 2].map((i) => WAVE_UPGRADES[(start + i * 2) % WAVE_UPGRADES.length]);
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

function drawGroundShadow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number) {
  ctx.save();
  ctx.fillStyle = "rgba(46, 32, 18, 0.32)";
  ctx.beginPath();
  ctx.ellipse(x, y, w / 2, Math.max(5, w * 0.11), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** 素材缺失时的纸片小人兜底：兔耳+黄毛衣，绝不渲染成空白块。 */
function drawPaperHero(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, flash: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#4a3220";
  const skin = flash ? "#fff6e4" : "#fff1f2";
  // 兔耳
  for (const side of [-1, 1]) {
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(side * w * 0.16, -h * 0.42, w * 0.11, h * 0.16, side * 0.18, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#f4a7b9";
    ctx.beginPath();
    ctx.ellipse(side * w * 0.16, -h * 0.42, w * 0.05, h * 0.1, side * 0.18, 0, Math.PI * 2);
    ctx.fill();
  }
  // 头
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.2, w * 0.3, h * 0.2, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#4a3220";
  for (const side of [-1, 1]) { ctx.beginPath(); ctx.arc(side * w * 0.11, -h * 0.22, 3, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = "#f4a7b9";
  for (const side of [-1, 1]) { ctx.beginPath(); ctx.ellipse(side * w * 0.2, -h * 0.14, 6, 4, 0, 0, Math.PI * 2); ctx.fill(); }
  // 黄毛衣身体
  ctx.fillStyle = flash ? "#fff6e4" : "#e8b13a";
  ctx.beginPath();
  ctx.roundRect(-w * 0.28, -h * 0.02, w * 0.56, h * 0.34, 14);
  ctx.fill(); ctx.stroke();
  // 脚
  ctx.fillStyle = "#2a7f8e";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * w * 0.14, h * 0.4, w * 0.13, h * 0.07, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function drawSpriteOrShape(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement | HTMLCanvasElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  flash: boolean,
): { dw: number; dh: number } {
  const iw = image ? ("naturalWidth" in image ? image.naturalWidth : image.width) : 0;
  const ih = image ? ("naturalHeight" in image ? image.naturalHeight : image.height) : 0;
  if (image && iw > 0 && ih > 0) {
    const scale = Math.min(w / iw, h / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.save();
    ctx.shadowColor = "rgba(46, 32, 18, 0.45)";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 3;
    ctx.drawImage(image, x - dw / 2, y - dh / 2, dw, dh);
    ctx.restore();
    return { dw, dh };
  }
  if (fill === "#f6e8cf") {
    drawPaperHero(ctx, x, y, w, h, flash);
  } else {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = flash ? "#fff6e4" : fill;
    ctx.strokeStyle = "#4a3220";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.42, h * 0.34, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#4a3220";
    for (const side of [-1, 1]) { ctx.beginPath(); ctx.arc(side * w * 0.14, -h * 0.08, 3.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  return { dw: w * 0.8, dh: h * 0.85 };
}

/** 纸艺草地战场：分层波浪草地+小径+纸树/栅栏/花草，不用村庄全景图。 */
function drawGrassField(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  worldId: CombatFight["worldId"],
) {
  const palettes: Record<string, string[]> = {
    village: ["#a8c686", "#8fb573", "#77a35f", "#5f8f4e"],
    elf: ["#9fd3a8", "#7cbf8e", "#5da873", "#478c5c"],
    dwarf: ["#c2b280", "#a89a68", "#8f8157", "#756845"],
    treant: ["#7fae7a", "#64955f", "#4d7d4a", "#3a653c"],
    orc: ["#d6bd7d", "#c2a55e", "#a98c48", "#8f743a"],
    dragon: ["#8a6a58", "#75564a", "#5f453e", "#4a3630"],
    demon: ["#7a6a8a", "#645374", "#50425f", "#3e334a"],
  };
  const bands = palettes[worldId] ?? palettes.village;
  ctx.fillStyle = bands[0];
  ctx.fillRect(0, 0, width, height);
  // 分层波浪草地（剪纸层叠）
  for (let i = 1; i < bands.length; i += 1) {
    const baseY = (height / bands.length) * i;
    ctx.fillStyle = bands[i];
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(0, baseY + Math.sin(i * 2.1) * 14);
    for (let x = 0; x <= width; x += 24) {
      ctx.lineTo(x, baseY + Math.sin(x / 70 + i * 2.1) * 14);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(74, 50, 32, 0.25)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // 奶油小径斜穿
  ctx.save();
  ctx.strokeStyle = "rgba(246, 232, 207, 0.75)";
  ctx.lineWidth = Math.max(34, width * 0.11);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(width * 0.18, height + 20);
  ctx.quadraticCurveTo(width * 0.42, height * 0.55, width * 0.72, -20);
  ctx.stroke();
  ctx.strokeStyle = "rgba(74, 50, 32, 0.18)";
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 10]);
  ctx.stroke();
  ctx.restore();
  // 确定性散布：草丛/小花/石头
  let seed = 42;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 46; i += 1) {
    const x = 16 + rand() * (width - 32);
    const y = 16 + rand() * (height - 32);
    const kind = i % 3;
    if (kind === 0) {
      ctx.strokeStyle = "rgba(46, 90, 52, 0.8)";
      ctx.lineWidth = 2.5;
      for (const dx of [-5, 0, 5]) {
        ctx.beginPath(); ctx.moveTo(x + dx, y); ctx.quadraticCurveTo(x + dx * 1.6, y - 8, x + dx * 2, y - 13); ctx.stroke();
      }
    } else if (kind === 1) {
      ctx.fillStyle = ["#f4a7b9", "#fff6e4", "#e8873a"][i % 3];
      for (let petal = 0; petal < 5; petal += 1) {
        const a = (Math.PI * 2 * petal) / 5;
        ctx.beginPath(); ctx.arc(x + Math.cos(a) * 4, y + Math.sin(a) * 4, 3.4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = "#e8c36a";
      ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = "rgba(190, 175, 150, 0.9)";
      ctx.strokeStyle = "rgba(74, 50, 32, 0.4)";
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(x, y, 7, 4.5, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  }
  // 四角纸树（层叠圆冠+树干）
  const tree = (tx: number, ty: number, s: number) => {
    ctx.fillStyle = "#6f4726";
    ctx.strokeStyle = "#4a3220";
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(tx - 5 * s, ty, 10 * s, 30 * s, 4); ctx.fill(); ctx.stroke();
    const greens = ["#3e6b48", "#4d8257", "#5f9a68"];
    greens.forEach((green, layer) => {
      ctx.fillStyle = green;
      const r = (30 - layer * 7) * s;
      const cy = ty - 6 * s - layer * 13 * s;
      for (const [ox, oy] of [[-r * 0.55, 4], [r * 0.55, 4], [0, -r * 0.45]] as const) {
        ctx.beginPath(); ctx.arc(tx + ox, cy + oy * s, r * 0.72, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    });
  };
  tree(34, 64, 1);
  tree(width - 36, 58, 0.9);
  tree(30, height - 44, 0.85);
  tree(width - 34, height - 52, 1);
  // 两侧栅栏
  ctx.fillStyle = "#9a683c";
  ctx.strokeStyle = "#4a3220";
  ctx.lineWidth = 2;
  for (const fx of [10, width - 22]) {
    for (let fy = height * 0.3; fy < height * 0.72; fy += 34) {
      ctx.beginPath(); ctx.roundRect(fx, fy, 12, 26, 3); ctx.fill(); ctx.stroke();
    }
    ctx.fillRect(fx - 2, height * 0.3 + 8, 16, 5);
    ctx.fillRect(fx - 2, height * 0.68, 16, 5);
  }
  // 深棕纸框
  ctx.strokeStyle = "#4a3220";
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, width - 12, height - 12);
}

function drawDrop(ctx: CanvasRenderingContext2D, x: number, y: number, kind: ArenaPickup["kind"], now: number) {
  const bob = Math.sin(now / 260 + x) * 3;
  ctx.save();
  ctx.translate(x, y + bob);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
  glow.addColorStop(0, "rgba(255, 227, 150, 0.85)");
  glow.addColorStop(1, "rgba(255, 227, 150, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#4a3220";
  ctx.lineWidth = 2.5;
  if (kind === "gold") {
    ctx.fillStyle = "#e8c36a";
    ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#8a5a1e";
    ctx.font = "800 13px 'Microsoft YaHei', sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("金", 0, 1);
  } else if (kind === "chest") {
    ctx.fillStyle = "#9a683c";
    ctx.beginPath(); ctx.roundRect(-14, -8, 28, 20, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#c98d4e";
    ctx.beginPath(); ctx.roundRect(-14, -14, 28, 10, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#e8c36a";
    ctx.beginPath(); ctx.roundRect(-4, -6, 8, 10, 2); ctx.fill(); ctx.stroke();
  } else if (kind === "weapon") {
    ctx.fillStyle = "#fff6e4";
    ctx.beginPath(); ctx.roundRect(-13, -13, 26, 26, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#4a3220";
    ctx.font = "800 14px 'Microsoft YaHei', sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("枪", 0, 1);
  } else {
    ctx.fillStyle = "#b08954";
    ctx.beginPath(); ctx.roundRect(-12, -10, 24, 20, 4); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "rgba(74, 50, 32, 0.6)";
    ctx.beginPath(); ctx.moveTo(-12, -2); ctx.lineTo(12, -2); ctx.moveTo(0, -10); ctx.lineTo(0, 10); ctx.stroke();
  }
  ctx.restore();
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

/** 预渲染色调精灵缓存：同一图片+滤镜只算一次。 */
function tintedSprite(
  cache: Map<string, HTMLCanvasElement>,
  image: HTMLImageElement | null,
  filter: string,
): HTMLImageElement | HTMLCanvasElement | null {
  if (!image || filter === "none") return image;
  const key = `${image.src}|${filter}`;
  const hit = cache.get(key);
  if (hit) return hit;
  if (!image.naturalWidth) return image;
  const off = document.createElement("canvas");
  off.width = image.naturalWidth;
  off.height = image.naturalHeight;
  const octx = off.getContext("2d");
  if (!octx) return image;
  octx.filter = filter;
  octx.drawImage(image, 0, 0);
  cache.set(key, off);
  return off;
}

export function CombatScene({
  fight,
  onFinish,
  onLeave,
}: {
  fight: CombatFight;
  onFinish: (won: boolean, pickups: ArenaPickup[]) => void;
  onLeave: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const arenaRef = useRef<ArenaState | null>(null);
  const inputRef = useRef({ dx: 0, dy: 0 });
  const keysRef = useRef(new Set<string>());
  const stickRef = useRef<{ id: number; ox: number; oy: number } | null>(null);
  const finishedRef = useRef(false);
  const choosingRef = useRef(false);
  const chosenWaveRef = useRef(0);
  const onFinishRef = useRef(onFinish);
  const particlesRef = useRef<Particle[]>([]);
  const floatsRef = useRef<FloatText[]>([]);
  const hpRef = useRef<Record<number, number>>({});
  const playerHpRef = useRef(fight.playerMaxHp);
  const shakeRef = useRef(0);
  const shakeAmpRef = useRef(0);
  const tornRef = useRef(0);
  const hitstopRef = useRef(0);
  const slowmoRef = useRef(0);
  const muzzleRef = useRef<{ x: number; y: number; angle: number; life: number } | null>(null);
  const bannerRef = useRef<{ text: string; sub: string; until: number; kind: string } | null>(null);
  const comboShownRef = useRef(0);
  const groundCacheRef = useRef<{ key: string; canvas: HTMLCanvasElement } | null>(null);
  const tintCacheRef = useRef(new Map<string, HTMLCanvasElement>());
  const prevWavePauseRef = useRef(0);
  const imagesRef = useRef<{
    hero: HTMLImageElement | null;
    mob: HTMLImageElement | null;
    boss: HTMLImageElement | null;
    grain: HTMLImageElement | null;
    weapon: HTMLImageElement | null;
  }>({
    hero: null,
    mob: null,
    boss: null,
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
    combo: 0,
    orbGold: 0,
    orbXp: 0,
    banner: null as null | { text: string; sub: string; kind: string },
  });
  const [stick, setStick] = useState({ active: false, x: 0, y: 0, dx: 0, dy: 0 });
  const [choosing, setChoosing] = useState<{ wave: number; options: WaveUpgrade[] } | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      loadImage(HERO_FULL),
      loadImage(mobAsset(fight.worldId, false)),
      loadImage(mobAsset(fight.worldId, true)),
      loadImage(PAPER_GRAIN),
      loadImage(WEAPON_ICON[fight.weaponId]),
    ]).then(([hero, mob, boss, grain, weapon]) => {
      if (!cancelled) imagesRef.current = { hero, mob, boss, grain, weapon };
    });
    return () => {
      cancelled = true;
    };
  }, [fight.weaponId, fight.worldId]);

  useEffect(() => {
    finishedRef.current = false;
    choosingRef.current = false;
    chosenWaveRef.current = 0;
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

    const pushP = (particle: Particle) => {
      if (particlesRef.current.length >= PARTICLE_CAP) particlesRef.current.shift();
      particlesRef.current.push(particle);
    };
    const burst = (x: number, y: number, count: number, power: number, colors = PAPER_COLORS) => {
      for (let i = 0; i < count; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const sp = power * (0.35 + Math.random() * 0.9);
        pushP({
          x, y,
          vx: Math.cos(angle) * sp,
          vy: Math.sin(angle) * sp - power * 0.35,
          life: 0.5 + Math.random() * 0.45,
          maxLife: 0.9,
          color: colors[i % colors.length],
          size: 4 + Math.random() * 7,
          rot: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 14,
          grav: 320,
          shape: "shard",
        });
      }
    };
    const sparks = (x: number, y: number, count: number, color = "#ffe396") => {
      for (let i = 0; i < count; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const sp = 90 + Math.random() * 160;
        pushP({ x, y, vx: Math.cos(angle) * sp, vy: Math.sin(angle) * sp, life: 0.16 + Math.random() * 0.12, maxLife: 0.28, color, size: 2.5, rot: angle, vr: 0, grav: 0, shape: "spark" });
      }
    };
    const confettiRain = (width: number) => {
      for (let i = 0; i < 70; i += 1) {
        pushP({
          x: Math.random() * width, y: -12 - Math.random() * 60,
          vx: (Math.random() - 0.5) * 60, vy: 90 + Math.random() * 130,
          life: 1.4 + Math.random() * 0.8, maxLife: 2.2,
          color: PAPER_COLORS[i % PAPER_COLORS.length],
          size: 5 + Math.random() * 7, rot: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 12, grav: 60, shape: "shard",
        });
      }
    };

    const loop = (now: number) => {
      const rawDt = Math.min(0.05, (now - last) / 1000);
      last = now;
      let dt = rawDt;
      if (hitstopRef.current > 0) { hitstopRef.current -= rawDt; dt = rawDt * 0.08; }
      else if (slowmoRef.current > 0) { slowmoRef.current -= rawDt; dt = rawDt * 0.3; }
      const keys = keysRef.current;
      let dx = inputRef.current.dx;
      let dy = inputRef.current.dy;
      if (keys.has("a") || keys.has("arrowleft")) dx -= 1;
      if (keys.has("d") || keys.has("arrowright")) dx += 1;
      if (keys.has("w") || keys.has("arrowup")) dy -= 1;
      if (keys.has("s") || keys.has("arrowdown")) dy += 1;

      if (arenaRef.current) {
        const before = arenaRef.current;
        if (
          before.status === "fighting" &&
          before.wavePause > 0 &&
          before.wave < before.waveCount &&
          chosenWaveRef.current !== before.wave &&
          !choosingRef.current
        ) {
          choosingRef.current = true;
          setChoosing({ wave: before.wave, options: upgradesForWave(before.wave) });
        }
        const stepped = !choosingRef.current;
        if (stepped) {
          arenaRef.current = stepArena(arenaRef.current, dt, { dx, dy });
        }
        const arena = arenaRef.current;
        // 事件只在 step 推进帧消费一次，消费后清空：三选一暂停/结算停留帧不再重复粒子音效。
        const frameEvents = stepped ? arena.events : [];
        if (stepped) arena.events = [];
        for (const ev of frameEvents) {
          if (ev.type === "shoot") {
            muzzleRef.current = { x: ev.x + Math.cos(ev.angle) * 30, y: ev.y + Math.sin(ev.angle) * 30, angle: ev.angle, life: 0.06 };
            pushP({ x: ev.x + 14, y: ev.y + 8, vx: -Math.sin(ev.angle) * 40 + (Math.random() - 0.5) * 30, vy: -70 - Math.random() * 40, life: 0.5, maxLife: 0.5, color: "#e8c36a", size: 3.5, rot: 0, vr: 16, grav: 420, shape: "shell" });
            sfx("shoot");
          } else if (ev.type === "hit") {
            floatsRef.current.push({ x: ev.x + (Math.random() - 0.5) * 16, y: ev.y - 30, text: ev.crit ? `${ev.damage}!` : `${ev.damage}`, life: ev.crit ? 0.85 : 0.55, crit: ev.crit, vx: (Math.random() - 0.5) * 30 });
            if (floatsRef.current.length > 36) floatsRef.current.shift();
            sparks(ev.x, ev.y, ev.crit ? 9 : 4, ev.crit ? "#ff9d5c" : "#ffe396");
            if (ev.crit) { hitstopRef.current = Math.max(hitstopRef.current, 0.035); sfx("crit"); }
            else sfx("hit");
          } else if (ev.type === "kill") {
            burst(ev.x, ev.y, ev.boss ? 90 : 16, ev.boss ? 340 : 210);
            pushP({ x: ev.x, y: ev.y, vx: 0, vy: 0, life: 0.32, maxLife: 0.32, color: ev.boss ? "#e8873a" : "#fff6e4", size: ev.boss ? 90 : 34, rot: 0, vr: 0, grav: 0, shape: "ring" });
            if (ev.boss) {
              slowmoRef.current = 0.55;
              shakeRef.current = 0.5; shakeAmpRef.current = 16;
              bannerRef.current = { text: "🏆 头目倒下！", sub: `${fight.bossName} 被纸片淹没了`, until: now + 1800, kind: "boss" };
            } else if ([10, 25, 50, 75, 100].includes(ev.combo) && comboShownRef.current !== ev.combo) {
              comboShownRef.current = ev.combo;
              bannerRef.current = { text: `🔥 ${ev.combo} 连杀！`, sub: ev.combo >= 50 ? "纸片风暴！" : "手感火热", until: now + 1300, kind: "combo" };
              sfx("combo");
              shakeRef.current = Math.max(shakeRef.current, 0.14); shakeAmpRef.current = Math.max(shakeAmpRef.current, 5);
            }
            hitstopRef.current = Math.max(hitstopRef.current, ev.boss ? 0.09 : 0.022);
            sfx("kill");
          } else if (ev.type === "playerHurt") {
            tornRef.current = 0.4;
            shakeRef.current = 0.28; shakeAmpRef.current = 11;
            burst(ev.x, ev.y, 10, 170, ["#c0392b", "#f4a7b9", "#f6e8cf"]);
            floatsRef.current.push({ x: ev.x, y: ev.y - 52, text: `-${ev.damage}`, life: 0.8, crit: true, vx: 0 });
            sfx("hurt");
          } else if (ev.type === "bossSpawn") {
            bannerRef.current = { text: `⚠️ ${fight.bossName} 出场！`, sub: "守住小镇最后一波", until: now + 1900, kind: "boss" };
            shakeRef.current = 0.45; shakeAmpRef.current = 13;
            burst(ev.x, ev.y, 36, 260, ["#c0392b", "#e8873a", "#4a3220"]);
            sfx("boss");
          } else if (ev.type === "pickup") {
            sparks(ev.x, ev.y - 20, 12, "#e8c36a");
            sfx("pickup");
          } else if (ev.type === "orb") {
            sparks(ev.x, ev.y - 16, 2, ev.kind === "gold" ? "#e8c36a" : "#7fd4c1");
          }
        }
        if (prevWavePauseRef.current <= 0 && arena.wavePause > 0 && arena.status === "fighting") {
          confettiRain(arena.width);
          bannerRef.current = { text: `🎴 第 ${arena.wave} 波守住了！`, sub: "选一张强化牌", until: now + 1400, kind: "wave" };
        }
        prevWavePauseRef.current = arena.wavePause;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const amp = shakeRef.current > 0 ? shakeAmpRef.current : 0;
          const shakeX = (Math.random() - 0.5) * amp;
          const shakeY = (Math.random() - 0.5) * amp;
          shakeRef.current = Math.max(0, shakeRef.current - rawDt);
          if (shakeRef.current <= 0) shakeAmpRef.current = 0;
          tornRef.current = Math.max(0, tornRef.current - rawDt);

          ctx.setTransform(1, 0, 0, 1, 0, 0);
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          ctx.setTransform(dpr, 0, 0, dpr, shakeX * dpr, shakeY * dpr);
          ctx.imageSmoothingEnabled = true;

          // 草地+纸纹离屏缓存：尺寸/世界不变时每帧只贴一张图。
          const cacheKey = `${Math.round(arena.width)}x${Math.round(arena.height)}:${fight.worldId}:${imagesRef.current.grain ? 1 : 0}`;
          if (groundCacheRef.current?.key !== cacheKey) {
            const off = document.createElement("canvas");
            off.width = Math.max(2, Math.round(arena.width * dpr));
            off.height = Math.max(2, Math.round(arena.height * dpr));
            const octx = off.getContext("2d");
            if (octx) {
              octx.setTransform(dpr, 0, 0, dpr, 0, 0);
              drawGrassField(octx, arena.width, arena.height, fight.worldId);
              const grain = imagesRef.current.grain;
              if (grain && grain.naturalWidth > 0) {
                octx.save();
                octx.globalAlpha = 0.08;
                octx.globalCompositeOperation = "multiply";
                for (let gx = 0; gx < arena.width; gx += grain.naturalWidth) {
                  for (let gy = 0; gy < arena.height; gy += grain.naturalHeight) octx.drawImage(grain, gx, gy);
                }
                octx.restore();
              }
            }
            groundCacheRef.current = { key: cacheKey, canvas: off };
          }
          ctx.drawImage(groundCacheRef.current.canvas, 0, 0, arena.width, arena.height);

          ctx.fillStyle = "rgba(232, 135, 58, 0.16)";
          ctx.beginPath();
          ctx.arc(arena.playerX, arena.playerY, arena.attackRange, 0, Math.PI * 2);
          ctx.fill();

          for (const drop of arena.drops) {
            drawGroundShadow(ctx, drop.x, drop.y + 14, 30);
            drawDrop(ctx, drop.x, drop.y, drop.pickup.kind, now);
          }
          for (const orb of arena.orbs) {
            ctx.save();
            // 经验/金币球不用 shadowBlur（每球一次模糊很贵），用半透明光晕圆替代。
            ctx.fillStyle = orb.kind === "gold" ? "rgba(232,195,106,0.35)" : "rgba(127,212,193,0.35)";
            ctx.beginPath(); ctx.arc(orb.x, orb.y, 10, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = orb.kind === "gold" ? "#e8c36a" : "#7fd4c1";
            ctx.strokeStyle = "#4a3220";
            ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.arc(orb.x, orb.y, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.restore();
          }
          for (const shot of arena.shots) {
            const sp = Math.max(1, Math.hypot(shot.vx, shot.vy));
            ctx.save();
            ctx.strokeStyle = "rgba(255, 227, 150, 0.85)";
            ctx.lineWidth = 4;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(shot.x - (shot.vx / sp) * 20, shot.y - (shot.vy / sp) * 20);
            ctx.lineTo(shot.x, shot.y);
            ctx.stroke();
            ctx.fillStyle = "#fff6e4";
            ctx.strokeStyle = "#c0392b";
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(shot.x, shot.y, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.restore();
          }
          if (muzzleRef.current && muzzleRef.current.life > 0) {
            const m = muzzleRef.current;
            m.life -= rawDt;
            ctx.save();
            ctx.translate(m.x, m.y);
            ctx.rotate(m.angle);
            ctx.fillStyle = "rgba(255, 197, 84, 0.95)";
            ctx.strokeStyle = "#e8873a";
            ctx.lineWidth = 2;
            ctx.beginPath();
            for (let i = 0; i < 8; i += 1) {
              const a = (Math.PI * i) / 4;
              const r = i % 2 === 0 ? 17 : 7;
              const px = Math.cos(a) * r; const py = Math.sin(a) * r;
              if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.restore();
          }

          for (const enemy of arena.enemies) {
            hpRef.current[enemy.id] = enemy.hp;
            const squash = enemy.flash > 0 ? 1 + enemy.flash * 1.6 : 1;
            const bob = Math.sin(now / 130 + enemy.id * 1.7) * 2.5;
            const boxW = (enemy.boss ? 132 : 92) * squash;
            const boxH = (enemy.boss ? 116 : 82) / Math.sqrt(squash);
            enemy.y += 0; // bob applied at draw below via offset
            const drawY = enemy.y + bob;
            drawGroundShadow(ctx, enemy.x, enemy.y + boxH * 0.38, boxW * 0.72);
            ctx.save();
            // 世界色调/受击闪白预渲染缓存，不再每怪每帧 ctx.filter。
            const baseImg = enemy.boss ? imagesRef.current.boss : imagesRef.current.mob;
            const tinted = tintedSprite(tintCacheRef.current, baseImg, enemy.flash > 0 ? "brightness(2)" : worldMobFilter(fight.worldId));
            const drawn = drawSpriteOrShape(
              ctx,
              tinted,
              enemy.x,
              drawY,
              boxW,
              boxH,
              enemy.boss ? "#c0392b" : "#c4a15a",
              enemy.flash > 0,
            );
            ctx.restore();
            // 血条紧贴精灵实际头顶：奶油底槽+深棕描边+红/橙填充
            const barW = Math.max(48, Math.min(84, drawn.dw * 0.66));
            const barH = enemy.boss ? 10 : 8;
            const barX = enemy.x - barW / 2;
            const barY = drawY - drawn.dh / 2 - barH - 4;
            ctx.save();
            ctx.fillStyle = "#fff6e4";
            ctx.strokeStyle = "#4a3220";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(barX, barY, barW, barH, barH / 2);
            ctx.fill();
            ctx.stroke();
            const ratio = Math.max(0, Math.min(1, enemy.hp / enemy.maxHp));
            if (ratio > 0) {
              ctx.fillStyle = enemy.boss ? "#e8873a" : "#c0392b";
              ctx.beginPath();
              ctx.roundRect(barX + 1.5, barY + 1.5, Math.max(4, (barW - 3) * ratio), barH - 3, (barH - 3) / 2);
              ctx.fill();
            }
            ctx.restore();
          }

          playerHpRef.current = arena.playerHp;

          drawGroundShadow(ctx, arena.playerX, arena.playerY + 50, 58);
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
            // 武器缩小并贴到主角右手边，带纸投影
            ctx.translate(arena.playerX + 20, arena.playerY + 16);
            ctx.rotate(0.1);
            ctx.shadowColor = "rgba(46, 32, 18, 0.45)";
            ctx.shadowOffsetX = 2;
            ctx.shadowOffsetY = 3;
            const scale = Math.min(42 / weaponArt.naturalWidth, 28 / weaponArt.naturalHeight);
            const dw = weaponArt.naturalWidth * scale;
            const dh = weaponArt.naturalHeight * scale;
            ctx.drawImage(weaponArt, 0, -dh / 2, dw, dh);
            ctx.restore();
          }

          particlesRef.current = particlesRef.current.filter((particle) => {
            particle.life -= rawDt;
            particle.x += particle.vx * rawDt;
            particle.y += particle.vy * rawDt;
            particle.vy += particle.grav * rawDt;
            particle.rot += particle.vr * rawDt;
            if (particle.life <= 0) return false;
            const alpha = Math.max(0, Math.min(1, particle.life / (particle.maxLife * 0.6)));
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.translate(particle.x, particle.y);
            ctx.rotate(particle.rot);
            ctx.fillStyle = particle.color;
            ctx.strokeStyle = particle.color;
            if (particle.shape === "ring") {
              const grow = 1 - particle.life / particle.maxLife;
              ctx.lineWidth = 4 * (1 - grow) + 1;
              ctx.beginPath(); ctx.arc(0, 0, particle.size * grow, 0, Math.PI * 2); ctx.stroke();
            } else if (particle.shape === "spark") {
              ctx.lineWidth = 2.5; ctx.lineCap = "round";
              ctx.beginPath(); ctx.moveTo(-particle.size * 2.4, 0); ctx.lineTo(particle.size * 2.4, 0); ctx.stroke();
            } else {
              ctx.fillRect(-particle.size / 2, -particle.size / 3, particle.size, particle.size * 0.66);
            }
            ctx.restore();
            return true;
          });
          if (tornRef.current > 0) {
            const grad = ctx.createRadialGradient(arena.width / 2, arena.height / 2, Math.min(arena.width, arena.height) * 0.32, arena.width / 2, arena.height / 2, Math.max(arena.width, arena.height) * 0.72);
            grad.addColorStop(0, "rgba(192,57,43,0)");
            grad.addColorStop(1, `rgba(192,57,43,${0.5 * Math.min(1, tornRef.current / 0.4)})`);
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, arena.width, arena.height);
          }

          floatsRef.current = floatsRef.current.filter((item) => {
            item.life -= rawDt;
            item.y -= (item.crit ? 52 : 38) * rawDt;
            item.x += item.vx * rawDt;
            if (item.life <= 0) return false;
            const pop = item.crit ? 1 + Math.max(0, item.life - 0.6) * 1.6 : 1;
            ctx.save();
            ctx.globalAlpha = Math.min(1, item.life * 2.4);
            ctx.font = `900 ${Math.round((item.crit ? 30 : 19) * pop)}px 'Microsoft YaHei', sans-serif`;
            ctx.textAlign = "center";
            ctx.lineJoin = "round";
            ctx.lineWidth = item.crit ? 7 : 5;
            ctx.strokeStyle = "#4a3220";
            ctx.fillStyle = item.crit ? "#ff5c39" : "#fff6e4";
            ctx.strokeText(item.text, item.x, item.y);
            ctx.fillText(item.text, item.x, item.y);
            ctx.restore();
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
            combo: arena.combo,
            orbGold: arena.orbGold,
            orbXp: arena.orbXp,
            banner: bannerRef.current && bannerRef.current.until > now
              ? { text: bannerRef.current.text, sub: bannerRef.current.sub, kind: bannerRef.current.kind }
              : null,
          });
        }

        if (arena.status !== "fighting" && !finishedRef.current) {
          finishedRef.current = true;
          const pickups = arena.orbGold > 0
            ? [...arena.collected, { kind: "gold" as const, weaponId: null, gold: arena.orbGold, material: null, materialCount: 0 }]
            : arena.collected;
          window.setTimeout(
            () => onFinishRef.current(arena.status === "won", pickups),
            arena.status === "won" ? 1150 : 700,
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

  function chooseUpgrade(upgrade: WaveUpgrade) {
    const arena = arenaRef.current;
    if (arena && choosingRef.current) {
      upgrade.apply(arena);
      chosenWaveRef.current = arena.wave;
      playerHpRef.current = arena.playerHp;
      setHud((prev) => ({ ...prev, hp: arena.playerHp, maxHp: arena.playerMaxHp }));
    }
    choosingRef.current = false;
    setChoosing(null);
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
        <button type="button" className="paper-back-btn" onClick={onLeave} data-testid="combat-leave">
          ← 回村里
        </button>
        <div className="combat-hud-main">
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
            🪙 {hud.orbGold} · ✨ {hud.orbXp}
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
          ensureAudio();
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
        {hud.combo >= 5 ? (
          <div className="combat-combo" data-testid="combat-combo" key={hud.combo}>
            🔥 {hud.combo} 连杀
          </div>
        ) : null}
        {hud.banner ? (
          <div className={`combat-banner is-${hud.banner.kind}`} data-testid="combat-banner">
            <strong>{hud.banner.text}</strong>
            <span>{hud.banner.sub}</span>
          </div>
        ) : null}
        {choosing ? (
          <div className="combat-upgrade" data-testid="wave-upgrade" onPointerDown={(e) => e.stopPropagation()}>
            <p className="combat-upgrade-title">🎴 第 {choosing.wave} 波守住了 · 选一张强化牌</p>
            <p className="combat-upgrade-sub">强化只在本场有效，选完迎接下一波</p>
            <div className="combat-upgrade-cards">
              {choosing.options.map((upgrade) => (
                <button
                  key={upgrade.id}
                  type="button"
                  className="combat-upgrade-card"
                  data-testid={`upgrade-${upgrade.id}`}
                  onClick={() => chooseUpgrade(upgrade)}
                >
                  <span className="combat-upgrade-icon" aria-hidden>{upgrade.icon}</span>
                  <span className="combat-upgrade-name">{upgrade.name}</span>
                  <span className="combat-upgrade-detail">{upgrade.detail}</span>
                </button>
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
