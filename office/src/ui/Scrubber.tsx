import type { DeskEvent } from "../feed/types";
import { DAY_END, DAY_START, formatEt } from "../feed/time";

const SPEEDS = [
  { id: "steady", label: "Steady", value: 30 },
  { id: "quick", label: "Quick", value: 90 },
];

export function Scrubber({
  minute,
  playing,
  live,
  speed,
  fullscreen,
  events,
  onMinute,
  onToggle,
  onReplay,
  onSpeed,
  onLive,
  onFullscreen,
  onPopout,
}: {
  minute: number;
  playing: boolean;
  live: boolean;
  speed: number;
  fullscreen: boolean;
  events: DeskEvent[];
  onMinute: (minute: number) => void;
  onToggle: () => void;
  onReplay: () => void;
  onSpeed: (speed: number) => void;
  onLive: () => void;
  onFullscreen: () => void;
  onPopout: () => void;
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
        <button type="button" className="ghost" aria-pressed={live} onClick={onLive}>
          Live
        </button>
        <button type="button" className="ghost" aria-pressed={fullscreen} onClick={onFullscreen}>
          {fullscreen ? "Exit full screen" : "Full screen"}
        </button>
        <button type="button" className="ghost" onClick={onPopout}>
          Pop out
        </button>
        <p className="clock">{live ? `Live · ${formatEt(minute)}` : formatEt(minute)}</p>
      </div>
      <div className="track">
        <input
          type="range"
          min={DAY_START}
          max={DAY_END}
          step={1}
          value={Math.min(DAY_END, Math.max(DAY_START, Math.round(minute)))}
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
      <p className="hint">
        Space plays. Arrow keys move five minutes. Keys 1 through 6 switch scenes. F toggles full screen. Esc leaves
        it. Live follows the clock and loops this sample day.
      </p>
    </section>
  );
}
