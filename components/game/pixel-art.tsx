import { cn } from "@/lib/utils";
import type { WorldId } from "@/lib/game/types";
import { worldById } from "@/lib/game/worlds";
import {
  ANVIL_PROP,
  BONE_PROP,
  CASTLE_PROP,
  LAVA_PROP,
  MINE_PROP,
  MUSHROOM_PROP,
  PIXEL_PALETTE,
  TABLE_LOOKS,
  TREE_PROP,
} from "@/components/game/sprites";

export {
  chestPickupRows,
  monsterFighterRows,
  playerFighterRows,
} from "@/components/game/sprites";

function PixelSprite({
  rows,
  scale = 3,
  className,
  title,
}: {
  rows: string[];
  scale?: number;
  className?: string;
  title?: string;
}) {
  const width = rows[0]?.length ?? 0;
  return (
    <div
      className={cn("pixel-sprite", className)}
      style={{
        width: width * scale,
        height: rows.length * scale,
        gridTemplateColumns: `repeat(${width}, ${scale}px)`,
        gridTemplateRows: `repeat(${rows.length}, ${scale}px)`,
      }}
      aria-hidden={!title}
      title={title}
    >
      {rows.flatMap((row, y) =>
        [...row].map((cell, x) => (
          <span
            key={`${x}-${y}`}
            style={{ background: PIXEL_PALETTE[cell] ?? "transparent" }}
          />
        )),
      )}
    </div>
  );
}

const TENT = [
  "................",
  ".......44.......",
  "......4554......",
  ".....456654.....",
  "....45677654....",
  "...4567777654...",
  "..456777777654..",
  ".45677777777654.",
  "4567777777777654",
  "4222222222222224",
  ".2.2........2.2.",
  ".2.2........2.2.",
];

const FIRE_A = [
  "................",
  ".......66.......",
  "......6776......",
  ".....679976.....",
  "....67999976....",
  "...6679ff9766...",
  "..6339ffff9336..",
  ".63339ffff93336.",
  "2222222222222222",
  ".2.2........2.2.",
];

const FIRE_B = [
  "................",
  "......6666......",
  ".....677776.....",
  "....67999976....",
  "...6799ff9976...",
  "..6679ffff9766..",
  ".6339ffffff9336.",
  "63339ffffff93336",
  "2222222222222222",
  ".2.2........2.2.",
];

const STALL = [
  "................",
  ".88888888888888.",
  "8977777777777798",
  "8h5h5h5h5h5h5h58",
  "8333333333333338",
  "83f4f4f4f4f4f438",
  "8333333333333338",
  "83............38",
  "8333333333333338",
  "8.3..........3.8",
  "8.3..........3.8",
];

const WELL = [
  "................",
  "....dddddddd....",
  "...d55555555d...",
  "...d5eeeeee5d...",
  "...d5e4444e5d...",
  "...d5eeeeee5d...",
  "...d55555555d...",
  "....dddddddd....",
  ".....3....3.....",
  ".....3....3.....",
];

const SUN = [
  "....ffff....",
  "..ff7777ff..",
  ".f77666677f.",
  "f7766666677f",
  "f7666666667f",
  "f7666666667f",
  "f7766666677f",
  ".f77666677f.",
  "..ff7777ff..",
  "....ffff....",
];

const HOUSE = [
  "................",
  ".......44.......",
  "......4664......",
  ".....467764.....",
  "....46777764....",
  "...4677777764...",
  "..466666666664..",
  "..4hhhhhhhhhh4..",
  "..4h33h44h33h4..",
  "..4h33h44h33h4..",
  "..4hhhh44hhhh4..",
  "..444444444444..",
];

const MOON = [
  "....HHHH....",
  "..HHwwwwHH..",
  ".HwwwwwwwwH.",
  "HwwwwHHwwwwH",
  "HwwwH..HwwwH",
  "HwwwH..HwwwH",
  "HwwwwHHwwwwH",
  ".HwwwwwwwwH.",
  "..HHwwwwHH..",
  "....HHHH....",
];

