import type { Activity } from "../../feed/types";
import type { SceneProps } from "../present";

/**
 * Cut-paper workshop. One soft shadow per layer, one shared fibre tile.
 * Original shapes only. Props stay plain.
 */
function Fibres() {
  return <rect width="1000" height="640" fill="url(#paper-fiber)" opacity="0.09" pointerEvents="none" />;
}

function puff(cx: number, cy: number, rx: number, ry: number, n = 8): string {
  const at = (i: number, scale: number) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return [cx + Math.cos(a) * rx * scale, cy + Math.sin(a) * ry * scale];
  };
  const first = at(0, 1);
  let d = `M${first[0].toFixed(1)} ${first[1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const c = at(i + 0.5, 1.34);
    const next = at(i + 1, 1);
    d += `Q${c[0].toFixed(1)} ${c[1].toFixed(1)} ${next[0].toFixed(1)} ${next[1].toFixed(1)}`;
  }
  return `${d}Z`;
}

function Sheet({ d, fill, tone }: { d: string; fill: string; tone: string }) {
  return (
    <g>
      <path d={d} fill="#6B4A33" opacity="0.2" transform="translate(6 8)" />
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

function Limb({ d, color, shade, hand }: { d: string; color: string; shade: string; hand: [number, number] }) {
  return (
    <g>
      <path d={d} fill="none" stroke="#E8D6C0" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke={shade} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" transform="translate(1.2 1.6)" />
      <path d={d} fill="none" stroke={color} strokeWidth="6.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={hand[0] + 1} cy={hand[1] + 1.4} r="5.2" fill={shade} />
      <circle cx={hand[0]} cy={hand[1]} r="4.6" fill={color} stroke="#E8D6C0" strokeWidth="1.6" />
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
              <rect x={-16 - rim} y={-20 - rim} width={10 + rim * 2} height={16 + rim} rx="5" transform={stepping ? "rotate(-26 -11 -12)" : undefined} />
              <rect x={6 - rim} y={-20 - rim} width={10 + rim * 2} height={16 + rim} rx="5" transform={stepping ? "rotate(22 11 -12)" : undefined} />
              <ellipse cx="-11" cy="-3" rx={8 + rim} ry={4.2 + rim * 0.4} transform={stepping ? "translate(-7 2)" : undefined} />
              <ellipse cx="11" cy="-3" rx={8 + rim} ry={4.2 + rim * 0.4} transform={stepping ? "translate(8 -2)" : undefined} />
            </g>
          )}
        </g>
        {!seated && (
          <g fill={body}>
            <rect x="-16" y="-20" width="10" height="16" rx="5" transform={stepping ? "rotate(-26 -11 -12)" : undefined} />
            <rect x="6" y="-20" width="10" height="16" rx="5" transform={stepping ? "rotate(22 11 -12)" : undefined} />
            <ellipse cx="-11" cy="-3" rx="8" ry="4.2" fill={body} transform={stepping ? "translate(-7 2)" : undefined} />
            <ellipse cx="11" cy="-3" rx="8" ry="4.2" fill={body} transform={stepping ? "translate(8 -2)" : undefined} />
            <path d="M-12 -16 H-6 M8 -16 H14" stroke={shade} strokeWidth="0.8" />
          </g>
        )}
        <path d={`M-16 -50 C-22 -36 -24 -28 -18 ${seated ? -16 : -18} H18 C24 -28 22 -36 16 -50 Z`} fill={body} />
        <path d="M-14 -48 H14" stroke={shade} strokeWidth="0.8" opacity="0.8" />
        <rect x="-9" y="-40" width="18" height="15" rx="4" fill={head} />
        <rect x="-7" y="-38" width="14" height="11" rx="3" fill={body} opacity="0.28" />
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
        <Limb d="M-16 -42 L-36 -72 L-62 -102" color={color} shade={shade} hand={[-68, -110]} />
        <Limb d="M16 -44 L22 -32 L24 -22" color={color} shade={shade} hand={[24, -20]} />
      </g>
    );
  }
  if (job === "wave" || (job === "stand" && pose === "wave")) {
    return (
      <g>
        <Limb d="M-16 -44 L-22 -32 L-24 -22" color={color} shade={shade} hand={[-24, -20]} />
        <Limb d="M18 -46 L30 -64 L38 -82" color={color} shade={shade} hand={[42, -88]} />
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
  return (
    <svg className="orb-face" viewBox="0 0 120 120" role="img" aria-label={needsYou ? "Needs you" : "Bot"}>
      <circle cx="60" cy="60" r="64" fill="#F7E7D5" />
      <circle cx="60" cy="60" r="50" fill="#F1E2D0" />
      <g transform="translate(60 118) scale(1.32)">
        <g fill="#E8D6C0">
          <path d="M-36 -18 C-40 -30 -22 -36 0 -34 C22 -36 40 -30 36 -18 C28 -8 16 -4 0 -4 C-16 -4 -28 -8 -36 -18 Z" />
          <circle cx="-30" cy="-22" r="7" />
          <circle cx="30" cy="-22" r="7" />
          <rect x="-27" y="-78" width="54" height="46" rx="16" />
          <circle cx="-28" cy="-56" r="8" />
          <circle cx="28" cy="-56" r="8" />
          <rect x="-2" y="-86" width="4" height="12" rx="2" />
          <circle cx="0" cy="-88" r="5" />
        </g>
        <path d="M-32 -16 C-36 -28 -20 -32 0 -30 C20 -32 36 -28 32 -16 C24 -8 14 -4 0 -4 C-14 -4 -24 -8 -32 -16 Z" fill="#E18F69" />
        <rect x="-8" y="-22" width="16" height="12" rx="3" fill="#F3BE9C" />
        <circle cx="0" cy="-16" r="2" fill="#E18F69" />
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
        <circle className="orb-ring" cx="60" cy="60" r="54" fill="none" stroke="#FFC56A" strokeWidth="5" />
      )}
    </svg>
  );
}

export function Papercraft({ activity, needsYou, reduced, view }: SceneProps) {
  const pose = poseFor(activity, needsYou);
  const quiet = pose === "idle";
  if (view === "pop") {
    return (
      <g>
        <rect width="1000" height="640" fill="#F7E7D5" />
        <rect x="18" y="16" width="964" height="608" fill="#E0CDB9" />
        <Sheet d={puff(210, 230, 190, 78, 7)} fill="#E2B591" tone="#C99770" />
        <Sheet d={puff(560, 190, 210, 84, 7)} fill="#BCAEB0" tone="#A8989C" />
        <Sheet d={puff(840, 240, 170, 72, 7)} fill="#A5A383" tone="#8E8C6C" />
        <rect x="18" y="430" width="964" height="180" fill="#C9A894" />
        <ellipse cx="620" cy="520" rx="150" ry="40" fill="#BDB591" />
        <Card x={120} y={430} w={210} h={14} fill="#C9A894" tone="#B8927C" />
        <rect x="148" y="444" width="10" height="40" fill="#B8927C" />
        <rect x="292" y="444" width="10" height="40" fill="#B8927C" />
        <Card x={150} y={456} w={120} h={22} fill="#E8D6C0" tone="#C9A894" rx={3} />
        <PaperBot
          x={230}
          y={448}
          scale={2.7}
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
            <path d="M250 150 h170 a16 16 0 0 1 16 16 v36 a16 16 0 0 1 -16 16 h-80 l-18 18 v-18 h-72 a16 16 0 0 1 -16 -16 v-36 a16 16 0 0 1 16 -16 z" fill="#EFE0CE" stroke="#EBD9C4" />
            <rect x="272" y="164" width="58" height="28" rx="14" fill="#EEAF87" />
            <rect x="340" y="164" width="58" height="28" rx="14" fill="#D8CBD0" />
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
          <path d="M1 5 h7 M12 3 h6 M4 14 h8 M15 12 h6 M8 21 h9 M18 19 h4" stroke="#6B4A33" strokeWidth="0.7" />
        </pattern>
        <radialGradient id="room-light" cx="16%" cy="8%" r="72%">
          <stop offset="0" stopColor="#FFF8EE" stopOpacity="0.5" />
          <stop offset="68%" stopColor="#FFF8EE" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="room-shade" cx="50%" cy="42%" r="72%">
          <stop offset="58%" stopColor="#6B4A33" stopOpacity="0" />
          <stop offset="100%" stopColor="#6B4A33" stopOpacity="0.2" />
        </radialGradient>
        <radialGradient id="lamp-pool" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#F2B78F" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#F2B78F" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="1000" height="640" fill="#F7E7D5" />
      <rect x="36" y="28" width="928" height="584" fill="#E0CDB9" />
      <rect x="36" y="28" width="928" height="584" fill="url(#room-light)" />

      <Sheet d={puff(180, 150, 130, 46)} fill="#F1E2D0" tone="#E4D3C0" />
      <Sheet d={puff(470, 118, 160, 50)} fill="#F7E7D5" tone="#E4D3C0" />
      <Sheet d={puff(760, 146, 140, 42)} fill="#F1E2D0" tone="#E4D3C0" />
      <Sheet d="M30 250 C90 180 150 210 200 176 C240 150 280 196 310 236 C230 214 120 236 30 292 Z" fill="#E8C2A4" tone="#C99770" />
      <Sheet d="M250 236 C360 156 500 176 590 160 C660 150 720 196 748 246 C600 214 400 230 250 286 Z" fill="#CBBEC0" tone="#A8989C" />
      <Sheet d="M650 228 C760 150 880 170 970 156 C1010 176 1010 230 990 260 C900 228 780 236 650 286 Z" fill="#B7B596" tone="#8E8C6C" />
      <Sheet d="M24 360 C80 250 170 286 240 250 C290 224 320 280 336 340 C250 314 120 340 24 400 Z" fill="#E2B591" tone="#C99770" />
      <Sheet d="M210 348 C340 240 500 268 630 236 C720 214 790 280 808 348 C660 318 420 336 210 400 Z" fill="#BCAEB0" tone="#A8989C" />
      <Sheet d="M600 340 C730 236 870 264 980 236 C1020 270 1020 330 990 372 C880 334 740 348 600 404 Z" fill="#A5A383" tone="#8E8C6C" />

      <Sheet d="M58 420 L58 230 C58 140 250 128 258 236 L258 420 Z" fill="#E2B591" tone="#C99770" />
      <path d="M82 408 L82 248 C82 176 230 168 234 258 L234 408 Z" fill="#F1E2D0" />
      <path d="M84 246 C120 190 196 186 230 252" fill="none" stroke="#EBD9C4" strokeWidth="3" />
      <Card x={96} y={286} w={124} h={8} fill="#E8D6C0" tone="#C9A894" />
      <Card x={96} y={342} w={124} h={8} fill="#E8D6C0" tone="#C9A894" />
      <Card x={104} y={258} w={14} h={28} fill="#C9A894" tone="#B8927C" />
      <Card x={120} y={248} w={18} h={38} fill="#A5A383" tone="#8E8C6C" />
      <Card x={142} y={264} w={12} h={22} fill="#BCAEB0" tone="#A8989C" />
      <Card x={158} y={252} w={16} h={34} fill="#E18F69" tone="#C97850" />
      <Card x={178} y={268} w={22} h={18} fill="#F7E7D5" tone="#E4D3C0" />
      <Card x={108} y={314} w={16} h={28} fill="#BCAEB0" tone="#A8989C" />
      <Card x={128} y={306} w={20} h={36} fill="#E18F69" tone="#C97850" />
      <rect x="156" y="322" width="18" height="20" rx="4" fill="#F7E7D5" />
      <ellipse cx="165" cy="322" rx="9" ry="3" fill="#EBD9C4" />
      <rect x="160" y="314" width="10" height="8" rx="2" fill="#E18F69" />
      <rect x="184" y="328" width="16" height="14" rx="4" fill="#D9D7A8" />
      <ellipse cx="192" cy="328" rx="8" ry="2.6" fill="#EBD9C4" />

      <Card x={612} y={188} w={150} h={150} fill="#E8D6C0" tone="#C9A894" rx={4} />
      <rect x="668" y="338" width="10" height="78" fill="#C9A894" />
      <rect x="700" y="338" width="10" height="78" fill="#B8927C" />
      <path d="M640 416 L708 338" stroke="#C9A894" strokeWidth="6" />
      <path d="M748 416 L678 338" stroke="#B8927C" strokeWidth="6" />
      <Card x={628} y={204} w={42} h={34} fill="#F7E7D5" tone="#E4D3C0" />
      <Card x={678} y={210} w={36} h={28} fill="#F1E2D0" tone="#E4D3C0" />
      <Card x={628} y={268} w={52} h={40} fill="#F7E7D5" tone="#E4D3C0" />
      <Card x={700} y={252} w={40} h={32} fill="#F1E2D0" tone="#E4D3C0" />
      <circle cx="649" cy="208" r="3.5" fill="#E18F69" />
      <circle cx="696" cy="214" r="3.5" fill="#667A80" />
      <circle cx="650" cy="274" r="3.5" fill="#E18F69" />

      <ellipse cx="900" cy="210" rx="120" ry="48" fill="url(#lamp-pool)" />
      <rect x="898" y="36" width="4" height="48" fill="#C9A894" />
      <path d="M852 84 h96 l-14 42 h-68 z" fill="#E4D3C0" />
      <path d="M858 88 h84 l-12 34 h-60 z" fill="#F1E2D0" />
      <path d="M878 96 h40" stroke="#C9B8A4" strokeWidth="1.4" />
      <path d="M870 112 h52" stroke="#C9B8A4" strokeWidth="1.4" />

      <Sheet d="M860 400 C820 300 860 210 940 220 C1020 230 1030 330 980 400 Z" fill="#A5A383" tone="#8E8C6C" />
      <Sheet d="M930 400 C900 310 990 200 1040 280 C1010 340 980 380 950 400 Z" fill="#8E8C6C" tone="#6E6C52" />
      <Sheet d="M900 360 C880 280 960 240 990 300 C970 340 940 370 920 380 Z" fill="#B7B596" tone="#8E8C6C" />
      <Card x={918} y={392} w={48} h={40} fill="#C9956A" tone="#A87850" rx={6} />
      <ellipse cx="942" cy="392" rx="22" ry="6" fill="#E2B591" />

      <rect x="36" y="455" width="928" height="157" fill="#C9A894" />
      <path d="M36 478 H964 M36 506 H964 M36 534 H964" stroke="#B8927C" strokeWidth="2" opacity="0.4" />
      <ellipse cx="500" cy="530" rx="138" ry="46" fill="#A8989C" opacity="0.35" transform="translate(8 10)" />
      <ellipse cx="500" cy="524" rx="132" ry="44" fill="#BDB591" />
      <ellipse cx="500" cy="520" rx="132" ry="44" fill="none" stroke="#EBD9C4" strokeWidth="3" />

      <Card x={78} y={430} w={230} h={16} fill="#C9A894" tone="#B8927C" rx={2} />
      <rect x="78" y="430" width="230" height="4" fill="#EBD9C4" />
      <rect x="96" y="446" width="12" height="64" fill="#B8927C" />
      <rect x="276" y="446" width="12" height="64" fill="#B8927C" />
      <Card x={88} y={400} w={40} h={28} fill="#F7E7D5" tone="#E4D3C0" />
      <Card x={98} y={408} w={34} h={20} fill="#F1E2D0" tone="#E4D3C0" />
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
        x={188}
        y={446}
        scale={2.2}
        body="#E18F69"
        head="#F3BE9C"
        pose={pose === "idle" ? "idle" : pose}
        intent="sit"
        motion={reduced || pose === "idle" || pose === "done" ? "none" : "type"}
      />
      <PaperBot
        x={500}
        y={548}
        scale={2.35}
        body="#667A80"
        head="#AEC4D3"
        pose={quiet ? "idle" : pose === "done" ? "done" : "work"}
        carry={!quiet && pose !== "done"}
        motion={reduced || quiet || pose === "done" ? "none" : "walk"}
      />
      <PaperBot
        x={800}
        y={528}
        scale={2.2}
        body="#A5A383"
        head="#D9D7A8"
        pose={quiet ? "idle" : pose === "done" ? "done" : "work"}
        intent={quiet || pose === "done" ? "stand" : "point"}
        motion={reduced || quiet || pose === "done" ? "none" : "sway"}
      />

      <Sheet d="M36 520 C90 460 180 490 150 580 C110 610 50 600 36 590 Z" fill="#BCAEB0" tone="#A8989C" />
      <Sheet d="M820 530 C900 460 990 490 980 580 C940 620 860 600 820 570 Z" fill="#A5A383" tone="#8E8C6C" />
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
