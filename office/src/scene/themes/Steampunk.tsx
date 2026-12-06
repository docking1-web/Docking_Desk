import type { Activity } from "../../feed/types";
import { Agent, Gear, MiniScreen, botLook } from "../parts";
import type { SceneProps } from "../present";

const NEEDLE: Record<Activity, number> = {
  sleeping: -55,
  idle: -30,
  reading: 8,
  drawing: 36,
  watching: 58,
  "break-check": 82,
  scanning: 68,
  grading: 42,
};

export function Steampunk({ activity, tag, appearance }: SceneProps) {
  const angle = NEEDLE[activity];
  const plotter = activity === "sleeping" ? "banked" : tag || "plotter";
  const look = botLook(appearance, { suit: "#6b4426", ink: "#2a1c10", headgear: "goggles" });
  return (
    <g>
      <rect width="1000" height="640" fill="#1a120b" />
      <rect x="24" y="24" width="952" height="592" rx="18" fill="none" stroke="#8a6236" strokeWidth="10" />
      {Array.from({ length: 16 }, (_, i) => (
        <circle key={`t-${i}`} cx={70 + (i % 8) * 120} cy={i < 8 ? 48 : 590} r="5" fill="#c47a45" />
      ))}
      <Gear cx={180} cy={170} teeth={14} radius={78} tooth={12} fill="#c47a45" />
      <path d="M40 430 H220 V470 H40" fill="none" stroke="#e6c27a" strokeWidth="10" strokeLinejoin="round" />
      <path d="M760 120 V300 H900" fill="none" stroke="#c47a45" strokeWidth="12" strokeLinecap="round" />
      <g transform="translate(780 360)">
        <circle r="58" fill="#2a2118" stroke="#e6c27a" strokeWidth="4" />
        {Array.from({ length: 10 }, (_, i) => {
          const a = -Math.PI * 0.85 + i * (Math.PI * 0.17);
          return (
            <line
              key={i}
              x1={Math.cos(a) * 40}
              y1={Math.sin(a) * 40}
              x2={Math.cos(a) * 50}
              y2={Math.sin(a) * 50}
              stroke="#f6edd9"
              strokeWidth="2"
            />
          );
        })}
        <line x1="0" y1="0" x2="36" y2="0" stroke="#ffb15a" strokeWidth="3" transform={`rotate(${angle})`} />
        <circle r="5" fill="#e6c27a" />
      </g>
      <rect x="300" y="250" width="200" height="140" rx="4" fill="#f3e6c8" stroke="#8a6236" strokeWidth="3" />
      {activity === "drawing" ? (
        <>
          <line x1="320" y1="300" x2="470" y2="300" stroke="#8a4b22" strokeWidth="2" />
          <line x1="320" y1="330" x2="450" y2="330" stroke="#8a4b22" strokeWidth="2" />
          <line x1="320" y1="360" x2="430" y2="360" stroke="#8a4b22" strokeWidth="2" />
          <line x1="470" y1="220" x2="430" y2="300" stroke="#5c3b22" strokeWidth="4" />
        </>
      ) : (
        <text x="400" y="325" textAnchor="middle" fill="#8a6236" fontSize="16" fontFamily="ui-monospace, monospace">
          {plotter}
        </text>
      )}
      <MiniScreen x={540} y={430} w={150} h={90} activity={activity} frame="#3a2a1c" up="#e6c27a" down="#c45a3a" paper="#1a120b" />
      {[0, 1, 2].map((i) => (
        <circle key={i} className="steam" cx={230 + i * 28} cy={150} r={8 + i} fill="#f6edd9" opacity="0.35" />
      ))}
      <rect x="360" y="500" width="220" height="16" rx="3" fill="#5c3b22" />
      <Agent x={400} y={392} scale={1.28} activity={activity} {...look} />
    </g>
  );
}
