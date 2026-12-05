import type { DeskEvent } from "../feed/types";
import { DAY_END, DAY_START, formatEt } from "../feed/time";

const SPEEDS = [
  { id: "steady", label: "Steady", value: 30 },
  { id: "quick", label: "Quick", value: 90 },
];

export function Scrubber({
  minute,
  playing,
  speed,
  events,
  onMinute,
  onToggle,
  onReplay,
  onSpeed,
}: {
  minute: number;
  playing: boolean;
  speed: number;
  events: DeskEvent[];
  onMinute: (minute: number) => void;
  onToggle: () => void;
  onReplay: () => void;
  onSpeed: (speed: number) => void;
}) {
  const span = DAY_END - DAY_START;
  return (
    <section className="scrub" aria-label="Play the day">
      <div className="scrub-controls">
        <button type="button" className="play" onClick={onToggle} aria-pressed={playing}>
          {playing ? "Pause" : "Play the day"}
        </button>
        <button type="button" className="ghost" onClick={onReplay}>
          Replay from 4:30 AM
        </button>
        <div className="speeds" role="group" aria-label="Play speed">
          {SPEEDS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={speed === item.value}
              onClick={() => onSpeed(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <p className="clock">{formatEt(minute)}</p>
      </div>
      <div className="track">
        <input
          type="range"
          min={DAY_START}
          max={DAY_END}
          step={1}
          value={Math.round(minute)}
          aria-label="Time of day, Eastern"
          onChange={(event) => onMinute(Number(event.target.value))}
        />
        <div className="ticks" aria-hidden="true">
          {events.map((event) => (
            <span
              key={event.id}
              className={event.needsYou ? "tick needs" : "tick"}
              style={{ left: `${((event.minute - DAY_START) / span) * 100}%` }}
            />
          ))}
        </div>
      </div>
      <div className="hours">
        <span>4:30 AM</span>
        <span>9:30 open</span>
        <span>4 PM close</span>
        <span>9 PM</span>
      </div>
      <p className="hint">Space plays. Arrow keys move five minutes. Keys 1 through 6 switch scenes.</p>
    </section>
  );
}
