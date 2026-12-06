import type { BotAppearance, Headgear } from "../engine/types";
import type { Activity } from "../feed/types";

/**
 * Theme costume, with an optional per-bot override.
 * Only set fields replace the theme. An unknown avatar id is ignored here;
 * themes can map that id onto art later.
 */
export function botLook(
  appearance: BotAppearance | undefined,
  theme: { suit: string; skin?: string; ink?: string; headgear?: Headgear },
): { suit: string; skin?: string; ink?: string; headgear?: Headgear } {
  return {
    suit: appearance?.suit || theme.suit,
    skin: appearance?.skin || theme.skin,
    ink: appearance?.ink || theme.ink,
    headgear: appearance?.headgear || theme.headgear,
  };
}

export function signalDur(activity: Activity): string {
  switch (activity) {
    case "sleeping":
      return "16s";
    case "idle":
      return "11s";
    case "break-check":
      return "2.4s";
    case "scanning":
      return "3.2s";
    case "watching":
      return "4s";
    case "reading":
      return "5.5s";
    default:
      return "4.8s";
  }
}

/** Gear outline centered on 0,0 so CSS can spin it. */
export function gearPath(teeth: number, radius: number, tooth: number): string {
  const parts: string[] = [];
  for (let i = 0; i < teeth; i += 1) {
    const step = (Math.PI * 2) / teeth;
    const a0 = i * step - Math.PI / 2;
    const point = (angle: number, r: number) =>
      `${(Math.cos(angle) * r).toFixed(2)},${(Math.sin(angle) * r).toFixed(2)}`;
    parts.push(`${i === 0 ? "M" : "L"}${point(a0, radius)}`);
    parts.push(`L${point(a0 + step * 0.18, radius)}`);
    parts.push(`L${point(a0 + step * 0.38, radius + tooth)}`);
    parts.push(`L${point(a0 + step * 0.62, radius + tooth)}`);
  }
  parts.push("Z");
  return parts.join(" ");
}

export function Gear({
  cx,
  cy,
  teeth,
  radius,
  tooth,
  fill,
  reverse = false,
}: {
  cx: number;
  cy: number;
  teeth: number;
  radius: number;
  tooth: number;
  fill: string;
  reverse?: boolean;
}) {
  return (
    <g transform={`translate(${cx} ${cy})`}>
      <g className={reverse ? "gear ccw" : "gear"}>
        <path d={gearPath(teeth, radius, tooth)} fill={fill} />
        <circle r={radius * 0.28} fill="#1a120c" />
        <circle r={radius * 0.12} fill={fill} />
      </g>
    </g>
  );
}

const BARS = [12, 18, 14, 22, 19, 28, 24, 16, 26, 21, 30, 17];

export function MiniScreen({
  x,
  y,
  w,
  h,
  activity,
  frame,
  up,
  down,
  paper,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  activity: Activity;
  frame: string;
  up: string;
  down: string;
  paper: string;
}) {
  const quiet = activity === "sleeping" || activity === "idle";
  const drawing = activity === "drawing";
  const grading = activity === "grading";
  const watching =
    activity === "watching" || activity === "break-check" || activity === "scanning" || activity === "reading";
  const innerX = x + 8;
  const innerY = y + 10;
  const innerW = w - 16;
  const innerH = h - 20;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={7} fill={frame} />
      <rect x={innerX} y={innerY} width={innerW} height={innerH} rx={3} fill={paper} opacity={quiet ? 0.35 : 0.95} />
      {!quiet &&
        BARS.map((value, i) => {
          const bw = innerW / BARS.length - 3;
          const bh = (value / 34) * (innerH - 14);
          const bx = innerX + 4 + i * (bw + 3);
          const by = innerY + innerH - 6 - bh;
          return <rect key={i} x={bx} y={by} width={Math.max(2, bw)} height={bh} fill={i % 3 === 1 ? down : up} />;
        })}
      {drawing &&
        [0.32, 0.52, 0.7].map((p) => (
          <line
            key={p}
            x1={innerX + 6}
            x2={innerX + innerW - 6}
            y1={innerY + innerH * p}
            y2={innerY + innerH * p}
            stroke={up}
            strokeWidth={1.6}
            strokeDasharray="5 3"
          />
        ))}
      {watching && !drawing && (
        <line
          x1={innerX + 6}
          x2={innerX + innerW - 6}
          y1={innerY + innerH * 0.48}
          y2={innerY + innerH * 0.48}
          stroke={up}
          strokeWidth={1.2}
          strokeDasharray="2 3"
          opacity={0.8}
        />
      )}
      {grading && (
        <g>
          <circle cx={innerX + 12} cy={innerY + 11} r={3.2} fill={up} />
          <circle cx={innerX + 24} cy={innerY + 11} r={3.2} fill="none" stroke={down} strokeWidth={1.5} />
        </g>
      )}
    </g>
  );
}

