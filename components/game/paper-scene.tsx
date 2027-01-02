"use client";

/**
 * 程序化纸艺主界面场景：SVG 分层绘制，替代背景图+贴纸人物。
 * 角色数据驱动（CHARACTERS 配置颜色/配饰/位置/大小），改配置即可改画面。
 * 统一描边 #4A3220、纸纹滤镜、落地椭圆影，与场景同色温。
 */

export type PaperAnimalKind = "fox" | "owl" | "bunny" | "raccoon" | "frog" | "cat";

export type PaperCharacter = {
  id: string;
  kind: PaperAnimalKind;
  name: string;
  x: number;
  y: number;
  scale: number;
  fur: string;
  belly: string;
  clothes: string;
  accessory: "scarf" | "bow" | "bowtie" | "hat" | "bell" | "apron";
  accessoryColor: string;
  flip?: boolean;
  delay: number;
};

export const PAPER_CHARACTERS: PaperCharacter[] = [
  { id: "ali", kind: "fox", name: "阿狸", x: 255, y: 668, scale: 1.05, fur: "#e8873a", belly: "#fdf3dc", clothes: "#2a7f8e", accessory: "apron", accessoryColor: "#2a7f8e", delay: 0 },
  { id: "ahuan", kind: "raccoon", name: "阿浣", x: 545, y: 700, scale: 0.95, fur: "#9a8f85", belly: "#f6e8cf", clothes: "#c96f2e", accessory: "scarf", accessoryColor: "#e8873a", delay: 0.4 },
  { id: "tuantuan", kind: "bunny", name: "团团", x: 665, y: 782, scale: 0.9, fur: "#fdf6ec", belly: "#ffffff", clothes: "#e8b13a", accessory: "bow", accessoryColor: "#f4a7b9", delay: 0.8 },
  { id: "guazai", kind: "frog", name: "呱仔", x: 985, y: 742, scale: 0.82, fur: "#7fb069", belly: "#eef6d8", clothes: "#4d8257", accessory: "hat", accessoryColor: "#c0392b", flip: true, delay: 1.2 },
  { id: "yetong", kind: "cat", name: "夜瞳", x: 1045, y: 648, scale: 0.95, fur: "#3c3644", belly: "#6b6276", clothes: "#574b66", accessory: "bell", accessoryColor: "#e8873a", flip: true, delay: 1.6 },
  { id: "laoxiao", kind: "owl", name: "老枭", x: 1265, y: 722, scale: 0.92, fur: "#a9743f", belly: "#f0dcba", clothes: "#6f4726", accessory: "bowtie", accessoryColor: "#2a7f8e", delay: 2 },
];

const OUTLINE = "#4a3220";

function Ears({ kind, fur, belly }: { kind: PaperAnimalKind; fur: string; belly: string }) {
  if (kind === "bunny") return (<>
    <ellipse cx={-22} cy={-118} rx={13} ry={42} fill={fur} stroke={OUTLINE} strokeWidth={4} transform="rotate(-9 -22 -118)" />
    <ellipse cx={22} cy={-118} rx={13} ry={42} fill={fur} stroke={OUTLINE} strokeWidth={4} transform="rotate(9 22 -118)" />
    <ellipse cx={-22} cy={-118} rx={6} ry={28} fill="#f4a7b9" transform="rotate(-9 -22 -118)" />
    <ellipse cx={22} cy={-118} rx={6} ry={28} fill="#f4a7b9" transform="rotate(9 22 -118)" />
  </>);
  if (kind === "frog") return (<>
    <circle cx={-26} cy={-92} r={15} fill={fur} stroke={OUTLINE} strokeWidth={4} />
    <circle cx={26} cy={-92} r={15} fill={fur} stroke={OUTLINE} strokeWidth={4} />
    <circle cx={-26} cy={-94} r={6} fill="#fff" /><circle cx={26} cy={-94} r={6} fill="#fff" />
    <circle cx={-26} cy={-94} r={3.4} fill={OUTLINE} /><circle cx={26} cy={-94} r={3.4} fill={OUTLINE} />
  </>);
  if (kind === "owl") return (<>
    <path d="M-42 -78 L-30 -104 L-12 -84 Z" fill={fur} stroke={OUTLINE} strokeWidth={4} strokeLinejoin="round" />
    <path d="M42 -78 L30 -104 L12 -84 Z" fill={fur} stroke={OUTLINE} strokeWidth={4} strokeLinejoin="round" />
  </>);
  const tall = kind === "fox";
  return (<>
    <path d={`M-40 -72 L${tall ? -34 : -30} ${tall ? -122 : -106} L-8 -84 Z`} fill={fur} stroke={OUTLINE} strokeWidth={4} strokeLinejoin="round" />
    <path d={`M40 -72 L${tall ? 34 : 30} ${tall ? -122 : -106} L8 -84 Z`} fill={fur} stroke={OUTLINE} strokeWidth={4} strokeLinejoin="round" />
    <path d="M-32 -82 L-29 -104 L-16 -86 Z" fill={belly} />
    <path d="M32 -82 L29 -104 L16 -86 Z" fill={belly} />
  </>);
}

