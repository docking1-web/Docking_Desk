import { createClock, type ClockMode, type ClockState } from "./clock";
import { parseSceneEvent } from "./parse";
import { projectWorld } from "./reduce";
import { formatIso, zonedLocalToEpoch } from "./time";
import { SCENE_SCHEMA, type SceneEvent, type World } from "./types";

export interface EngineOptions {
  timeZone?: string;
  dayStart?: number;
  dayEnd?: number;
  mode?: ClockMode;
  minute?: number;
  speed?: number;
  now?: () => Date;
  replayDate?: string;
}

export interface EngineSnapshot {
  world: World;
  minute: number;
  mode: ClockMode;
  playing: boolean;
  speed: number;
}

export type PushResult =
  | { ok: true; event: SceneEvent; duplicate: boolean }
  | { ok: false; error: string };

export interface AnswerInput {
  botId: string;
  /** A choice id from the open question, free text, or both. */
  choiceId?: string;
  answer?: string;
  source?: "touch" | "voice" | "text";
}

export interface LoadMeta {
  replayDate?: string;
  timeZone?: string;
}

/**
 * Framework-free scene engine.
 * `load` / `push` bring facts in. `answer` is the viewer's reply.
 * `subscribe` hears a new world whenever the clock or the log changes.
 * The sample day is a replay clock over stored events. Live mode is the same
 * reducer with the clock set to the real time of day.
 */