export function Agent({
  x,
  y,
  scale = 1,
  activity,
  suit,
  skin = "#f3d2b0",
  ink = "#24180f",
  headgear = "none",
}: {
  x: number;
  y: number;
  scale?: number;
  activity: Activity;
  suit: string;
  skin?: string;
  ink?: string;
  headgear?: "none" | "visor" | "goggles" | "hood";
}) {
  const sleep = activity === "sleeping";
  const draw = activity === "drawing";
  const grade = activity === "grading";
  const watch = activity === "watching" || activity === "break-check" || activity === "scanning";
  const tilt = sleep ? 16 : draw ? 8 : 0;
  return (
    <g transform={`translate(${x} ${y}) scale(${scale}) rotate(${tilt})`} className={`agent act-${activity}`}>
      <ellipse cx="0" cy="86" rx="28" ry="6" fill="rgba(0,0,0,0.35)" />
      <path d="M-14 52 l-8 30" stroke={suit} strokeWidth="7" strokeLinecap="round" />
      <path d="M12 52 l10 30" stroke={suit} strokeWidth="7" strokeLinecap="round" />
      <path d="M-20 24 C-24 54 -8 58 0 58 C10 58 24 54 20 24 Z" fill={suit} />
      {draw ? (
        <g>
          <path d="M16 32 C30 36 42 34 52 28" stroke={suit} strokeWidth="6" fill="none" strokeLinecap="round" />
          <circle cx="54" cy="27" r="4.5" fill={skin} />
        </g>
      ) : grade ? (
        <g>
          <path d="M14 34 l18 6" stroke={suit} strokeWidth="6" strokeLinecap="round" />
          <rect x="30" y="30" width="18" height="14" rx="2" fill="#f6f1e4" stroke={ink} strokeWidth="1" />
        </g>
      ) : (
        <path d="M16 32 C26 44 24 54 14 52" stroke={suit} strokeWidth="6" fill="none" strokeLinecap="round" />
      )}
      <path d="M-16 34 C-28 46 -26 56 -14 52" stroke={suit} strokeWidth="6" fill="none" strokeLinecap="round" />
      <circle cx="0" cy="6" r="16" fill={headgear === "hood" ? suit : skin} />
      {headgear !== "hood" && <path d="M-13 0 Q0 -16 13 0 Q8 -6 0 -6 Q-8 -6 -13 0" fill={ink} />}
      {headgear === "hood" ? (
        <g>
          <path d="M-18 8 Q0 -18 18 8 V20 H-18 Z" fill={suit} />
          <rect x="-11" y="6" width="22" height="7" rx="2" fill="#9fd7ff" opacity="0.85" />
        </g>
      ) : sleep ? (
        <g stroke={ink} strokeWidth="1.5" fill="none" strokeLinecap="round">
          <path d="M-8 7 q2.5 2.4 5 0" />
          <path d="M3 7 q2.5 2.4 5 0" />
        </g>
      ) : (
        <g fill={ink}>
          <circle cx="-5.5" cy="7" r={watch ? 1.8 : 1.35} />
          <circle cx="5.5" cy="7" r={watch ? 1.8 : 1.35} />
        </g>
      )}
      {headgear === "visor" && <rect x="-13" y="4" width="26" height="7" rx="2" fill="#67fff3" opacity="0.8" />}
      {headgear === "goggles" && (
        <g fill="none" stroke="#8a4b22" strokeWidth="1.7">
          <circle cx="-6" cy="7" r="5" fill="#f6e2b8" />
          <circle cx="6" cy="7" r="5" fill="#f6e2b8" />
          <path d="M-1 7 h2" />
        </g>
      )}
    </g>
  );
}

export function Pulse({
  path,
  dur,
  color,
  reduced,
  begin = "0s",
}: {
  path: string;
  dur: string;
  color: string;
  reduced: boolean;
  begin?: string;
}) {
  if (reduced) return null;
  return (
    <circle r="4.5" fill={color}>
      <animateMotion dur={dur} begin={begin} repeatCount="indefinite" calcMode="linear">
        <mpath href={path} xlinkHref={path} />
      </animateMotion>
    </circle>
  );
}
