import { Agent, MiniScreen, botLook } from "../parts";
import type { SceneProps } from "../present";

/**
 * Generic science-fiction bridge. No franchise names, insignia, or lettering.
 */
const STARS = Array.from({ length: 56 }, (_, i) => ({
  x: (i * 97) % 860,
  y: (i * 53) % 300,
  r: (i % 3) * 0.45 + 0.6,
  delay: `${(i % 7) * 0.4}s`,
}));

export function Starship({ activity, tag, needsYou, appearance }: SceneProps) {
  const alert = activity === "break-check" || activity === "scanning";
  const quiet = activity === "sleeping" || activity === "idle";
  const status = needsYou ? "NEEDS YOU" : quiet ? "QUIET" : alert ? "WATCH" : "NOMINAL";
  const statusLabel = tag ? `${status} · ${tag}` : status;
  const light = needsYou || alert ? "#ffb020" : quiet ? "#35506a" : "#7dffa8";
  const look = botLook(appearance, { suit: "#243e5c", skin: "#d5e6f2", ink: "#0c1624", headgear: "hood" });
  return (
    <g>
      <rect width="1000" height="640" fill="#05070f" />
      <path d="M40 40 H960 V360 H40 Z" fill="#070b16" />
      <ellipse cx="500" cy="190" rx="430" ry="175" fill="#03060e" stroke="#9fd7ff" strokeOpacity="0.45" strokeWidth="3" />
      <g clipPath="url(#star-clip)">
        {STARS.map((star, i) => (
          <circle
            key={i}
            className="twinkle"
            cx={star.x + 70}
            cy={star.y + 40}
            r={star.r}
            fill="#f7fbff"
            opacity={quiet ? 0.35 : 0.9}
            style={{ animationDelay: star.delay }}
          />
        ))}
        <circle cx="690" cy="150" r="46" fill="#7eb8c9" />
        <ellipse cx="690" cy="150" rx="78" ry="12" fill="none" stroke="#d7c4a1" strokeWidth="4" transform="rotate(-18 690 150)" />
        <path d="M650 150 h80" stroke="#0d3a44" strokeWidth="6" opacity="0.35" />
      </g>
      <defs>
        <clipPath id="star-clip">
          <ellipse cx="500" cy="190" rx="424" ry="169" />
        </clipPath>
      </defs>
      <path d="M0 390 Q500 340 1000 390 V640 H0 Z" fill="#10192b" />
      <path d="M80 470 H920" stroke="#9fd7ff" strokeOpacity="0.25" />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <polygon
          key={i}
          points={`${120 + i * 110},560 ${146 + i * 110},560 ${154 + i * 110},584 ${136 + i * 110},600 ${112 + i * 110},584`}
          fill="#16304a"
          stroke="#9fd7ff"
          strokeOpacity="0.45"
        />
      ))}
      <MiniScreen x={150} y={400} w={160} h={96} activity={activity} frame="#0c1628" up="#9fd7ff" down="#ffb020" paper="#05070f" />
      <MiniScreen x={690} y={400} w={160} h={96} activity={activity} frame="#0c1628" up="#9fd7ff" down="#ffb020" paper="#05070f" />
      <circle cx="760" cy="522" r="8" fill={light} />
      <text x="776" y="526" fill="#9fd7ff" fontSize="13" fontFamily="ui-monospace, monospace">
        {statusLabel}
      </text>
      <Agent x={500} y={455} scale={1.15} activity={activity} {...look} />
    </g>
  );
}