export function createEngine(options: EngineOptions = {}) {
  const clock = createClock(options);
  let replayDate = options.replayDate ?? "";
  let events: SceneEvent[] = [];
  const ids = new Set<string>();
  let seq = 0;
  let stopped = true;
  let motionPaused = false;
  let frameHost: Window | null = null;
  let frameId = 0;
  let loop: (() => void) | null = null;
  let motionQuery: MediaQueryList | null = null;
  const listeners = new Set<(snapshot: EngineSnapshot) => void>();

  function virtualEpoch(minute: number): number {
    if (!replayDate) return clock.now().getTime();
    return zonedLocalToEpoch(replayDate, minute, clock.timeZone);
  }

  function project(): World {
    const state = clock.getState();
    return projectWorld(events, { minute: state.minute, atEpoch: virtualEpoch(state.minute) });
  }

  function snapshotFrom(state: ClockState, world: World): EngineSnapshot {
    return {
      world,
      minute: state.minute,
      mode: state.mode,
      playing: state.playing,
      speed: state.speed,
    };
  }

  function emit() {
    const next = snapshotFrom(clock.getState(), project());
    for (const listener of listeners) listener(next);
  }

  function append(event: SceneEvent): PushResult {
    if (ids.has(event.id)) return { ok: true, event, duplicate: true };
    ids.add(event.id);
    seq = Math.max(seq, event.seq);
    events = [...events, event];
    emit();
    return { ok: true, event, duplicate: false };
  }

  function frameWindow(): Window | null {
    if (typeof requestAnimationFrame !== "function") return null;
    if (frameHost && !frameHost.closed) return frameHost;
    return window;
  }

  function reducedMotion(): boolean {
    if (typeof matchMedia !== "function") return false;
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function halted(): boolean {
    if (motionPaused || reducedMotion()) return true;
    if (typeof document !== "undefined" && (document.hidden || document.visibilityState === "hidden")) return true;
    return false;
  }

  function cancelFrame() {
    if (!frameId) return;
    frameWindow()?.cancelAnimationFrame(frameId);
    frameId = 0;
  }

  function schedule() {
    const host = frameWindow();
    if (!host || !loop || stopped || halted() || frameId) return;
    frameId = host.requestAnimationFrame(loop);
  }

  return {
    load(next: readonly SceneEvent[], meta?: LoadMeta) {
      if (meta?.timeZone) clock.setTimeZone(meta.timeZone);
      if (meta?.replayDate) replayDate = meta.replayDate;
      events = next.slice().sort((a, b) => a.seq - b.seq);
      ids.clear();
      for (const event of events) ids.add(event.id);
      seq = events.reduce((max, event) => Math.max(max, event.seq), 0);
      if (clock.getState().mode === "live") clock.followLive();
      emit();
    },

    /** Replace the live snapshot while keeping answers from this screen. */
    replaceFeed(next: readonly SceneEvent[], meta?: LoadMeta) {
      const replies = events.filter((event) => event.origin === "viewer");
      this.load([...next, ...replies], meta);
    },

    /** Ingest one event from a file, a poll, or a future relay. Never throws. */
    push(raw: unknown): PushResult {
      seq += 1;
      const parsed = parseSceneEvent(raw, { timeZone: clock.timeZone, seq, origin: "feed" });
      if (!parsed.ok) {
        seq -= 1;
        return parsed;
      }
      return append(parsed.event);
    },

    /**
     * The person at the screen answers the bot's open question.
     * Touch buttons pass a choice id. A later voice path can pass the words and source "voice".
     */
    answer(input: AnswerInput): PushResult {
      const bot = project().bots[input.botId];
      if (!bot?.ask) return { ok: false, error: "That bot is not waiting on a person" };
      const choice = input.choiceId ? bot.ask.choices?.find((item) => item.id === input.choiceId) : undefined;
      if (input.choiceId && !choice) return { ok: false, error: "That choice is not on the question" };
      const answer = (input.answer ?? choice?.label ?? "").trim();
      if (!answer) return { ok: false, error: "An answer needs text or a choice" };
      seq += 1;
      const parsed = parseSceneEvent(
        {
          schema: SCENE_SCHEMA,
          kind: "reply",
          id: `reply-${bot.ask.eventId}-${seq}`,
          ts: formatIso(clock.now().getTime(), clock.timeZone),
          bot: { id: bot.id, name: bot.name, role: bot.role, appearance: bot.appearance },
          in_reply_to: bot.ask.eventId,
          answer,
          choice_id: choice?.id,
          source: input.source ?? "touch",
        },
        { timeZone: clock.timeZone, seq, origin: "viewer" },
      );
      if (!parsed.ok) {
        seq -= 1;
        return parsed;
      }
      return append(parsed.event);
    },

    getWorld(): World {
      return project();
    },

    getSnapshot(): EngineSnapshot {
      return snapshotFrom(clock.getState(), project());
    },

    subscribe(listener: (snapshot: EngineSnapshot) => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    seek(minute: number) {
      clock.seek(minute);
      emit();
    },
    play() {
      clock.play();
      emit();
    },
    pause() {
      clock.pause();
      emit();
    },
    togglePlay() {
      clock.togglePlay();
      emit();
    },
    setSpeed(speed: number) {
      clock.setSpeed(speed);
      emit();
    },
    followLive() {
      clock.followLive();
      emit();
    },
    replayFromStart() {
      clock.replayFromStart();
      emit();
    },
    tickAt(frameMs: number) {
      if (clock.tickAt(frameMs)) emit();
    },

    /** Playback loop extracted from the demo page. Returns a stop function. */
    start(): () => void {
      if (!stopped) return () => {};
      if (typeof requestAnimationFrame !== "function") return () => {};
      stopped = false;
      loop = () => {
        frameId = 0;
        if (stopped || halted()) return;
        if (clock.tickAt(performance.now())) emit();
        schedule();
      };
      schedule();
      const onVisible = () => {
        if (stopped || !loop) return;
        if (halted()) {
          cancelFrame();
          return;
        }
        if (clock.tickAt(performance.now())) emit();
        schedule();
      };
      const onMotion = () => {
        if (stopped || !loop) return;
        if (halted()) cancelFrame();
        else schedule();
      };
      document.addEventListener("visibilitychange", onVisible);
      if (typeof matchMedia === "function") {
        motionQuery = matchMedia("(prefers-reduced-motion: reduce)");
        motionQuery.addEventListener("change", onMotion);
      }
      return () => {
        stopped = true;
        loop = null;
        cancelFrame();
        document.removeEventListener("visibilitychange", onVisible);
        motionQuery?.removeEventListener("change", onMotion);
        motionQuery = null;
      };
    },

    /**
     * Drive the clock from a Picture-in-Picture window when the main tab is in the background.
     * Pass null to return to the opener.
     */
    setFrameHost(next: Window | null) {
      const previous = frameHost && !frameHost.closed ? frameHost : typeof window === "undefined" ? null : window;
      frameHost = next && next.closed ? null : next;
      if (stopped || !loop) return;
      previous?.cancelAnimationFrame(frameId);
      frameId = 0;
      schedule();
    },

    /** Halt the playback rAF loop while the scene is paused. */
    setMotionPaused(next: boolean) {
      motionPaused = next;
      if (halted()) cancelFrame();
      else schedule();
    },
  };
}

export type Engine = ReturnType<typeof createEngine>;
