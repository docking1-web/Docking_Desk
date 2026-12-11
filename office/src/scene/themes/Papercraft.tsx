import type { Activity } from "../../feed/types";
import type { SceneProps } from "../present";
import { PaintedOrb, PaintedScene, paintedOrbReady } from "./PaintedScene";
import { botReady, usePaintedPack } from "./paintedPack";

/**
 * Cut-paper workshop. One soft shadow per layer, one shared fibre tile.
 * Original shapes only. Props stay plain.
 */
function Fibres() {
  return <rect width="1000" height="640" fill="url(#paper-fiber)" opacity="0.06" pointerEvents="none" />;
}

function puff(cx: number, cy: number, rx: number, ry: number, n = 6): string {
  const at = (i: number, scale: number) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return [cx + Math.cos(a) * rx * scale, cy + Math.sin(a) * ry * scale];
  };
  const first = at(0, 0.72);
  let d = `M${first[0].toFixed(1)} ${first[1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const c = at(i + 0.5, 1.28);
    const next = at(i + 1, 0.72);
    d += `Q${c[0].toFixed(1)} ${c[1].toFixed(1)} ${next[0].toFixed(1)} ${next[1].toFixed(1)}`;
  }
  return `${d}Z`;
}

function Sheet({ d, fill, tone }: { d: string; fill: string; tone: string }) {
  return (
    <g>
      <path d={d} fill="#6B4A33" opacity="0.3" transform="translate(9 13)" />
      <path d={d} fill={tone} transform="translate(2.4 3.2)" />
      <path d={d} fill="#EBD9C4" transform="translate(-1.6 -1.8)" />
      <path d={d} fill={fill} />
    </g>
  );
}

function Card({
  x,
  y,
  w,
  h,
  fill,
  tone,
  rx = 2,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
  tone: string;
  rx?: number;
}) {
  return (
    <g>
      <rect x={x + 2.2} y={y + 3} width={w} height={h} rx={rx} fill={tone} />
      <rect x={x - 1.2} y={y - 1.4} width={w} height={h} rx={rx} fill="#EBD9C4" />
      <rect x={x} y={y} width={w} height={h} rx={rx} fill={fill} />
    </g>
  );
}

type Pose = "idle" | "work" | "wave" | "done";

function poseFor(activity: Activity, needsYou: boolean): Pose {
  if (needsYou) return "wave";
  if (activity === "sleeping" || activity === "idle") return "idle";
  if (activity === "grading") return "done";
  return "work";
}

function shadeOf(body: string): string {
  if (body === "#E18F69") return "#C97850";
  if (body === "#667A80") return "#52646A";
  return "#8E8C6C";
}

function Face({ pose }: { pose: Pose }) {
  if (pose === "idle") {
    return (
      <g fill="none" stroke="#F4E2C6" strokeWidth="2" strokeLinecap="round">
        <path d="M-14 -74 q7 5 14 0" />
        <path d="M4 -74 q7 5 14 0" />
        <path d="M-6 -64 q6 4 12 0" />
      </g>
    );
  }
  if (pose === "done") {
    return (
      <g fill="none" stroke="#F4E2C6" strokeWidth="2" strokeLinecap="round">
        <path d="M-16 -72 q7 -6 14 0" />
        <path d="M2 -72 q7 -6 14 0" />
        <path d="M-8 -62 q8 8 16 0" />
      </g>
    );
  }
  const open = pose === "work" ? 4.2 : 3.6;
  return (
    <g fill="#F4E2C6">
      <ellipse cx="-8" cy="-74" rx="3.3" ry={open} />
      <ellipse cx="9" cy="-74" rx="3.3" ry={open} />
      <path d="M-6 -63 q6 4 12 0" fill="none" stroke="#F4E2C6" strokeWidth="2" strokeLinecap="round" />
    </g>
  );
}

type Intent = "stand" | "sit" | "carry" | "point" | "wave";

function Limb({ d, color, shade, hand, mitt = 4.6 }: { d: string; color: string; shade: string; hand: [number, number]; mitt?: number }) {
  return (
    <g>
      <path d={d} fill="none" stroke="#E8D6C0" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke={shade} strokeWidth="8.4" strokeLinecap="round" strokeLinejoin="round" transform="translate(1.4 1.8)" />
      <path d={d} fill="none" stroke={color} strokeWidth="6.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={hand[0] + 1.2} cy={hand[1] + 1.6} r={mitt + 1.1} fill={shade} />
      <circle cx={hand[0]} cy={hand[1]} r={mitt} fill={color} stroke="#E8D6C0" strokeWidth="1.8" />
    </g>
  );
}

function PaperBot({
  x,
  y,
  scale,
  body,
  head,
  pose,
  motion,
  carry = false,
  intent = "stand",
}: {
  x: number;
  y: number;
  scale: number;
  body: string;
  head: string;
  pose: Pose;
  motion: "sway" | "type" | "walk" | "none";
  carry?: boolean;
  intent?: Intent;
}) {
  const shade = shadeOf(body);
  const job = carry ? "carry" : intent;
  const glow = pose === "wave" || job === "wave" ? "#FFC56A" : pose === "done" ? "#A8C48E" : "";
  const seated = job === "sit";
  const stepping = job === "carry";
  const rim = 2.4;
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse cx="0" cy="4" rx="28" ry="7" fill="#6B4A33" opacity="0.16" />
      {glow && (
        <g>
          <ellipse cx="0" cy="-46" rx="34" ry="48" fill={glow} opacity="0.28" />
          <ellipse cx="0" cy="2" rx="30" ry="8" fill={glow} opacity="0.45" />
        </g>
      )}
      <g className={motion === "walk" ? "paper-walk" : motion === "sway" ? "paper-sway" : undefined}>
        <g fill="#E8D6C0">
          <rect x={-1.7 - rim} y={-99 - rim} width={3.4 + rim * 2} height={12 + rim} rx="2" />
          <circle cx="0" cy="-100" r={4.2 + rim * 0.6} />
          <circle cx="-26" cy="-70" r={6.4 + rim} />
          <circle cx="26" cy="-70" r={6.4 + rim} />
          <rect x={-25 - rim} y={-90 - rim} width={50 + rim * 2} height={42 + rim * 2} rx={16 + rim} />
          <path d={`M${-16 - rim} -50 C${-22 - rim} -36 ${-24 - rim} -28 ${-18 - rim} ${seated ? -16 : -18} H${18 + rim} C${24 + rim} -28 ${22 + rim} -36 ${16 + rim} -50 Z`} />
          {!seated && (
            <g>
              <rect x={-16 - rim} y={-20 - rim} width={10 + rim * 2} height={16 + rim} rx="5" transform={stepping ? "rotate(-42 -12 -8)" : undefined} />
              <rect x={6 - rim} y={-20 - rim} width={10 + rim * 2} height={16 + rim} rx="5" transform={stepping ? "rotate(28 12 -8)" : undefined} />
              <ellipse cx="-11" cy="-3" rx={8 + rim} ry={4.2 + rim * 0.4} transform={stepping ? "translate(-16 6)" : undefined} />
              <ellipse cx="11" cy="-3" rx={8 + rim} ry={4.2 + rim * 0.4} transform={stepping ? "translate(14 -4)" : undefined} />
            </g>
          )}
        </g>
        {!seated && (
          <g fill={body}>
            <rect x="-16" y="-20" width="10" height="16" rx="5" transform={stepping ? "rotate(-42 -12 -8)" : undefined} />
            <rect x="6" y="-20" width="10" height="16" rx="5" transform={stepping ? "rotate(28 12 -8)" : undefined} />
            <ellipse cx="-11" cy="-3" rx="8" ry="4.2" fill={body} transform={stepping ? "translate(-16 6)" : undefined} />
            <ellipse cx="11" cy="-3" rx="8" ry="4.2" fill={body} transform={stepping ? "translate(14 -4)" : undefined} />
            <path d="M-12 -16 H-6 M8 -16 H14" stroke={shade} strokeWidth="0.8" />
          </g>
        )}
        <path d={`M-16 -50 C-22 -36 -24 -28 -18 ${seated ? -16 : -18} H18 C24 -28 22 -36 16 -50 Z`} fill={body} />
        <path d="M-14 -48 H14" stroke={shade} strokeWidth="0.8" opacity="0.8" />
        <rect x="-9" y="-40" width="18" height="15" rx="4" fill={head} />
        <rect x="-7" y="-38" width="14" height="11" rx="3" fill={shade} />
        <circle cx="0" cy="-32.5" r="2.3" fill={head} />
        <rect x="-25" y="-90" width="50" height="42" rx="16" fill={head} />
        <circle cx="-26" cy="-70" r="6.4" fill={head} />
        <circle cx="26" cy="-70" r="6.4" fill={head} />
        <rect x="-1.7" y="-99" width="3.4" height="12" rx="1.6" fill={body} />
        <circle cx="0" cy="-100" r="4.2" fill={head} />
        <rect x="-17" y="-84" width="34" height="22" rx="8" fill="#4B585F" />
        <Face pose={pose} />
        <g className={motion === "type" ? "paper-type" : undefined}>
          <Arms job={job} pose={pose} color={body} shade={shade} />
        </g>
      </g>
    </g>
  );
}

function Arms({ job, pose, color, shade }: { job: Intent; pose: Pose; color: string; shade: string }) {
  if (job === "carry") {
    return (
      <g>
        <Limb d="M-16 -44 L-8 -34 L-2 -30" color={color} shade={shade} hand={[-2, -30]} />
        <Limb d="M16 -44 L8 -34 L2 -30" color={color} shade={shade} hand={[2, -30]} />
        <g transform="translate(-13 -40)">
          <path d="M0 5 h26 v16 h-26 z" fill="#F7E7D5" />
          <path d="M0 5 l13 8 l13 -8" fill="none" stroke="#C9B8A4" strokeWidth="1.2" />
          <path d="M1 6 h24" stroke="#EBD9C4" strokeWidth="1" />
        </g>
      </g>
    );
  }
  if (job === "point") {
    return (
      <g>
        <Limb d="M-14 -40 L-28 -46 L-34 -58" color={color} shade={shade} hand={[-36, -62]} mitt={7.4} />
        <Limb d="M16 -44 L22 -32 L24 -22" color={color} shade={shade} hand={[24, -20]} />
      </g>
    );
  }
  if (job === "wave" || (job === "stand" && pose === "wave")) {
    return (
      <g>
        <Limb d="M-16 -44 L-22 -32 L-24 -22" color={color} shade={shade} hand={[-24, -20]} />
        <Limb d="M16 -44 L28 -68 L34 -90" color={color} shade={shade} hand={[36, -98]} mitt={7.2} />
      </g>
    );
  }
  if (pose === "done") {
    return (
      <g>
        <Limb d="M-16 -44 L-28 -64 L-34 -82" color={color} shade={shade} hand={[-36, -88]} />
        <Limb d="M16 -44 L28 -64 L34 -82" color={color} shade={shade} hand={[38, -88]} />
        <g transform="translate(40 -96)">
          <rect width="14" height="16" rx="2" fill="#F7E7D5" stroke="#EBD9C4" />
          <path d="M3 8 l3 3 l5 -6" fill="none" stroke="#6B4A33" strokeWidth="1.4" />
        </g>
      </g>
    );
  }
  if (job === "sit" || pose === "work") {
    return (
      <g>
        <Limb d="M-12 -38 L-28 -26 L-16 4" color={color} shade={shade} hand={[-16, 6]} />
        <Limb d="M12 -38 L28 -26 L14 4" color={color} shade={shade} hand={[14, 6]} />
      </g>
    );
  }
  return (
    <g>
      <Limb d="M-16 -44 L-22 -32 L-24 -22" color={color} shade={shade} hand={[-24, -20]} />
      <Limb d="M16 -44 L22 -32 L24 -22" color={color} shade={shade} hand={[24, -20]} />
    </g>
  );
}

export function PapercraftOrb({ needsYou }: { needsYou: boolean }) {
  const pack = usePaintedPack();
  if (pack && paintedOrbReady(pack.ok)) return <PaintedOrb needsYou={needsYou} />;
  return (
    <svg className="orb-face" viewBox="0 0 120 120" role="img" aria-label={needsYou ? "Needs you" : "Bot"}>
      <circle cx="60" cy="60" r="64" fill="#F7E7D5" />
      <circle cx="60" cy="60" r="50" fill="#F1E2D0" />
      <g transform="translate(60 112) scale(1.22)">
        <g fill="#E8D6C0">
          <path d="M-24 -36 C-30 -22 -20 -8 0 -6 C20 -8 30 -22 24 -36 Z" />
          <rect x="-27" y="-78" width="54" height="46" rx="16" />
          <circle cx="-28" cy="-56" r="8" />
          <circle cx="28" cy="-56" r="8" />
          <rect x="-2" y="-86" width="4" height="12" rx="2" />
          <circle cx="0" cy="-88" r="5" />
        </g>
        <path d="M-20 -34 C-26 -20 -16 -8 0 -6 C16 -8 26 -20 20 -34 Z" fill="#E18F69" />
        <rect x="-11" y="-30" width="22" height="16" rx="4" fill="#F3BE9C" />
        <circle cx="0" cy="-22" r="2.6" fill="#E18F69" />
        <rect x="-24" y="-74" width="48" height="40" rx="14" fill="#F3BE9C" />
        <circle cx="-26" cy="-54" r="6.5" fill="#F3BE9C" />
        <circle cx="26" cy="-54" r="6.5" fill="#F3BE9C" />
        <rect x="-1.6" y="-84" width="3.2" height="12" rx="1.5" fill="#E18F69" />
        <circle cx="0" cy="-86" r="4.2" fill="#F3BE9C" />
        <rect x="-16" y="-68" width="32" height="20" rx="7" fill="#4B585F" />
        <circle cx="-7" cy="-60" r="2.6" fill="#F4E2C6" />
        <circle cx="7" cy="-60" r="2.6" fill="#F4E2C6" />
        <path d="M-5 -52 q5 4 10 0" fill="none" stroke="#F4E2C6" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M-22 -46 L-32 -38 L-36 -28" fill="none" stroke="#E8D6C0" strokeWidth="8" strokeLinecap="round" />
        <path d="M-22 -46 L-32 -38 L-36 -28" fill="none" stroke="#E18F69" strokeWidth="5" strokeLinecap="round" />
        <circle cx="-36" cy="-28" r="4.4" fill="#E18F69" stroke="#E8D6C0" strokeWidth="1.6" />
        <path d="M22 -46 L32 -38 L36 -28" fill="none" stroke="#E8D6C0" strokeWidth="8" strokeLinecap="round" />
        <path d="M22 -46 L32 -38 L36 -28" fill="none" stroke="#E18F69" strokeWidth="5" strokeLinecap="round" />
        <circle cx="36" cy="-28" r="4.4" fill="#E18F69" stroke="#E8D6C0" strokeWidth="1.6" />
      </g>
      {needsYou && (
        <circle className="orb-ring" cx="60" cy="60" r="55" fill="none" stroke="#FFC56A" strokeWidth="2.6" />
      )}
    </svg>
  );
}

export function Papercraft(props: SceneProps) {
  const pack = usePaintedPack();
  if (pack && botReady(pack, "coral") && layerReadySafe(pack.ok)) {
    return <PaintedScene {...props} packOk={pack.ok} />;
  }
  return (
    <g transform="translate(160 90) scale(1.6 1.40625)">
      <VectorPapercraft {...props} />
    </g>
  );
}

function layerReadySafe(ok: ReadonlySet<string>): boolean {
  return ok.has("bg-1-wall-sky-hills.webp");
}

function VectorPapercraft({ activity, needsYou, reduced, view }: SceneProps) {
  const pose = poseFor(activity, needsYou);
  const quiet = pose === "idle";
  if (view === "pop") {
    return (
      <g>
        <rect width="1000" height="640" fill="#F7E7D5" />
        <rect x="18" y="16" width="964" height="608" fill="#D7C2AB" />
        <Sheet d={puff(200, 240, 210, 90, 6)} fill="#E2B591" tone="#C97850" />
        <Sheet d={puff(540, 180, 230, 96, 6)} fill="#BCAEB0" tone="#8E7C86" />
        <Sheet d={puff(860, 250, 190, 84, 6)} fill="#A5A383" tone="#6E6C52" />
        <rect x="18" y="450" width="964" height="160" fill="#C9A894" />
        <ellipse cx="640" cy="530" rx="170" ry="46" fill="#A8A07A" />
        <Card x={90} y={468} w={250} h={36} fill="#C4A088" tone="#A08068" />
        <Card x={90} y={448} w={250} h={22} fill="#C9A894" tone="#B8927C" />
        <rect x="118" y="504" width="14" height="48" fill="#A08068" />
        <rect x="300" y="504" width="14" height="48" fill="#A08068" />
        <Card x={150} y={436} w={110} h={18} fill="#E8D6C0" tone="#C9A894" rx={3} />
        <PaperBot
          x={210}
          y={460}
          scale={2.9}
          body="#E18F69"
          head="#F3BE9C"
          pose={pose === "idle" ? "idle" : pose}
          intent="sit"
          motion={reduced || pose === "idle" || pose === "done" ? "none" : "type"}
        />
        <PaperBot
          x={720}
          y={545}
          scale={3}
          body="#A5A383"
          head="#D9D7A8"
          pose={quiet ? "idle" : "wave"}
          intent={quiet ? "stand" : "wave"}
          motion={reduced || quiet ? "none" : "sway"}
        />
        {needsYou && (
          <g>
            <path d="M70 90 h220 a18 18 0 0 1 18 18 v48 a18 18 0 0 1 -18 18 h-90 l-22 22 v-22 h-108 a18 18 0 0 1 -18 -18 v-48 a18 18 0 0 1 18 -18 z" fill="#EFE0CE" stroke="#C9B8A4" strokeWidth="3" />
            <rect x="96" y="108" width="72" height="36" rx="18" fill="#EEAF87" />
            <rect x="180" y="108" width="72" height="36" rx="18" fill="#D8CBD0" />
          </g>
        )}
        <rect x="10" y="8" width="980" height="624" rx="18" fill="none" stroke="#F7E7D5" strokeWidth="18" />
      </g>
    );
  }
  return (
    <g>
      <defs>
        <pattern id="paper-fiber" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M1 5 h7 M12 3 h6 M4 14 h8 M15 12 h6 M8 21 h9 M18 19 h4" stroke="#6B4A33" strokeWidth="1.15" />
        </pattern>
        <radialGradient id="room-light" cx="8%" cy="0%" r="42%">
          <stop offset="0" stopColor="#FFF6E4" stopOpacity="0.28" />
          <stop offset="70%" stopColor="#FFF6E4" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="room-shade" cx="50%" cy="46%" r="78%">
          <stop offset="78%" stopColor="#6B4A33" stopOpacity="0" />
          <stop offset="100%" stopColor="#6B4A33" stopOpacity="0.16" />
        </radialGradient>
        <radialGradient id="lamp-pool" cx="50%" cy="40%" r="50%">
          <stop offset="0" stopColor="#F6C08A" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#F6C08A" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="1000" height="640" fill="#F7E7D5" />
      <rect x="36" y="28" width="928" height="584" fill="#E0CDB9" />
      <ellipse cx="120" cy="80" rx="280" ry="160" fill="url(#room-light)" />

      <Sheet d={puff(170, 128, 150, 52, 6)} fill="#F1E2D0" tone="#E4D3C0" />
      <Sheet d={puff(470, 96, 180, 54, 7)} fill="#F7E7D5" tone="#E4D3C0" />
      <Sheet d={puff(780, 124, 160, 48, 6)} fill="#F1E2D0" tone="#E4D3C0" />
      <Sheet d="M20 210 C80 140 160 170 210 132 C250 108 290 156 320 198 C240 176 120 190 20 250 Z" fill="#E8C2A4" tone="#C99770" />
      <Sheet d="M300 196 C400 120 540 140 640 118 C710 108 770 156 800 206 C660 174 460 186 300 246 Z" fill="#CBBEC0" tone="#A8989C" />
      <Sheet d="M680 188 C790 112 900 132 990 116 C1030 140 1030 190 1000 220 C910 188 790 196 680 246 Z" fill="#B7B596" tone="#8E8C6C" />
      <Sheet d="M16 330 C70 230 170 270 240 228 C300 196 340 260 360 330 C270 300 140 310 16 390 Z" fill="#E2B591" tone="#C99770" />
      <Sheet d="M240 340 C360 230 520 260 660 220 C760 196 830 270 850 340 C700 310 460 320 240 400 Z" fill="#BCAEB0" tone="#A8989C" />
      <Sheet d="M640 328 C760 220 900 250 1000 220 C1040 260 1040 320 1010 370 C900 330 760 340 640 410 Z" fill="#A5A383" tone="#8E8C6C" />

      <Sheet d="M58 420 L58 230 C58 140 250 128 258 236 L258 420 Z" fill="#E2B591" tone="#C99770" />
      <path d="M82 408 L82 248 C82 176 230 168 234 258 L234 408 Z" fill="#F1E2D0" />
      <path d="M84 246 C120 190 196 186 230 252" fill="none" stroke="#EBD9C4" strokeWidth="3" />
      <Card x={90} y={248} w={130} h={8} fill="#E8D6C0" tone="#C9A894" />
      <Card x={90} y={308} w={130} h={8} fill="#E8D6C0" tone="#C9A894" />
      <Card x={90} y={364} w={130} h={8} fill="#E8D6C0" tone="#C9A894" />
      <Card x={96} y={214} w={12} h={34} fill="#C9A894" tone="#B8927C" />
      <Card x={110} y={206} w={16} h={42} fill="#A5A383" tone="#8E8C6C" />
      <Card x={128} y={222} w={14} h={26} fill="#BCAEB0" tone="#A8989C" />
      <Card x={144} y={210} w={18} h={38} fill="#E18F69" tone="#C97850" />
      <Card x={164} y={226} w={20} h={22} fill="#F7E7D5" tone="#E4D3C0" />
      <Card x={96} y={276} w={14} h={32} fill="#E18F69" tone="#C97850" />
      <Card x={112} y={268} w={18} h={40} fill="#667A80" tone="#52646A" />
      <Card x={132} y={282} w={12} h={26} fill="#A5A383" tone="#8E8C6C" />
      <rect x="152" y="286" width="16" height="22" rx="5" fill="#F7E7D5" />
      <ellipse cx="160" cy="286" rx="8" ry="3" fill="#EBD9C4" />
      <rect x="156" y="276" width="8" height="10" rx="2" fill="#E18F69" />
      <rect x="176" y="292" width="18" height="16" rx="5" fill="#D9D7A8" />
      <ellipse cx="185" cy="292" rx="9" ry="3" fill="#EBD9C4" />
      <Card x={98} y={336} w={16} h={28} fill="#BCAEB0" tone="#A8989C" />
      <Card x={116} y={328} w={20} h={36} fill="#E18F69" tone="#C97850" />
      <Card x={138} y={340} w={14} h={24} fill="#C9A894" tone="#B8927C" />
      <rect x="160" y="342" width="18" height="22" rx="5" fill="#F1E2D0" />
      <ellipse cx="169" cy="342" rx="9" ry="3" fill="#EBD9C4" />

      <Card x={590} y={200} w={170} h={190} fill="#E8D6C0" tone="#C9A894" rx={4} />
      <rect x="650" y="390" width="12" height="70" fill="#C9A894" />
      <rect x="700" y="390" width="12" height="70" fill="#B8927C" />
      <path d="M620 460 L656 390" stroke="#C9A894" strokeWidth="6" />
      <path d="M748 460 L706 390" stroke="#B8927C" strokeWidth="6" />
      <Card x={608} y={216} w={42} h={34} fill="#F7E7D5" tone="#E4D3C0" />
      <Card x={668} y={222} w={36} h={28} fill="#F1E2D0" tone="#E4D3C0" />
      <Card x={608} y={320} w={56} h={46} fill="#F7E7D5" tone="#E4D3C0" />
      <Card x={680} y={270} w={44} h={36} fill="#F1E2D0" tone="#E4D3C0" />
      <circle cx="626" cy="222" r="3.5" fill="#E18F69" />
      <circle cx="686" cy="228" r="3.5" fill="#667A80" />
      <circle cx="630" cy="328" r="4" fill="#E18F69" />

      <ellipse cx="900" cy="250" rx="170" ry="78" fill="url(#lamp-pool)" />
      <ellipse cx="900" cy="470" rx="110" ry="28" fill="url(#lamp-pool)" />
      <rect x="898" y="32" width="4" height="52" fill="#C9A894" />
      <path d="M844 84 h116 l-16 46 h-84 z" fill="#E4D3C0" />
      <path d="M852 88 h100 l-14 38 h-72 z" fill="#F7E7D5" />
      <path d="M876 98 h48" stroke="#C9B8A4" strokeWidth="1.5" />
      <path d="M868 114 h64" stroke="#C9B8A4" strokeWidth="1.5" />

      <path d="M948 250 C948 360 944 390 940 400" fill="none" stroke="#8E8C6C" strokeWidth="4" />
      <Sheet d="M948 300 C900 280 880 230 930 210 C980 196 1010 250 980 300 C970 320 956 318 948 300 Z" fill="#A5A383" tone="#8E8C6C" />
      <Sheet d="M948 280 C990 250 1040 260 1030 320 C1010 360 970 340 948 310 Z" fill="#8E8C6C" tone="#6E6C52" />
      <Sheet d="M940 320 C890 300 870 250 910 236 C950 224 980 270 960 310 Z" fill="#B7B596" tone="#8E8C6C" />
      <Sheet d="M952 330 C1000 300 1048 340 1010 380 C980 400 956 370 952 340 Z" fill="#A5A383" tone="#8E8C6C" />
      <Card x={922} y={392} w={52} h={42} fill="#C9956A" tone="#A87850" rx={8} />
      <ellipse cx="948" cy="392" rx="24" ry="7" fill="#E2B591" />

      <rect x="36" y="455" width="928" height="157" fill="#C9A894" />
      <path d="M36 478 H964 M36 506 H964 M36 534 H964" stroke="#B8927C" strokeWidth="2" opacity="0.4" />
      <ellipse cx="500" cy="530" rx="138" ry="46" fill="#A8989C" opacity="0.35" transform="translate(8 10)" />
      <ellipse cx="500" cy="524" rx="132" ry="44" fill="#BDB591" />
      <ellipse cx="500" cy="520" rx="132" ry="44" fill="none" stroke="#EBD9C4" strokeWidth="3" />

      <Card x={78} y={446} w={230} h={42} fill="#C4A088" tone="#A08068" rx={2} />
      <Card x={78} y={424} w={230} h={22} fill="#C9A894" tone="#B8927C" rx={2} />
      <rect x="78" y="424" width="230" height="5" fill="#EBD9C4" />
      <rect x="92" y="488" width="16" height="58" rx="2" fill="#A08068" />
      <rect x="278" y="488" width="16" height="58" rx="2" fill="#A08068" />
      <rect x="92" y="486" width="16" height="4" fill="#EBD9C4" />
      <rect x="278" y="486" width="16" height="4" fill="#EBD9C4" />
      <g transform="translate(92 400) rotate(-6)">
        <Card x={0} y={0} w={26} h={30} fill="#F7E7D5" tone="#E4D3C0" />
        <Card x={24} y={1} w={26} h={30} fill="#F1E2D0" tone="#E4D3C0" />
        <path d="M24 1 v30" stroke="#C9B8A4" strokeWidth="1.2" />
      </g>
      <Card x={100} y={500} w={46} h={10} fill="#E18F69" tone="#C97850" />
      <Card x={104} y={490} w={40} h={10} fill="#A5A383" tone="#8E8C6C" />
      <Card x={108} y={480} w={34} h={10} fill="#BCAEB0" tone="#A8989C" />
      <Card x={136} y={440} w={120} h={24} fill="#E8D6C0" tone="#C9A894" rx={3} />
      <path d="M146 446 h100 M146 454 h100 M146 460 h100" stroke="#C9A894" strokeWidth="1.2" />
      <rect x="268" y="404" width="20" height="26" rx="3" fill="#F3BE9C" />
      <ellipse cx="278" cy="404" rx="10" ry="3.2" fill="#EBD9C4" />
      <path d="M274 388 v16 M278 384 v20 M282 390 v14" stroke="#C97850" strokeWidth="1.6" />
      <rect x="296" y="424" width="28" height="8" rx="2" fill="#C9A894" />
      <rect x="306" y="388" width="6" height="36" fill="#C9A894" />
      <path d="M292 386 h36 l-6 16 h-24 z" fill="#F2B78F" />
      <path d="M296 384 h28 l-4 10 h-20 z" fill="#F7E7D5" />
      <ellipse cx="310" cy="430" rx="36" ry="12" fill="url(#lamp-pool)" />
      <Card x={118} y={492} w={34} h={24} fill="#E8D6C0" tone="#C9A894" />
      <Card x={160} y={500} w={40} h={22} fill="#D8CBD0" tone="#C9A894" />

      <PaperBot
        x={176}
        y={448}
        scale={2.45}
        body="#E18F69"
        head="#F3BE9C"
        pose={pose === "idle" ? "idle" : pose}
        intent="sit"
        motion={reduced || pose === "idle" || pose === "done" ? "none" : "type"}
      />
      <PaperBot
        x={470}
        y={578}
        scale={2.56}
        body="#667A80"
        head="#AEC4D3"
        pose={quiet ? "idle" : pose === "done" ? "done" : "work"}
        carry={!quiet && pose !== "done"}
        motion={reduced || quiet || pose === "done" ? "none" : "walk"}
      />
      <PaperBot
        x={730}
        y={572}
        scale={2.56}
        body="#A5A383"
        head="#D9D7A8"
        pose={quiet ? "idle" : pose === "done" ? "done" : "work"}
        intent={quiet || pose === "done" ? "stand" : "point"}
        motion={reduced || quiet || pose === "done" ? "none" : "sway"}
      />

      <Sheet d="M40 548 C70 500 140 520 160 570 C130 610 60 620 40 600 Z" fill="#BCAEB0" tone="#A8989C" />
      <Sheet d="M860 560 C920 500 1000 530 980 600 C940 630 880 620 860 590 Z" fill="#A5A383" tone="#8E8C6C" />
      <rect x="36" y="28" width="928" height="584" fill="url(#room-shade)" pointerEvents="none" />
      <rect x="18" y="14" width="964" height="612" rx="16" fill="none" stroke="#F7E7D5" strokeWidth="36" />

      {needsYou && (
        <g>
          <path d="M210 150 h168 a14 14 0 0 1 14 14 v32 a14 14 0 0 1 -14 14 h-78 l-16 16 v-16 h-74 a14 14 0 0 1 -14 -14 v-32 a14 14 0 0 1 14 -14 z" fill="#EFE0CE" stroke="#EBD9C4" />
          <rect x="228" y="162" width="56" height="26" rx="13" fill="#EEAF87" />
          <rect x="292" y="162" width="56" height="26" rx="13" fill="#D8CBD0" />
          <text x="256" y="180" textAnchor="middle" fill="#3A2A22" fontSize="15" fontFamily="Outfit, sans-serif">
            Yes
          </text>
          <text x="320" y="180" textAnchor="middle" fill="#3A2A22" fontSize="15" fontFamily="Outfit, sans-serif">
            No
          </text>
        </g>
      )}

      <Fibres />
    </g>
  );
}