function Tail({ kind, fur, belly }: { kind: PaperAnimalKind; fur: string; belly: string }) {
  if (kind === "fox") return <path d="M38 -18 Q96 -30 88 22 Q82 58 44 44 Q30 14 38 -18Z" fill={fur} stroke={OUTLINE} strokeWidth={4} strokeLinejoin="round" />;
  if (kind === "raccoon") return (<g>
    <path d="M38 -14 Q92 -22 86 26 Q80 60 42 42 Q30 12 38 -14Z" fill={fur} stroke={OUTLINE} strokeWidth={4} strokeLinejoin="round" />
    <path d="M62 -16 Q72 8 64 36" fill="none" stroke={OUTLINE} strokeWidth={9} opacity={0.55} />
    <path d="M80 -8 Q86 16 76 40" fill="none" stroke={OUTLINE} strokeWidth={9} opacity={0.55} />
  </g>);
  if (kind === "cat") return <path d="M36 30 Q86 34 82 -26" fill="none" stroke={fur} strokeWidth={15} strokeLinecap="round" />;
  if (kind === "bunny") return <circle cx={42} cy={30} r={15} fill={belly} stroke={OUTLINE} strokeWidth={4} />;
  return null;
}

export function PaperAnimal({ c }: { c: PaperCharacter }) {
  const { kind, fur, belly, clothes } = c;
  return (
    <g transform={`translate(${c.x} ${c.y}) scale(${c.flip ? -c.scale : c.scale} ${c.scale})`}>
      <ellipse cx={0} cy={58} rx={52} ry={11} fill="rgba(46,32,18,0.32)" />
      <g className="paper-breathe" style={{ animationDelay: `${c.delay}s` }}>
        <Tail kind={kind} fur={fur} belly={belly} />
        {/* 脚 */}
        <ellipse cx={-20} cy={52} rx={17} ry={9} fill={clothes} stroke={OUTLINE} strokeWidth={4} />
        <ellipse cx={20} cy={52} rx={17} ry={9} fill={clothes} stroke={OUTLINE} strokeWidth={4} />
        {/* 身体/服装 */}
        <path d="M-40 50 Q-46 -22 -24 -38 L24 -38 Q46 -22 40 50 Q0 62 -40 50Z" fill={clothes} stroke={OUTLINE} strokeWidth={4} strokeLinejoin="round" />
        <ellipse cx={0} cy={14} rx={22} ry={30} fill={belly} opacity={0.9} />
        {/* 手臂 */}
        <path d="M-38 -26 Q-58 4 -46 30" fill="none" stroke={fur} strokeWidth={15} strokeLinecap="round" />
        <path d="M38 -26 Q58 4 46 30" fill="none" stroke={fur} strokeWidth={15} strokeLinecap="round" />
        <Ears kind={kind} fur={fur} belly={belly} />
        {/* 头 */}
        <ellipse cx={0} cy={-62} rx={46} ry={40} fill={fur} stroke={OUTLINE} strokeWidth={4} />
        {kind === "raccoon" ? <path d="M-44 -70 Q0 -88 44 -70 Q40 -48 0 -52 Q-40 -48 -44 -70Z" fill={OUTLINE} opacity={0.72} /> : null}
        {kind === "owl" ? (<>
          <circle cx={-17} cy={-66} r={15} fill="#fff6e4" stroke={OUTLINE} strokeWidth={3.5} />
          <circle cx={17} cy={-66} r={15} fill="#fff6e4" stroke={OUTLINE} strokeWidth={3.5} />
        </>) : null}
        <ellipse cx={0} cy={-44} rx={kind === "fox" ? 24 : 19} ry={15} fill={belly} />
        {kind !== "frog" ? (<>
          <circle cx={-16} cy={-68} r={4.6} fill={OUTLINE} />
          <circle cx={16} cy={-68} r={4.6} fill={OUTLINE} />
          <circle cx={-14.5} cy={-70} r={1.6} fill="#fff" />
          <circle cx={17.5} cy={-70} r={1.6} fill="#fff" />
        </>) : null}
        {kind === "owl"
          ? <path d="M-7 -52 L7 -52 L0 -40Z" fill="#e8873a" stroke={OUTLINE} strokeWidth={3} strokeLinejoin="round" />
          : kind === "frog"
            ? <path d="M-20 -46 Q0 -34 20 -46" fill="none" stroke={OUTLINE} strokeWidth={4} strokeLinecap="round" />
            : (<>
              <ellipse cx={0} cy={-50} rx={6} ry={4.4} fill={OUTLINE} />
              <path d="M0 -46 Q0 -40 -7 -39 M0 -46 Q0 -40 7 -39" fill="none" stroke={OUTLINE} strokeWidth={3} strokeLinecap="round" />
            </>)}
        <ellipse cx={-30} cy={-50} rx={8} ry={5.5} fill="#f4a7b9" opacity={0.75} />
        <ellipse cx={30} cy={-50} rx={8} ry={5.5} fill="#f4a7b9" opacity={0.75} />
        {/* 配饰 */}
        {c.accessory === "scarf" ? <path d="M-30 -30 Q0 -18 30 -30 L34 -14 Q0 -2 -34 -14Z" fill={c.accessoryColor} stroke={OUTLINE} strokeWidth={3.5} strokeLinejoin="round" /> : null}
        {c.accessory === "bow" ? (<g transform="translate(30 -96)">
          <path d="M0 0 L-20 -11 L-20 11Z M0 0 L20 -11 L20 11Z" fill={c.accessoryColor} stroke={OUTLINE} strokeWidth={3.5} strokeLinejoin="round" />
          <circle r={6} fill={c.accessoryColor} stroke={OUTLINE} strokeWidth={3.5} />
        </g>) : null}
        {c.accessory === "bowtie" ? (<g transform="translate(0 -28)">
          <path d="M0 0 L-22 -10 L-22 10Z M0 0 L22 -10 L22 10Z" fill={c.accessoryColor} stroke={OUTLINE} strokeWidth={3.5} strokeLinejoin="round" />
          <circle r={6} fill={c.accessoryColor} stroke={OUTLINE} strokeWidth={3.5} />
        </g>) : null}
        {c.accessory === "hat" ? (<g>
          <path d="M-34 -96 Q0 -126 34 -96Z" fill={c.accessoryColor} stroke={OUTLINE} strokeWidth={4} strokeLinejoin="round" />
          <rect x={-40} y={-100} width={80} height={11} rx={5} fill="#f6e8cf" stroke={OUTLINE} strokeWidth={3.5} />
        </g>) : null}
        {c.accessory === "bell" ? (<g>
          <path d="M-26 -32 Q0 -20 26 -32 L28 -20 Q0 -8 -28 -20Z" fill={c.accessoryColor} stroke={OUTLINE} strokeWidth={3.5} strokeLinejoin="round" />
          <circle cx={0} cy={-12} r={9} fill="#e8c36a" stroke={OUTLINE} strokeWidth={3.5} />
          <circle cx={0} cy={-9} r={2.6} fill={OUTLINE} />
        </g>) : null}
        {c.accessory === "apron" ? (<g>
          <path d="M-24 -34 L24 -34 L30 44 Q0 54 -30 44Z" fill="#fdf3dc" stroke={OUTLINE} strokeWidth={3.5} strokeLinejoin="round" opacity={0.95} />
          <rect x={-13} y={14} width={26} height={20} rx={4} fill="none" stroke={OUTLINE} strokeWidth={3} />
        </g>) : null}
      </g>
    </g>
  );
}

