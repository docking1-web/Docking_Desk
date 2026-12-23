import { minuteOfDay } from "./time";

export type ClockMode = "live" | "replay";

export interface ClockState {
  mode: ClockMode;
  /** Minute of day in the clock's time zone. Fractional while a replay is playing. */
  minute: number;
  playing: boolean;
  /** Desk minutes advanced per real second while a replay is playing. */
  speed: number;
}

export interface ClockOptions {
  timeZone?: string;
  dayStart?: number;
  dayEnd?: number;
  mode?: ClockMode;
  minute?: number;
  speed?: number;
  now?: () => Date;
}

/**
 * One clock for two readings of the same day.
 * Live follows the real time of day in the desk's zone (the sample day then repeats every calendar day).
 * Replay is the scrubber: pause, seek, and play faster than real time, looping the desk hours.
 */
export function createClock(options: ClockOptions = {}) {
  let timeZone = options.timeZone ?? "America/New_York";
  const dayStart = options.dayStart ?? 4 * 60 + 30;
  const dayEnd = options.dayEnd ?? 21 * 60;
  const now = options.now ?? (() => new Date());
  const mode = options.mode ?? "replay";
  const state: ClockState = {
    mode,
    minute: mode === "live" ? minuteOfDay(now(), timeZone) : (options.minute ?? 8 * 60 + 40),
    playing: false,
    speed: options.speed ?? 30,
  };
  let lastFrame: number | null = null;
  let painted = 0;
  let carry = 0;

  function resetMotion() {
    lastFrame = null;
    carry = 0;
  }

  return {
    now,
    get dayStart() {
      return dayStart;
    },
    get dayEnd() {
      return dayEnd;
    },
    get timeZone() {
      return timeZone;
    },
    setTimeZone(next: string) {
      timeZone = next;
      if (state.mode === "live") state.minute = minuteOfDay(now(), timeZone);
    },
    getState(): ClockState {
      return { ...state };
    },
    /**
     * Advance a playing replay from a monotonic frame clock (performance.now).
     * Live mode ignores the frame clock and reads the wall clock.
     * Returns true when the minute the scene should show has changed.
     */
    tickAt(frameMs: number): boolean {
      if (state.mode === "live") {
        const minute = minuteOfDay(now(), timeZone);
        if (Math.floor(minute) === Math.floor(state.minute)) return false;
        state.minute = minute;
        return true;
      }
      if (!state.playing) {
        resetMotion();
        return false;
      }
      if (lastFrame === null) {
        lastFrame = frameMs;
        painted = frameMs;
        return false;
      }
      const dt = Math.min(0.1, (frameMs - lastFrame) / 1000);
      lastFrame = frameMs;
      carry += dt * state.speed;
      if (frameMs - painted < 100 || carry <= 0) return false;
      const step = carry;
      carry = 0;
      painted = frameMs;
      const next = state.minute + step;
      state.minute = next >= dayEnd ? dayStart : next;
      return true;
    },
    seek(minute: number) {
      if (!Number.isFinite(minute)) return;
      state.mode = "replay";
      state.playing = false;
      resetMotion();
      state.minute = Math.min(24 * 60, Math.max(0, minute));
    },
    play() {
      state.mode = "replay";
      state.playing = true;
      resetMotion();
    },
    pause() {
      state.playing = false;
      resetMotion();
    },
    togglePlay() {
      if (state.playing) this.pause();
      else this.play();
    },
    setSpeed(speed: number) {
      if (!Number.isFinite(speed) || speed <= 0) return;
      state.speed = speed;
    },
    followLive() {
      state.mode = "live";
      state.playing = false;
      resetMotion();
      state.minute = minuteOfDay(now(), timeZone);
    },
    replayFromStart() {
      state.mode = "replay";
      state.playing = true;
      resetMotion();
      state.minute = dayStart;
    },
  };
}

export type Clock = ReturnType<typeof createClock>;
