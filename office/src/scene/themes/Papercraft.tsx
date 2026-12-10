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

function Face({ pose }: { pose: Pose }) {
  if (pose === "idle") {
    return (
      <g fill="none" stroke="#F4E2C6" strokeWidth="2.2" strokeLinecap="round">
        <path d="M-12 -78 q6 5 12 0" />
        <path d="M6 -78 q6 5 12 0" />
        <path d="M-6 -68 q6 4 12 0" />
      </g>
    );
  }
  if (pose === "done") {
    return (
      <g fill="none" stroke="#F4E2C6" strokeWidth="2.2" strokeLinecap="round">
        <path d="M-14 -80 q6 -6 12 0" />
        <path d="M4 -80 q6 -6 12 0" />
        <path d="M-8 -66 q8 7 16 0" />
      </g>
    );
  }
  return (
    <g fill="#F4E2C6">
      <ellipse cx="-8" cy="-78" rx="3.2" ry={pose === "work" ? 4.2 : 3.4} />
      <ellipse cx="10" cy="-78" rx="3.2" ry={pose === "work" ? 4.2 : 3.4} />
      <path d="M-6 -68 q6 4 12 0" fill="none" stroke="#F4E2C6" strokeWidth="2" strokeLinecap="round" />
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
}: {
  x: number;
  y: number;
  scale: number;
  body: string;
  head: string;
  pose: Pose;
  motion: "sway" | "type" | "walk" | "none";
  carry?: boolean;
}) {
  const glow = pose === "wave" ? "#FFC56A" : pose === "done" ? "#A8C48E" : "";
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse cx="0" cy="2" rx="32" ry="8" fill="#6B4A33" opacity="0.16" />
      {glow && <ellipse cx="0" cy="-8" rx="40" ry="16" fill={glow} opacity="0.55" />}
      <g className={motion === "none" ? undefined : motion === "walk" ? "paper-walk" : "paper-sway"}>
        <rect x="-34" y="-112" width="68" height="112" rx="24" fill="#E8D6C0" />
        <rect x="-2.2" y="-122" width="4.4" height="14" rx="2" fill={body} />
        <circle cx="0" cy="-124" r="5.5" fill={head} stroke={body} strokeWidth="1.5" />
        <rect x="-18" y="-30" width="12" height="26" rx="6" fill={body} />
        <rect x="6" y="-30" width="12" height="26" rx="6" fill={body} />
        <ellipse cx="-12" cy="-4" rx="9" ry="5" fill={body} />
        <ellipse cx="12" cy="-4" rx="9" ry="5" fill={body} />
        <path d="M-28 -68 C-32 -28 -22 -22 0 -22 C22 -22 32 -28 28 -68 Z" fill={body} />
        <rect x="-14" y="-54" width="28" height="22" rx="6" fill={head} />
        <circle cx="0" cy="-43" r="3.2" fill={body} />
        <g className={motion === "type" ? "paper-type" : undefined}>
          {pose === "wave" || pose === "done" ? (
            <path d="M16 -58 C28 -78 36 -88 34 -70" fill="none" stroke={body} strokeWidth="8" strokeLinecap="round" />
          ) : (
            <path d="M18 -52 C30 -40 34 -28 26 -22" fill="none" stroke={body} strokeWidth="8" strokeLinecap="round" />
          )}
          {pose === "done" ? (
            <path d="M-16 -58 C-30 -80 -38 -88 -32 -68" fill="none" stroke={body} strokeWidth="8" strokeLinecap="round" />
          ) : (
            <path d="M-18 -52 C-30 -40 -34 -28 -26 -22" fill="none" stroke={body} strokeWidth="8" strokeLinecap="round" />
          )}
        </g>
        {carry && (
          <g transform="translate(16 -34)">
            <path d="M0 6 h26 v16 h-26 z" fill="#F7E7D5" stroke="#EBD9C4" />
            <path d="M0 6 l13 8 l13 -8" fill="none" stroke="#EBD9C4" strokeWidth="1.4" />
          </g>
        )}
        {pose === "done" && (
          <g transform="translate(28 -78)">
            <rect width="16" height="18" rx="2" fill="#F7E7D5" stroke="#EBD9C4" />
            <path d="M3 9 l3 3 l6 -7" fill="none" stroke="#6B4A33" strokeWidth="1.6" />
          </g>
        )}
        <rect x="-30" y="-108" width="60" height="44" rx="16" fill={head} stroke="#EBD9C4" />
        <circle cx="-30" cy="-86" r="7" fill={head} stroke={body} strokeWidth="1.4" />
        <circle cx="30" cy="-86" r="7" fill={head} stroke={body} strokeWidth="1.4" />
        <rect x="-21" y="-98" width="42" height="24" rx="8" fill="#4B585F" />
        <Face pose={pose} />
      </g>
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
