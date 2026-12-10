import type { Activity } from "../../feed/types";
import type { SceneProps } from "../present";

/**
 * Cut-paper workshop. One soft shadow per layer, one shared fibre tile.
 * Original shapes only. Props stay plain.
 */
const SHADOW = "url(#paper-shadow)";

function Fibres() {
  return (
    <rect width="1000" height="640" fill="url(#paper-fiber)" opacity="0.08" pointerEvents="none" />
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
      <g className={motion === "none" ? undefined : motion === "walk" ? "paper-walk" : "paper-sway"}>
        <g fill="#E8D6C0">
          <rect x={-1.7 - rim} y={-99 - rim} width={3.4 + rim * 2} height={12 + rim} rx="2" />
          <circle cx="0" cy="-100" r={4.2 + rim * 0.6} />
          <circle cx="-26" cy="-70" r={6.4 + rim} />
          <circle cx="26" cy="-70" r={6.4 + rim} />
          <rect x={-25 - rim} y={-90 - rim} width={50 + rim * 2} height={42 + rim * 2} rx={16 + rim} />
          <path d={`M${-16 - rim} -50 C${-22 - rim} -36 ${-24 - rim} -24 ${-20 - rim} ${seated ? -2 : -18} H${20 + rim} C${24 + rim} -24 ${22 + rim} -36 ${16 + rim} -50 Z`} />
          {!seated && (
            <g>
              <rect x={-16 - rim} y={-20 - rim} width={10 + rim * 2} height={16 + rim} rx="5" transform={stepping ? "rotate(-18 -11 -14)" : undefined} />
              <rect x={6 - rim} y={-20 - rim} width={10 + rim * 2} height={16 + rim} rx="5" transform={stepping ? "rotate(16 11 -14)" : undefined} />
              <ellipse cx="-11" cy="-3" rx={8 + rim} ry={4.2 + rim * 0.4} transform={stepping ? "translate(-4 1)" : undefined} />
              <ellipse cx="11" cy="-3" rx={8 + rim} ry={4.2 + rim * 0.4} transform={stepping ? "translate(5 -1)" : undefined} />
            </g>
          )}
        </g>
        {!seated && (
          <g fill={body}>
            <rect x="-16" y="-20" width="10" height="16" rx="5" transform={stepping ? "rotate(-18 -11 -14)" : undefined} />
            <rect x="6" y="-20" width="10" height="16" rx="5" transform={stepping ? "rotate(16 11 -14)" : undefined} />
            <ellipse cx="-11" cy="-3" rx="8" ry="4.2" fill={body} transform={stepping ? "translate(-4 1)" : undefined} />
            <ellipse cx="11" cy="-3" rx="8" ry="4.2" fill={body} transform={stepping ? "translate(5 -1)" : undefined} />
            <path d="M-12 -16 H-6 M8 -16 H14" stroke={shade} strokeWidth="0.8" />
          </g>
        )}
        <path d={`M-16 -50 C-22 -36 -24 -24 -20 ${seated ? -2 : -18} H20 C24 -24 22 -36 16 -50 Z`} fill={body} />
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
        <Limb d="M-18 -44 L-30 -62 L-40 -80" color={color} shade={shade} hand={[-44, -86]} />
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
        <Limb d="M-14 -42 L-6 -28 L2 -20" color={color} shade={shade} hand={[2, -18]} />
        <Limb d="M14 -42 L6 -28 L-2 -20" color={color} shade={shade} hand={[-2, -18]} />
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
      <circle cx="60" cy="60" r="52" fill="#F7E7D5" />
      <circle cx="60" cy="60" r="46" fill="#F1E2D0" />
      <g transform="translate(60 78) scale(0.72)">
        <rect x="-2" y="-78" width="4" height="12" rx="2" fill="#E18F69" />
        <circle cx="0" cy="-80" r="5" fill="#F3BE9C" stroke="#E18F69" />
        <rect x="-28" y="-64" width="56" height="40" rx="16" fill="#F3BE9C" />
        <circle cx="-28" cy="-44" r="6" fill="#F3BE9C" stroke="#E18F69" />
        <circle cx="28" cy="-44" r="6" fill="#F3BE9C" stroke="#E18F69" />
        <rect x="-20" y="-54" width="40" height="22" rx="8" fill="#4B585F" />
        <circle cx="-8" cy="-44" r="2.6" fill="#F4E2C6" />
        <circle cx="8" cy="-44" r="2.6" fill="#F4E2C6" />
        <path d="M-6 -36 q6 4 12 0" fill="none" stroke="#F4E2C6" strokeWidth="2" strokeLinecap="round" />
        <path d="M-24 -20 C-28 8 -16 16 0 16 C16 16 28 8 24 -20 Z" fill="#E18F69" />
      </g>
      {needsYou && (
        <circle className="orb-ring" cx="60" cy="60" r="56" fill="none" stroke="#FFC56A" strokeWidth="4" />
      )}
    </svg>
  );
}

