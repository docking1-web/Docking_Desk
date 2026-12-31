import type { NoteCard } from "../../engine/types";
import { Agent, MiniScreen, botLook } from "../parts";
import type { SceneProps } from "../present";

/** Shown only before the feed has sent a notes card. Matches the original board. */
const FALLBACK_BOARD: Array<[string, string]> = [
  ["LINE", "Notes"],
  ["UP", "Heading"],
  ["UP", "Caption"],
  ["DOWN", "Margin"],
  ["DOWN", "Sketch"],
];

function boardRows(notes?: NoteCard): Array<[string, string]> {
  if (!notes) return FALLBACK_BOARD;
  const rows: Array<[string, string]> = [["LINE", notes.line]];
  for (const value of notes.up) rows.push(["UP", value]);
  for (const value of notes.down) rows.push(["DOWN", value]);
  return rows.slice(0, 5);
}

export function WallStreet({ activity, tag, notes, notesTag, appearance }: SceneProps) {
  const awake = activity !== "sleeping";
  const rows = boardRows(notes);
  const header = notes ? `STUDIO BOARD · ${notesTag || tag || "Notes"}` : "STUDIO BOARD · Notes";
  const look = botLook(appearance, { suit: "#d7c4a1", ink: "#2a2118" });
  return (
    <g>
      <rect width="1000" height="640" fill="#07140f" />
      <rect width="1000" height="280" fill="#0c2419" />
      {[70, 210, 720, 860].map((x) => (
        <g key={x} opacity={awake ? 0.9 : 0.35}>
          <rect x={x} y="28" width="78" height="168" fill="#07140f" stroke="#d6b25e" strokeOpacity="0.4" />
          <path d={`M${x + 39} 28 v168 M${x} 112 h78`} stroke="#d6b25e" strokeOpacity="0.28" />
        </g>
      ))}
      <g opacity={awake ? 1 : 0.45}>
        <rect x="548" y="40" width="320" height="200" rx="8" fill="#06140e" stroke="#d6b25e" strokeOpacity="0.65" />
        <text x="568" y="68" fill="#d6b25e" fontSize="13" fontFamily="ui-monospace, monospace">
          {header}
        </text>
        {rows.map(([label, value], i) => (
          <g key={`${label}-${i}`}>
            <text x="572" y={100 + i * 26} fill="#93b3a0" fontSize="14" fontFamily="ui-monospace, monospace">
              {label}
            </text>
            <text x="840" y={100 + i * 26} fill="#e7f6ee" fontSize="16" textAnchor="end" fontFamily="ui-monospace, monospace">
              {value}
            </text>
          </g>
        ))}
      </g>
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i} opacity={0.28 + i * 0.04}>
          <rect x={150 + i * 140} y="292" width="100" height="7" rx="2" fill="#c4a574" />
          <rect x={176 + i * 140} y="268" width="40" height="24" rx="2" fill="#0e2c22" stroke="#1f6b4a" />
        </g>
      ))}
      <polygon points="0,360 1000,360 1000,640 0,640" fill="#0d261c" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <line key={i} x1={80 + i * 160} y1="360" x2={-40 + i * 200} y2="640" stroke="#1e4636" strokeWidth="2" />
      ))}
      <polygon points="40,500 860,500 940,640 0,640" fill="#3a2716" />
      <polygon points="40,500 860,500 840,518 60,518" fill="#6b4a2a" />
      <MiniScreen x={110} y={392} w={150} h={100} activity={activity} frame="#10281f" up="#7dffb3" down="#ff8d7a" paper="#07140f" />
      <MiniScreen x={272} y={378} w={170} h={114} activity={activity} frame="#10281f" up="#7dffb3" down="#ff8d7a" paper="#07140f" />
      <MiniScreen x={454} y={392} w={140} h={100} activity={activity} frame="#10281f" up="#7dffb3" down="#ff8d7a" paper="#07140f" />
      <line x1="800" y1="500" x2="800" y2="420" stroke="#d6b25e" strokeWidth="4" />
      <ellipse cx="800" cy="414" rx="34" ry="12" fill={awake ? "#f0d48a" : "#6d5a32"} />
      <ellipse cx="800" cy="460" rx="80" ry="28" fill={awake ? "rgba(255,214,120,0.18)" : "transparent"} />
      <rect x="620" y="528" width="110" height="16" rx="3" fill="#1a1612" />
      <rect x="646" y="542" width="10" height="42" fill="#1a1612" />
      <rect x="690" y="542" width="10" height="42" fill="#1a1612" />
      <Agent x={676} y={418} scale={1.32} activity={activity} {...look} />
    </g>
  );
}
