import { Agent, Gear, Pulse, botLook, signalDur } from "../parts";
import type { SceneProps } from "../present";

/**
 * Cross-section of a machine: gears, pistons, and circuit synapses.
 * The current task rides the traces as a signal. No mystical imagery.
 */
export function MechanicalBrain({ activity, title, reduced, tag, levels, needsYou, appearance }: SceneProps) {
  const dur = signalDur(activity);
  const label = title.length > 32 ? `${title.slice(0, 31)}…` : title;
  const intake = tag || "SPX";
  const line = levels?.line || "BTC";
  const look = botLook(appearance, { suit: "#3a4048", skin: "#d7d2cc", ink: "#1a1e24", headgear: "hood" });
  const buses = [
    { id: "bus-in", d: "M90 210 C 180 200, 250 250, 360 290" },
    { id: "bus-mid", d: "M120 300 C 210 310, 280 340, 390 360" },
    { id: "bus-out", d: "M640 330 C 730 280, 800 250, 910 230" },
    { id: "bus-low", d: "M600 420 C 720 460, 800 450, 920 400" },
  ];
  return (
    <g>
      <rect width="1000" height="640" fill="#10080c" />
      <ellipse cx="500" cy="320" rx="470" ry="270" fill="#1a0e14" stroke="#8d939c" strokeWidth="8" />
      <ellipse cx="500" cy="320" rx="440" ry="246" fill="none" stroke="#5c4a42" strokeDasharray="6 8" />
      {Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2;
        return (
          <circle
            key={i}
            cx={500 + Math.cos(a) * 458}
            cy={320 + Math.sin(a) * 262}
            r="6"
            fill="#e0b15a"
          />
        );
      })}
      <text x="120" y="160" fill="#8d939c" fontSize="13" fontFamily="ui-monospace, monospace">
        INTAKE
      </text>
      <text x="150" y="188" fill="#5dffe1" fontSize="12" fontFamily="ui-monospace, monospace">
        {intake}
      </text>
      <text x="150" y="278" fill="#5dffe1" fontSize="12" fontFamily="ui-monospace, monospace">
        {line}
      </text>
      {buses.map((bus) => (
        <g key={bus.id}>
          <path d={bus.d} fill="none" stroke="#245e56" strokeWidth="7" opacity="0.45" />
          <path id={bus.id} d={bus.d} fill="none" stroke="#5dffe1" strokeWidth="1.6" />
          <Pulse path={`#${bus.id}`} dur={dur} color="#ff5d8f" reduced={reduced} />
          <Pulse path={`#${bus.id}`} dur={dur} color="#b388ff" reduced={reduced} begin="1.3s" />
        </g>
      ))}
      {!reduced && (
        <text fill="#e7fff8" fontSize="13" fontFamily="ui-monospace, monospace">
          <textPath href="#bus-out" startOffset="0%">
            <animate attributeName="startOffset" from="-10%" to="80%" dur={dur} repeatCount="indefinite" />
            {label}
          </textPath>
        </text>
      )}
      <Gear cx={470} cy={300} teeth={16} radius={78} tooth={12} fill="#e0b15a" />
      <Gear cx={360} cy={230} teeth={11} radius={48} tooth={9} fill="#c48a4a" reverse />
      <Gear cx={590} cy={390} teeth={12} radius={46} tooth={8} fill="#d7d2cc" reverse />
      {Array.from({ length: 5 }, (_, i) => (
        <g key={i} transform={`translate(${300 + i * 70} 455)`}>
          <rect x="-16" y="0" width="32" height="52" rx="4" fill="#2a3038" stroke="#8d939c" />
          <g className="piston" style={{ animationDelay: `${i * -0.18}s` }}>
            <rect x="-5" y="-34" width="10" height="40" fill="#e0b15a" />
            <rect x="-14" y="-8" width="28" height="16" rx="2" fill="#d7d2cc" />
          </g>
        </g>
      ))}
      <rect x="760" y="250" width="170" height="120" rx="8" fill="#140c12" stroke="#5dffe1" strokeOpacity="0.7" />
      <text x="775" y="276" fill="#8d939c" fontSize="12" fontFamily="ui-monospace, monospace">
        DRAFT
      </text>
      <text x="775" y="306" fill="#f3e6ea" fontSize="14" fontFamily="ui-monospace, monospace">
        {activity === "sleeping" ? "quiet" : activity}
      </text>
      <text x="775" y="334" fill="#5dffe1" fontSize="12" fontFamily="ui-monospace, monospace">
        {needsYou ? "needs you" : "signal in motion"}
      </text>
      <rect x="120" y="548" width="760" height="12" rx="3" fill="#3a4048" />
      <Agent x={500} y={470} scale={0.72} activity={activity} {...look} />
    </g>
  );
}