const WORLD_PROPS: Record<WorldId, { rows: string[]; title: string }[]> = {
  village: [
    { rows: HOUSE, title: "村屋" },
    { rows: WELL, title: "水井" },
    { rows: STALL, title: "商店棚" },
    { rows: TENT, title: "牌棚" },
  ],
  elf: [
    { rows: TREE_PROP, title: "林树" },
    { rows: MUSHROOM_PROP, title: "蘑菇" },
    { rows: TREE_PROP, title: "古树" },
    { rows: TENT, title: "林间牌棚" },
  ],
  dwarf: [
    { rows: MINE_PROP, title: "矿洞" },
    { rows: ANVIL_PROP, title: "铁砧" },
    { rows: STALL, title: "矿灯摊" },
    { rows: TENT, title: "矿城牌棚" },
  ],
  treant: [
    { rows: TREE_PROP, title: "古森" },
    { rows: TREE_PROP, title: "树王根" },
    { rows: MUSHROOM_PROP, title: "苔菇" },
    { rows: TENT, title: "树下牌棚" },
  ],
  orc: [
    { rows: BONE_PROP, title: "骨堆" },
    { rows: TENT, title: "兽皮帐" },
    { rows: BONE_PROP, title: "战骨" },
    { rows: STALL, title: "荒原摊" },
  ],
  dragon: [
    { rows: LAVA_PROP, title: "熔岩" },
    { rows: ANVIL_PROP, title: "火砧" },
    { rows: LAVA_PROP, title: "火池" },
    { rows: TENT, title: "火山牌棚" },
  ],
  demon: [
    { rows: CASTLE_PROP, title: "魔王城" },
    { rows: BONE_PROP, title: "城骨" },
    { rows: CASTLE_PROP, title: "暗塔" },
    { rows: TENT, title: "魔城牌棚" },
  ],
};

export function CampScene() {
  return <VillageScene />;
}

export function VillageScene({ worldId = "village" }: { worldId?: WorldId }) {
  const world = worldById(worldId);
  const props = WORLD_PROPS[worldId] ?? WORLD_PROPS.village;
  const night = worldId === "elf" || worldId === "demon" || worldId === "treant";
  return (
    <div className="pixel-camp-scene" data-testid="village-scene" data-world={worldId}>
      <div
        className="pixel-camp-sky"
        style={{ background: `linear-gradient(${world.sky}, ${world.ground})` }}
      >
        <PixelSprite rows={night ? MOON : SUN} scale={3} className="pixel-sun" title={night ? "异界月" : "异界日"} />
        <div className="pixel-dune pixel-dune-back" style={{ background: world.rail }} />
        <div className="pixel-dune pixel-dune-front" style={{ background: world.ground }} />
      </div>
      <div
        className="pixel-camp-ground"
        style={{ background: `repeating-linear-gradient(90deg, ${world.ground} 0 8px, ${world.sky} 8px 16px)` }}
      >
        {props.map((prop) => (
          <PixelSprite key={prop.title} rows={prop.rows} scale={3} title={prop.title} />
        ))}
        <div className="pixel-fire">
          <PixelSprite rows={FIRE_A} scale={3} className="pixel-fire-a" title="灶火" />
          <PixelSprite rows={FIRE_B} scale={3} className="pixel-fire-b" />
        </div>
      </div>
    </div>
  );
}

export function TableFeltDecor({ pot = 0 }: { pot?: number }) {
  const stacks = Math.max(2, Math.min(4, Math.ceil(Math.max(pot, 10) / 15)));
  return (
    <div className="pixel-table-decor" aria-hidden>
      {Array.from({ length: stacks }).map((_, index) => (
        <span key={index} className="pixel-chip-stack">
          <span className={`pixel-chip ${index % 2 === 0 ? "pixel-chip-gold" : "pixel-chip-red"}`} />
          <span className={`pixel-chip ${index % 2 === 0 ? "pixel-chip-red" : "pixel-chip-gold"}`} />
          <span className="pixel-chip pixel-chip-gold" />
        </span>
      ))}
    </div>
  );
}

const LAMP = [
  "......44......",
  ".....4ff4.....",
  "....4f66f4....",
  "...46666664...",
  "..4666666664..",
  ".444444444444.",
  "......33......",
  "......33......",
];

const PLAYER_HAND_L = [
  "..........",
  "......jjj.",
  ".....jjjjj",
  "....jjjjjj",
  "...jjjjj..",
  "..jjjj....",
  ".jjj......",
  "jj........",
];

const PLAYER_HAND_R = [
  "..........",
  ".jjj......",
  "jjjjj.....",
  "jjjjjj....",
  "..jjjjj...",
  "....jjjj..",
  "......jjj.",
  "........jj",
];

export function characterRows(name: string, opponentId: string | null): string[] {
  return TABLE_LOOKS[name] ?? TABLE_LOOKS["村口牌手"] ?? playerFallback(opponentId);
}

function playerFallback(opponentId: string | null): string[] {
  void opponentId;
  return TABLE_LOOKS["村口牌手"];
}

export function TableLamp() {
  return <PixelSprite rows={LAMP} scale={3} className="seatview-lamp-sprite" title="油灯" />;
}

export function CharacterPortrait({
  name,
  opponentId,
  scale = 3,
}: {
  name: string;
  opponentId: string | null;
  scale?: number;
}) {
  return <PixelSprite rows={characterRows(name, opponentId)} scale={scale} title={name} />;
}

export function PlayerHands() {
  return (
    <div className="seatview-hands" aria-hidden>
      <PixelSprite rows={PLAYER_HAND_L} scale={3} className="seatview-hand seatview-hand-l" />
      <PixelSprite rows={PLAYER_HAND_R} scale={3} className="seatview-hand seatview-hand-r" />
    </div>
  );
}
