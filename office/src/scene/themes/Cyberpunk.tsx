import { Agent, MiniScreen, botLook } from "../parts";
import type { SceneProps } from "../present";

const TOWERS: Array<[number, number, number, number]> = [
  [20, 150, 70, 250],
  [100, 70, 86, 330],
  [196, 120, 60, 280],
  [268, 40, 110, 360],
  [700, 90, 80, 310],
  [790, 30, 70, 370],
  [870, 130, 100, 270],
];

export function Cyberpunk({ activity, appearance }: SceneProps) {
  const awake = activity !== "sleeping";
  const look = botLook(appearance, { suit: "#241038", skin: "#d7fff6", ink: "#14081c", headgear: "visor" });
  return (
    <g>
      <rect width="1000" height="640" fill="#070014" />
      <rect width="1000" height="420" fill="#140022" />
      <ellipse cx="760" cy="90" rx="90" ry="28" fill="#ff2bd6" opacity={awake ? 0.35 : 0.12} />
      {TOWERS.map(([x, y, w, h]) => (
        <g key={`${x}-${y}`}>
          <rect x={x} y={y} width={w} height={h} fill="#12041f" stroke="#3dfff2" strokeOpacity="0.35" />
          {Array.from({ length: Math.floor(h / 28) }, (_, row) =>
            Array.from({ length: Math.floor(w / 22) }, (_, col) =>
              (row + col) % 2 === 0 ? (
                <rect
                  key={`${row}-${col}`}
                  x={x + 8 + col * 22}
                  y={y + 10 + row * 28}
                  width="8"
                  height="10"
                  fill={(row + col) % 4 === 0 ? "#ff2bd6" : "#3dfff2"}
                  opacity={awake ? 0.8 : 0.22}
                />
              ) : null,
            ),
          )}
        </g>
      ))}
      <polygon points="0,400 1000,400 1000,640 0,640" fill="#0a0012" />
      <polygon points="40,470 960,470 1000,640 0,640" fill="#160018" />
      <ellipse className="hologram" cx="500" cy="300" rx="120" ry="36" fill="none" stroke="#ff2bd6" strokeWidth="2" opacity="0.7" />
      <ellipse className="hologram" cx="500" cy="300" rx="78" ry="22" fill="none" stroke="#3dfff2" strokeWidth="1.5" />
      <Agent x={470} y={378} scale={1.2} activity={activity} {...look} />
      <MiniScreen x={250} y={430} w={180} h={100} activity={activity} frame="#2a0638" up="#3dfff2" down="#ff2bd6" paper="#070014" />
      <MiniScreen x={560} y={442} w={150} h={88} activity={activity} frame="#2a0638" up="#3dfff2" down="#ff2bd6" paper="#070014" />
      <line x1="180" y1="530" x2="180" y2="450" stroke="#3dfff2" strokeWidth="3" opacity={awake ? 0.8 : 0.25} />
      <circle cx="180" cy="444" r="8" fill={awake ? "#ff2bd6" : "#4a2048"} />
    </g>
  );
}