export function Papercraft({ activity, needsYou, reduced, view }: SceneProps) {
  const pose = poseFor(activity, needsYou);
  const quiet = pose === "idle";
  const motion = reduced ? "none" : "sway";
  if (view === "pop") {
    return (
      <g>
        <rect width="1000" height="640" fill="#F7E7D5" />
        <rect x="16" y="14" width="968" height="612" rx="10" fill="#E0CDB9" />
        <ellipse cx="220" cy="210" rx="180" ry="70" fill="#E2B591" />
        <ellipse cx="560" cy="180" rx="200" ry="80" fill="#BCAEB0" />
        <ellipse cx="820" cy="220" rx="170" ry="70" fill="#A5A383" />
        <rect x="16" y="430" width="968" height="180" fill="#C9A894" />
        <ellipse cx="620" cy="500" rx="160" ry="36" fill="#BDB591" />
        <rect x="150" y="400" width="150" height="12" rx="2" fill="#E8D6C0" />
        <rect x="168" y="412" width="10" height="36" fill="#C9A894" />
        <rect x="272" y="412" width="10" height="36" fill="#C9A894" />
        <PaperBot x={230} y={500} scale={2.7} body="#E18F69" head="#F3BE9C" pose={pose} motion={reduced ? "none" : pose === "work" ? "type" : motion} />
        <PaperBot x={700} y={510} scale={2.9} body="#A5A383" head="#D9D7A8" pose={quiet ? "idle" : "wave"} motion={reduced || quiet ? "none" : "sway"} />
        {needsYou && (
          <g>
            <path d="M90 150 h160 a14 14 0 0 1 14 14 v32 a14 14 0 0 1 -14 14 h-80 l-14 16 v-16 h-66 a14 14 0 0 1 -14 -14 v-32 a14 14 0 0 1 14 -14 z" fill="#EFE0CE" stroke="#EBD9C4" />
            <rect x="112" y="164" width="48" height="24" rx="12" fill="#EEAF87" />
            <rect x="168" y="164" width="48" height="24" rx="12" fill="#D8CBD0" />
          </g>
        )}
      </g>
    );
  }
  return (
    <g>
      <defs>
        <filter id="paper-shadow" x="-15%" y="-15%" width="140%" height="150%">
          <feDropShadow dx="3" dy="5" stdDeviation="4" floodColor="#6B4A33" floodOpacity="0.22" />
        </filter>
        <pattern id="paper-fiber" width="32" height="32" patternUnits="userSpaceOnUse">
          <path d="M3 7 h9 M16 20 h11 M8 27 h7" stroke="#6B4A33" strokeWidth="0.7" opacity="0.45" />
        </pattern>
      </defs>

      <rect width="1000" height="640" fill="#F7E7D5" />
      <rect x="28" y="24" width="944" height="592" rx="8" fill="#E0CDB9" />

      <g filter={SHADOW}>
        <ellipse cx="180" cy="150" rx="120" ry="36" fill="#F1E2D0" stroke="#EBD9C4" />
        <ellipse cx="430" cy="120" rx="150" ry="40" fill="#F1E2D0" stroke="#EBD9C4" />
        <ellipse cx="700" cy="146" rx="130" ry="34" fill="#F1E2D0" stroke="#EBD9C4" />
        <path d="M40 300 C160 230 240 250 320 300 C220 280 120 310 40 340 Z" fill="#E2B591" stroke="#EBD9C4" />
        <path d="M280 280 C420 210 560 230 680 290 C560 250 420 270 300 320 Z" fill="#BCAEB0" stroke="#EBD9C4" />
        <path d="M640 250 C780 190 900 220 980 280 C900 240 780 250 680 310 Z" fill="#A5A383" stroke="#EBD9C4" />
      </g>

      <g filter={SHADOW}>
        <path d="M70 210 C70 150 250 140 260 230 V420 H70 Z" fill="#E2B591" stroke="#EBD9C4" />
        <rect x="92" y="230" width="150" height="170" rx="4" fill="#F1E2D0" stroke="#C9A894" />
        <rect x="104" y="246" width="54" height="10" fill="#C9A894" />
        <rect x="166" y="246" width="60" height="10" fill="#BCAEB0" />
        <rect x="104" y="270" width="40" height="28" fill="#E18F69" />
        <rect x="150" y="270" width="70" height="22" fill="#A5A383" />
        <rect x="104" y="310" width="80" height="12" fill="#C9A894" />
        <rect x="104" y="332" width="50" height="18" fill="#BCAEB0" />
        <rect x="620" y="168" width="8" height="150" fill="#C9A894" />
        <rect x="760" y="168" width="8" height="150" fill="#C9A894" />
        <rect x="600" y="150" width="180" height="130" rx="4" fill="#E8D6C0" stroke="#EBD9C4" />
        <rect x="618" y="168" width="40" height="32" fill="#F1E2D0" />
        <rect x="666" y="168" width="36" height="28" fill="#F7E7D5" />
        <rect x="710" y="176" width="48" height="36" fill="#F1E2D0" />
        <rect x="630" y="214" width="44" height="30" fill="#F7E7D5" />
        <circle cx="700" cy="230" r="6" fill="#E18F69" />
        <circle cx="720" cy="248" r="5" fill="#667A80" />
        <path d="M860 200 C900 120 980 150 990 240 C960 200 900 220 860 280 Z" fill="#A5A383" stroke="#EBD9C4" />
        <path d="M900 230 C930 160 970 180 980 250" fill="none" stroke="#8E8C6E" strokeWidth="3" />
        <rect x="930" y="250" width="28" height="24" rx="4" fill="#C9A894" />
        <path d="M820 70 h70 l-8 36 h-54 z" fill="#F1E2D0" stroke="#EBD9C4" />
        <rect x="848" y="106" width="14" height="18" fill="#C9A894" />
        <ellipse cx="855" cy="128" rx="22" ry="8" fill="#F2B78F" opacity="0.55" />
      </g>

      <g filter={SHADOW}>
        <path d="M40 430 H960 V560 H40 Z" fill="#C9A894" />
        <path d="M40 452 H960 M40 478 H960 M40 504 H960" stroke="#B8927C" strokeWidth="2" opacity="0.45" />
        <ellipse cx="560" cy="500" rx="150" ry="42" fill="#BDB591" stroke="#EBD9C4" />
      </g>

      <g filter={SHADOW}>
        <rect x="120" y="400" width="200" height="14" rx="2" fill="#E8D6C0" stroke="#EBD9C4" />
        <rect x="136" y="414" width="12" height="46" fill="#C9A894" />
        <rect x="292" y="414" width="12" height="46" fill="#C9A894" />
        <rect x="150" y="386" width="70" height="8" fill="#F7E7D5" />
        <rect x="230" y="390" width="50" height="6" fill="#F1E2D0" />
        <path d="M168 372 h36 v16 h-36 z" fill="#F1E2D0" stroke="#EBD9C4" />
        <rect x="250" y="360" width="22" height="28" rx="2" fill="#F2B78F" />
        <rect x="276" y="368" width="16" height="22" fill="#E18F69" />
        <rect x="200" y="448" width="36" height="28" rx="2" fill="#D8CBD0" />
        <rect x="150" y="456" width="32" height="22" rx="2" fill="#E8D6C0" />
      </g>

      <g filter={SHADOW}>
        <path d="M20 520 C120 470 200 500 40 600 Z" fill="#BCAEB0" stroke="#EBD9C4" />
        <path d="M860 500 C960 450 1000 520 980 610 C920 560 880 560 860 500 Z" fill="#A5A383" stroke="#EBD9C4" />
      </g>

      <g>
        <PaperBot
          x={230}
          y={500}
          scale={2.35}
          body="#E18F69"
          head="#F3BE9C"
          pose={pose}
          motion={reduced ? "none" : pose === "work" ? "type" : motion}
        />
        <PaperBot
          x={520}
          y={505}
          scale={2.45}
          body="#667A80"
          head="#AEC4D3"
          pose={quiet ? "idle" : "work"}
          motion={reduced || quiet ? "none" : "walk"}
          carry={!quiet}
        />
        <PaperBot
          x={760}
          y={498}
          scale={2.3}
          body="#A5A383"
          head="#D9D7A8"
          pose={quiet ? "idle" : pose === "done" ? "done" : "wave"}
          motion={reduced || quiet ? "none" : "sway"}
        />
        {needsYou && (
          <g>
            <path d="M70 118 h170 a16 16 0 0 1 16 16 v36 a16 16 0 0 1 -16 16 h-90 l-16 18 v-18 h-64 a16 16 0 0 1 -16 -16 v-36 a16 16 0 0 1 16 -16 z" fill="#EFE0CE" stroke="#EBD9C4" />
            <rect x="88" y="132" width="52" height="28" rx="14" fill="#EEAF87" />
            <rect x="148" y="132" width="52" height="28" rx="14" fill="#D8CBD0" />
            <text x="114" y="151" textAnchor="middle" fill="#3A2A22" fontSize="14" fontFamily="Outfit, sans-serif">
              Yes
            </text>
            <text x="174" y="151" textAnchor="middle" fill="#3A2A22" fontSize="14" fontFamily="Outfit, sans-serif">
              No
            </text>
          </g>
        )}
      </g>

      <Fibres />
    </g>
  );
}