function GunSilhouette({ x, y, scale, color, flip = false }: { x: number; y: number; scale: number; color: string; flip?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -scale : scale} ${scale})`} fill={color} stroke={OUTLINE} strokeWidth={3} strokeLinejoin="round">
      <path d="M-46 -6 L34 -6 L46 2 L34 8 L6 8 L2 26 L-12 26 L-16 8 L-40 8 Q-50 2 -46 -6Z" />
      <rect x={30} y={-10} width={20} height={7} rx={3} />
      <circle cx={-2} cy={1} r={6} fill="#e8c36a" />
    </g>
  );
}

export function PaperScene({
  seated, fightReady, enemyName, minBuyIn, isDemon,
  onShop, onTable, onMap, onFight,
}: {
  seated: boolean;
  fightReady: boolean;
  enemyName: string;
  minBuyIn: number;
  isDemon: boolean;
  onShop: () => void;
  onTable: () => void;
  onMap: () => void;
  onFight: () => void;
}) {
  const byId = (id: string) => PAPER_CHARACTERS.find((c) => c.id === id)!;
  const click = (fn: () => void) => ({
    role: "button" as const, tabIndex: 0, style: { cursor: "pointer" },
    onClick: fn,
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); } },
  });
  return (
    <svg className="paper-scene" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid meet" data-testid="paper-scene" role="img" aria-label="纸牌小镇程序化纸艺场景">
      <defs>
        <linearGradient id="ps-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f7c873" /><stop offset="0.55" stopColor="#f2a65e" /><stop offset="1" stopColor="#e8873a" />
        </linearGradient>
        <linearGradient id="ps-lake" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7fd4c1" /><stop offset="1" stopColor="#2a7f8e" />
        </linearGradient>
        <filter id="ps-grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" result="n" /><feColorMatrix in="n" type="matrix" values="0 0 0 0 0.29 0 0 0 0 0.2 0 0 0 0 0.13 0 0 0 0.05 0" /><feComposite operator="over" in2="SourceGraphic" /></filter>
        <pattern id="ps-awning" width="56" height="40" patternUnits="userSpaceOnUse">
          <rect width="28" height="40" fill="#2a7f8e" /><rect x="28" width="28" height="40" fill="#fdf3dc" />
        </pattern>
      </defs>
      <g filter="url(#ps-grain)">
        <rect width="1600" height="900" fill="url(#ps-sky)" />
        <circle cx="1180" cy="215" r="72" fill="#fff3c4" stroke={OUTLINE} strokeWidth="4" />
        <circle cx="1180" cy="215" r="96" fill="none" stroke="#ffe396" strokeWidth="10" opacity="0.55" />
        {[[240, 120, 1], [620, 84, 0.75], [1420, 110, 0.9], [920, 150, 0.6]].map(([x, y, s], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${s})`} fill="#fdf3dc" opacity="0.92">
            <ellipse rx="86" ry="30" /><ellipse cx="-48" cy="10" rx="54" ry="24" /><ellipse cx="52" cy="8" rx="58" ry="25" />
          </g>
        ))}
        {/* 分层山峦 */}
        <path d="M0 430 L180 220 L330 380 L520 180 L720 400 L900 240 L1080 410 L1280 210 L1460 380 L1600 280 L1600 900 L0 900Z" fill="#7a9e8e" stroke={OUTLINE} strokeWidth="4" strokeLinejoin="round" />
        <path d="M0 520 L220 340 L430 500 L650 320 L880 520 L1120 350 L1340 510 L1600 390 L1600 900 L0 900Z" fill="#4d8257" stroke={OUTLINE} strokeWidth="4" strokeLinejoin="round" />
        {/* 瀑布+湖 */}
        <path d="M1010 430 Q1030 540 1005 640 L1075 640 Q1055 540 1078 430Z" fill="#bfe8dd" stroke={OUTLINE} strokeWidth="3.5" />
        <path d="M1028 445 Q1040 540 1026 630 M1058 445 Q1050 540 1060 630" stroke="#2a7f8e" strokeWidth="6" fill="none" opacity="0.6" strokeLinecap="round" />
        <ellipse cx="1085" cy="668" rx="240" ry="52" fill="url(#ps-lake)" stroke={OUTLINE} strokeWidth="4" />
        <path d="M940 660 Q1010 646 1080 660 M1060 686 Q1140 672 1220 686" stroke="#fdf3dc" strokeWidth="5" fill="none" opacity="0.7" strokeLinecap="round" />
        {/* 地面广场 */}
        <path d="M0 620 Q800 540 1600 620 L1600 900 L0 900Z" fill="#e9d9b8" stroke={OUTLINE} strokeWidth="4" />
        <path d="M0 700 Q800 628 1600 700 L1600 900 L0 900Z" fill="#dcc493" opacity="0.75" />
        <ellipse cx="800" cy="768" rx="430" ry="86" fill="#cbb27e" opacity="0.65" />
        {/* 小径 */}
        <path d="M1120 900 Q1200 790 1330 748 Q1450 710 1600 724 L1600 900Z" fill="#f6e8cf" stroke={OUTLINE} strokeWidth="3.5" />
        {/* 纸树花草 */}
        {[[90, 560, 1.15], [470, 540, 0.85], [1460, 540, 1.05], [1330, 600, 0.7]].map(([x, y, s], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
            <rect x="-9" y="0" width="18" height="72" rx="6" fill="#6f4726" stroke={OUTLINE} strokeWidth="3.5" />
            <circle cx="-34" cy="-26" r="40" fill="#3e6b48" stroke={OUTLINE} strokeWidth="3.5" />
            <circle cx="34" cy="-26" r="40" fill="#4d8257" stroke={OUTLINE} strokeWidth="3.5" />
            <circle cy="-62" r="44" fill="#5f9a68" stroke={OUTLINE} strokeWidth="3.5" />
          </g>
        ))}
        {Array.from({ length: 26 }, (_, i) => {
          const x = 40 + ((i * 173) % 1520); const y = 700 + ((i * 67) % 170);
          return <g key={i} transform={`translate(${x} ${y})`}>
            <path d="M0 0 Q-4 -14 -9 -18 M0 0 Q0 -16 2 -22 M0 0 Q5 -13 10 -17" stroke="#4d8257" strokeWidth="3.5" fill="none" strokeLinecap="round" />
            {i % 3 === 0 ? <circle cy="-24" r="6" fill={["#f4a7b9", "#e8873a", "#fff6e4"][i % 3]} stroke={OUTLINE} strokeWidth="2.5" /> : null}
          </g>;
        })}

      </g>
        {/* 商店摊（动态入口层不挂纸纹滤镜） */}
        <g {...click(onShop)} data-testid="shop-button" aria-label="商店摊">
          <ellipse cx="255" cy="742" rx="190" ry="24" fill="rgba(46,32,18,0.28)" />
          <rect x="105" y="452" width="300" height="252" rx="14" fill="#9a683c" stroke={OUTLINE} strokeWidth="5" />
          <rect x="128" y="512" width="254" height="150" rx="10" fill="#6f4726" stroke={OUTLINE} strokeWidth="4" />
          {[0, 1].map((row) => (
            <g key={row}>
              <rect x="140" y={556 + row * 56} width="230" height="12" fill="#c98d4e" stroke={OUTLINE} strokeWidth="3" />
              {[0, 1, 2, 3, 4].map((i) => (
                <g key={i} transform={`translate(${168 + i * 46} ${540 + row * 56})`}>
                  <rect x="-14" y="-24" width="28" height="26" rx="5" fill={["#e8873a", "#2a7f8e", "#e8c36a", "#f4a7b9", "#8fb573"][(i + row) % 5]} stroke={OUTLINE} strokeWidth="3" />
                  <rect x="-9" y="-32" width="18" height="9" rx="3" fill="#fdf3dc" stroke={OUTLINE} strokeWidth="2.5" />
                </g>
              ))}
            </g>
          ))}
          <path d="M82 470 L255 386 L428 470 L404 516 Q255 478 106 516Z" fill="url(#ps-awning)" stroke={OUTLINE} strokeWidth="5" strokeLinejoin="round" />
          {[150, 255, 360].map((x, i) => (
            <g key={i} className="paper-sway" style={{ animationDelay: `${i * 0.5}s`, transformOrigin: `${x}px 500px` }}>
              <line x1={x} y1="498" x2={x} y2="524" stroke={OUTLINE} strokeWidth="3.5" />
              <ellipse cx={x} cy="546" rx="21" ry="25" fill={i === 1 ? "#ffb03a" : "#e8873a"} stroke={OUTLINE} strokeWidth="4" />
              <path d={`M${x - 13} 528 Q${x} 546 ${x - 13} 564 M${x + 13} 528 Q${x} 546 ${x + 13} 564`} stroke={OUTLINE} strokeWidth="2.5" fill="none" opacity="0.55" />
            </g>
          ))}
          <g transform="translate(255 430)"><rect x="-74" y="-24" width="148" height="44" rx="12" fill="#fdf3dc" stroke={OUTLINE} strokeWidth="4" />
            <text textAnchor="middle" dy="8" fontSize="27" fontWeight="900" fill={OUTLINE}>商店摊</text></g>
          <PaperAnimal c={byId("ali")} />
          <rect x="66" y="372" width="350" height="386" fill="transparent" pointerEvents="all" data-testid="shop-hotzone" />
        </g>

        {/* 牌桌 */}
        <g {...click(onTable)} data-testid="hub-table" aria-label="牌桌入座">
          <PaperAnimal c={byId("ahuan")} />
          <PaperAnimal c={byId("yetong")} />
          <ellipse cx="800" cy="806" rx="300" ry="34" fill="rgba(46,32,18,0.3)" />
          {[[590, 716], [1010, 716]].map(([x, y], i) => (
            <g key={i} transform={`translate(${x} ${y})`}>
              <rect x="-42" y="-86" width="84" height="92" rx="16" fill="#9a683c" stroke={OUTLINE} strokeWidth="4.5" />
              <rect x="-30" y="-74" width="60" height="66" rx="12" fill="#2a7f8e" stroke={OUTLINE} strokeWidth="3.5" />
              <rect x="-46" y="2" width="92" height="20" rx="8" fill="#6f4726" stroke={OUTLINE} strokeWidth="4" />
            </g>
          ))}
          <path d="M742 724 L858 724 L884 806 L716 806Z" fill="#6f4726" stroke={OUTLINE} strokeWidth="5" strokeLinejoin="round" />
          <ellipse cx="800" cy="712" rx="252" ry="82" fill="#8d5a2b" stroke={OUTLINE} strokeWidth="6" />
          <ellipse cx="800" cy="700" rx="228" ry="70" fill="#2e7d5b" stroke={OUTLINE} strokeWidth="4" />
          <ellipse cx="800" cy="700" rx="196" ry="56" fill="none" stroke="#fdf3dc" strokeWidth="3" strokeDasharray="9 8" opacity="0.75" />
          {[[742, 688, -8], [800, 680, 3], [856, 690, 10]].map(([x, y, r], i) => (
            <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
              <rect x="-21" y="-30" width="42" height="60" rx="6" fill="#fffdf6" stroke={OUTLINE} strokeWidth="3.5" />
              <text textAnchor="middle" dy="8" fontSize="24" fontWeight="900" fill={i === 1 ? "#c0392b" : OUTLINE}>{["A♠", "K♥", "Q♦"][i]}</text>
            </g>
          ))}
          {[[676, 722, "#e8873a"], [700, 734, "#2a7f8e"], [918, 724, "#e8c36a"], [942, 712, "#c0392b"]].map(([x, y, col], i) => (
            <g key={i}><ellipse cx={x as number} cy={y as number} rx="19" ry="10" fill={col as string} stroke={OUTLINE} strokeWidth="3.5" />
              <ellipse cx={x as number} cy={(y as number) - 8} rx="19" ry="10" fill={col as string} stroke={OUTLINE} strokeWidth="3.5" /></g>
          ))}
          <PaperAnimal c={byId("tuantuan")} />
          <PaperAnimal c={byId("guazai")} />
          <g transform="translate(800 612)">
            <rect x="-92" y="-27" width="184" height="50" rx="14" fill="#e8873a" stroke={OUTLINE} strokeWidth="4.5" />
            <text textAnchor="middle" dy="9" fontSize="28" fontWeight="900" fill="#fff6e4" data-testid="sit-button">
              {seated ? `🪑 ${isDemon ? "特殊牌" : "入座"}` : `金币不足 ${minBuyIn}`}
            </text>
          </g>
          <rect x="440" y="556" width="720" height="344" fill="transparent" pointerEvents="all" data-testid="table-hotzone" />
        </g>

        {/* 告示牌 */}
        <g {...click(onMap)} data-testid="hub-map" aria-label="告示牌地图">
          <ellipse cx="1332" cy="690" rx="118" ry="17" fill="rgba(46,32,18,0.28)" />
          <rect x="1318" y="540" width="28" height="142" rx="8" fill="#6f4726" stroke={OUTLINE} strokeWidth="4" />
          <path d="M1218 452 L1446 452 L1446 592 L1218 592Z" fill="#c98d4e" stroke={OUTLINE} strokeWidth="5" strokeLinejoin="round" />
          <path d="M1198 452 L1332 398 L1466 452Z" fill="#2a7f8e" stroke={OUTLINE} strokeWidth="5" strokeLinejoin="round" />
          <rect x="1242" y="474" width="180" height="96" rx="8" fill="#fdf3dc" stroke={OUTLINE} strokeWidth="3.5" />
          <path d="M1262 548 Q1310 496 1360 528 Q1390 546 1406 500" fill="none" stroke="#c0392b" strokeWidth="4" strokeDasharray="8 7" strokeLinecap="round" />
          <circle cx="1262" cy="548" r="8" fill="#2e7d5b" stroke={OUTLINE} strokeWidth="3" />
          <path d="M1396 486 L1418 508 M1418 486 L1396 508" stroke="#c0392b" strokeWidth="5" strokeLinecap="round" />
          <text x="1332" y="468" textAnchor="middle" fontSize="25" fontWeight="900" fill={OUTLINE}>告示牌</text>
          <rect x="1190" y="386" width="290" height="204" fill="transparent" pointerEvents="all" data-testid="map-hotzone" />
        </g>

        {/* 武器架 */}
        <g {...click(onShop)} data-testid="weapon-rack" aria-label="武器架">
          <ellipse cx="1452" cy="852" rx="128" ry="18" fill="rgba(46,32,18,0.3)" />
          <rect x="1352" y="690" width="20" height="150" rx="7" fill="#6f4726" stroke={OUTLINE} strokeWidth="4" />
          <rect x="1532" y="690" width="20" height="150" rx="7" fill="#6f4726" stroke={OUTLINE} strokeWidth="4" />
          <rect x="1340" y="700" width="224" height="17" rx="7" fill="#9a683c" stroke={OUTLINE} strokeWidth="4" />
          <rect x="1340" y="772" width="224" height="17" rx="7" fill="#9a683c" stroke={OUTLINE} strokeWidth="4" />
          <rect x="1340" y="826" width="224" height="17" rx="7" fill="#9a683c" stroke={OUTLINE} strokeWidth="4" />
          <GunSilhouette x={1452} y={664} scale={1.15} color="#8d5a2b" />
          <GunSilhouette x={1452} y={740} scale={1.3} color="#5b6670" />
          <GunSilhouette x={1452} y={806} scale={1.05} color="#c0392b" flip />
          <g transform="translate(1452 866)"><rect x="-62" y="-20" width="124" height="40" rx="11" fill="#fdf3dc" stroke={OUTLINE} strokeWidth="4" />
            <text textAnchor="middle" dy="8" fontSize="24" fontWeight="900" fill={OUTLINE}>武器架</text></g>
          <rect x="1330" y="600" width="244" height="294" fill="transparent" pointerEvents="all" data-testid="rack-hotzone" />
        </g>

        <g pointerEvents="none" aria-hidden><PaperAnimal c={byId("laoxiao")} /></g>

        {/* 出村小径 */}
        <g {...(fightReady ? click(onFight) : {})} data-testid="hub-path" aria-label="村口小径出村战斗" opacity={fightReady ? 1 : 0.62}>
          <g transform="translate(1188 838)">
            <rect x="-118" y="-28" width="236" height="54" rx="15" fill="#2e7d5b" stroke={OUTLINE} strokeWidth="4.5" />
            <text textAnchor="middle" dy="10" fontSize="27" fontWeight="900" fill="#fff6e4" data-testid="fight-button">
              {fightReady ? `⚔️ 出村 · ${enemyName}` : "先赢特殊牌"}
            </text>
          </g>
          <rect x="1040" y="786" width="286" height="114" fill="transparent" pointerEvents="all" data-testid="path-hotzone" />
        </g>
    </svg>
  );
}
