import { Agent, MiniScreen, botLook } from "../parts";
import type { SceneProps } from "../present";

const LEAVES = [
  [80, 40, 70, 36, -8],
  [160, 20, 90, 40, 6],
  [260, 70, 60, 30, -4],
  [760, 30, 100, 46, 8],
  [880, 80, 80, 34, -6],
  [120, 120, 50, 24, 10],
  [900, 150, 60, 28, -10],
];

export function Treehouse({ activity, appearance }: SceneProps) {
  const sleep = activity === "sleeping";
  const look = botLook(appearance, { suit: "#2f6b45", ink: "#1d2a18" });
  return (
    <g>
      <rect width="1000" height="640" fill="#143024" />
      <rect width="1000" height="220" fill="#8fd0bf" opacity="0.35" />
      <circle cx="180" cy="70" r="28" fill="#fff4cc" opacity={sleep ? 0.25 : 0.85} />
      {LEAVES.map(([x, y, rx, ry, rot], i) => (
        <ellipse
          key={i}
          className="leaf"
          cx={x}
          cy={y}
          rx={rx}
          ry={ry}
          fill={i % 2 ? "#2f7a3e" : "#67b85a"}
          transform={`rotate(${rot} ${x} ${y})`}
          style={{ animationDelay: `${i * 0.3}s` }}
        />
      ))}
      <path d="M40 180 C 180 240, 80 400, 120 640" fill="none" stroke="#6b3e22" strokeWidth="28" />
      <path d="M960 140 C 820 220, 900 420, 860 640" fill="none" stroke="#5a341c" strokeWidth="24" />
      <path d="M0 430 C 200 390, 400 470, 600 420 C 780 384, 900 450, 1000 410 V640 H0 Z" fill="#204232" />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <rect key={i} x={80 + i * 120} y={470} width="108" height="16" rx="2" fill={i % 2 ? "#8a5a32" : "#a56b3d"} />
      ))}
      <rect x="230" y="430" width="360" height="18" rx="3" fill="#6b4428" />
      <MiniScreen x={250} y={330} w={150} h={92} activity={activity} frame="#3d2918" up="#245c32" down="#a33b32" paper="#f6f1e2" />
      <line x1="560" y1="250" x2="560" y2="430" stroke="#6b4428" strokeWidth="4" />
      <ellipse cx="560" cy="246" rx="22" ry="16" fill={sleep ? "#c4b48a" : "#ffd27a"} />
      <ellipse cx="700" cy="210" rx="16" ry="12" fill={sleep ? "#c4b48a" : "#ffbf66"} />
      <line x1="700" y1="222" x2="700" y2="430" stroke="#6b4428" strokeWidth="3" />
      <g className="bird" transform="translate(640 120)">
        <path d="M0 10 Q8 0 16 10" fill="none" stroke="#1c2a22" strokeWidth="2" />
        <path d="M16 10 Q24 0 32 10" fill="none" stroke="#1c2a22" strokeWidth="2" />
      </g>
      {[0, 1, 2, 3, 4].map((i) => (
        <circle
          key={i}
          className="firefly"
          cx={300 + i * 90}
          cy={180 + (i % 2) * 30}
          r="3"
          fill="#f6e7a1"
          style={{ animationDelay: `${i * 0.4}s` }}
        />
      ))}
      {sleep && <path d="M300 500 Q420 460 540 510" fill="none" stroke="#d7c4a2" strokeWidth="6" />}
      <Agent x={430} y={sleep ? 455 : 400} scale={1.35} activity={activity} {...look} />
    </g>
  );
}
