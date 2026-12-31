import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { adaptBotStatus, fallbackReason, parseBotStatus, type SeenBot } from "../adapters/botStatusV1";
import { adaptDeskDay } from "../adapters/legacyFeedV1";
import { createEngine, type Engine, type EngineSnapshot } from "../engine/engine";
import { clearAnswers, setAnswerUrl } from "../feed/answers";
import { loadFeed } from "../feed/loadFeed";
import { createMockClock, readMockBotStatus } from "../feed/mockBotStatus";
import { httpStatusSource, jsonStatusSource, startStatusPoll, type StatusSource } from "../feed/statusPoll";
import {
  BRIDGE_ANSWER_URL,
  BRIDGE_STATUS_URL,
  resolveStatusRequest,
  writeStatusQuery,
  type StatusKind,
} from "../feed/statusSource";
import { DAY_END, DAY_START } from "../feed/time";
import type { DeskDay } from "../feed/types";
import { readView } from "./hash";

export interface FeedStatus {
  kind: StatusKind;
  label: string;
  live: boolean;
  fallback: boolean;
  updatedAt: string | null;
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduced(query.matches);
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);
  return reduced;
}

export function useEngineSnapshot(engine: Engine): EngineSnapshot {
  const [snap, setSnap] = useState(() => engine.getSnapshot());
  useEffect(() => engine.subscribe(setSnap), [engine]);
  return snap;
}

function sampleLabel(fallback: boolean, reason?: string): string {
  if (!fallback) return "Sample day";
  return reason ? `Sample day · fallback (${reason})` : "Sample day · fallback";
}

function liveLabel(kind: StatusKind, updatedAt: string | null): string {
  const source = kind === "mock" ? "Live mock" : kind === "bridge" ? "Live bridge" : "Live feed";
  return updatedAt ? `${source} · updated` : source;
}

export function useDeskEngine(): {
  engine: Engine;
  snap: EngineSnapshot;
  day: DeskDay | null;
  error: string | null;
  feed: FeedStatus;
  setFeedKind: (kind: StatusKind) => void;
} {
  const engineRef = useRef<Engine | null>(null);
  if (!engineRef.current) {
    const view = readView();
    engineRef.current = createEngine({
      mode: view.mode,
      minute: view.minute,
      timeZone: "America/New_York",
      dayStart: DAY_START,
      dayEnd: DAY_END,
    });
  }
  const engine = engineRef.current;
  const snap = useEngineSnapshot(engine);
  const [day, setDay] = useState<DeskDay | null>(null);
  const [error, setError] = useState<string | null>(null);
  const initial = resolveStatusRequest(window.location.search, import.meta.env.VITE_STATUS_URL, import.meta.env.BASE_URL);
  const [kind, setKind] = useState<StatusKind>(initial.kind);
  const [url, setUrl] = useState(initial.url);
  const [answerUrl, setAnswer] = useState(initial.answerUrl);
  const [feed, setFeed] = useState<FeedStatus>({
    kind: initial.kind,
    label: initial.kind === "sample" ? "Sample day" : initial.kind === "mock" ? "Live mock" : initial.kind === "bridge" ? "Live bridge" : "Live feed",
    live: initial.kind !== "sample",
    fallback: false,
    updatedAt: null,
  });

  useEffect(() => {
    setAnswerUrl(answerUrl ?? import.meta.env.VITE_ANSWER_URL);
  }, [answerUrl]);

  useEffect(() => engine.start(), [engine]);

  const loadSample = useCallback(
    async (fallback: boolean, reason?: string) => {
      const loaded = await loadFeed();
      engine.load(adaptDeskDay(loaded), { replayDate: loaded.date, timeZone: loaded.timezone });
      setDay(loaded);
      setError(null);
      setFeed({
        kind: fallback ? kind : "sample",
        label: sampleLabel(fallback, reason),
        live: false,
        fallback,
        updatedAt: null,
      });
    },
    [engine, kind],
  );

  useEffect(() => {
    let cancel = false;
    const seen = new Map<string, SeenBot>();
    let primed = false;

    const applyDoc = (raw: unknown) => {
      const parsed = parseBotStatus(raw);
      if (!parsed.ok) throw new Error(parsed.error);
      engine.followLive();
      const events = adaptBotStatus(parsed.doc, {
        timeZone: "America/New_York",
        seen: primed ? undefined : seen,
        seqStart: 0,
        minute: engine.getSnapshot().minute,
      });
      if (!primed) {
        engine.load(events, { timeZone: "America/New_York" });
        engine.followLive();
        primed = true;
      } else {
        engine.replaceFeed(events, { timeZone: "America/New_York" });
        engine.followLive();
      }
      setDay(null);
      setError(null);
      setFeed({
        kind,
        label: liveLabel(kind, parsed.doc.updated),
        live: true,
        fallback: false,
        updatedAt: parsed.doc.updated,
      });
    };

    const runSample = () => {
      loadSample(false).catch((reason: unknown) => {
        if (!cancel) setError(reason instanceof Error ? reason.message : "Could not read the feed");
      });
    };

    if (kind === "sample") {
      setAnswerUrl(undefined);
      runSample();
      return () => {
        cancel = true;
      };
    }

    let fellBack = false;
    const fallback = (reason: unknown) => {
      if (cancel || fellBack) return;
      fellBack = true;
      const online = typeof navigator === "undefined" ? true : navigator.onLine;
      void loadSample(true, fallbackReason(reason, online)).catch((loadError: unknown) => {
        if (!cancel) setError(loadError instanceof Error ? loadError.message : "Could not read the feed");
      });
    };

    let source: StatusSource;
    if (kind === "mock") {
      clearAnswers();
      setAnswerUrl(undefined);
      const clock = createMockClock();
      source = jsonStatusSource("mock", () => readMockBotStatus(clock));
    } else if (kind === "bridge" || url) {
      const statusUrl = kind === "bridge" ? BRIDGE_STATUS_URL : url;
      if (!statusUrl) {
        runSample();
        return () => {
          cancel = true;
        };
      }
      setAnswerUrl(answerUrl ?? (kind === "bridge" ? BRIDGE_ANSWER_URL : undefined));
      source = httpStatusSource(kind === "bridge" ? "bridge" : "live", statusUrl);
    } else {
      runSample();
      return () => {
        cancel = true;
      };
    }

    const stop = startStatusPoll(source, {
      onDoc: (doc) => {
        if (cancel) return;
        try {
          applyDoc(doc);
        } catch (reason) {
          fallback(reason);
        }
      },
      onError: fallback,
    });

    return () => {
      cancel = true;
      stop();
    };
  }, [answerUrl, engine, kind, loadSample, url]);

  const setFeedKind = useCallback((next: StatusKind) => {
    if (next === "bridge") {
      setUrl(BRIDGE_STATUS_URL);
      setAnswer(BRIDGE_ANSWER_URL);
      writeStatusQuery("bridge", BRIDGE_STATUS_URL, BRIDGE_ANSWER_URL);
    } else if (next === "url") {
      writeStatusQuery("url", url, answerUrl);
    } else {
      setAnswer(undefined);
      writeStatusQuery(next);
    }
    setKind(next);
  }, [answerUrl, url]);

  return { engine, snap, day, error, feed, setFeedKind };
}

export function useFullscreen(ref: RefObject<HTMLElement | null>) {
  const [active, setActive] = useState(false);
  useEffect(() => {
    const doc = ref.current?.ownerDocument ?? document;
    const sync = () => setActive(doc.fullscreenElement === ref.current);
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !doc.fullscreenElement) return;
      void doc.exitFullscreen();
    };
    doc.addEventListener("fullscreenchange", sync);
    doc.addEventListener("keydown", onKey);
    return () => {
      doc.removeEventListener("fullscreenchange", sync);
      doc.removeEventListener("keydown", onKey);
    };
  }, [ref]);

  const toggle = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const doc = el.ownerDocument;
    if (doc.fullscreenElement) {
      void doc.exitFullscreen();
      return;
    }
    void el.requestFullscreen().catch(() => {
      /* The browser can refuse without a user gesture. The button remains. */
    });
  }, [ref]);

  return { active, toggle };
}

const CHROME = ".dock, .scrub, .picker, .drawer";

/**
 * Hide the dock a few seconds after Play, or while the screen is live / small.
 * A pointer resting on Play still counts as quiet once playback has started.
 * The question bubble is not chrome, so it stays up.
 */
export function useChromeIdle(
  ref: RefObject<HTMLElement | null>,
  enabled: boolean,
  playing = false,
  startHidden = false,
): boolean {
  const [idle, setIdle] = useState(startHidden);
  useEffect(() => {
    const root = ref.current;
    if (!enabled || !root) {
      setIdle(false);
      return;
    }
    const view = root.ownerDocument.defaultView ?? window;
    const doc = root.ownerDocument;
    let hovering = false;
    let timer = 0;
    const focusedInChrome = () => {
      const active = doc.activeElement;
      return active instanceof Element && active !== doc.body && Boolean(active.closest(CHROME));
    };
    const arm = () => {
      view.clearTimeout(timer);
      timer = view.setTimeout(() => {
        const hold = !playing && (hovering || focusedInChrome());
        if (hold) arm();
        else setIdle(true);
      }, 3200);
    };
    const wake = () => {
      setIdle(false);
      arm();
    };
    const onScene = (target: EventTarget | null) =>
      target instanceof Element &&
      Boolean(target.closest(".ask-bubble, .paper-ask, .orb-hit, .orb-sheet, .pill-need-btn, .glance, .strip"));
    const over = (event: Event) => {
      if (!(event instanceof PointerEvent)) return;
      const target = event.target;
      hovering = target instanceof Element && Boolean(target.closest(CHROME));
      const nearBottom = event.clientY >= view.innerHeight - 80;
      if (!hovering && !nearBottom) return;
      if (onScene(target) && !hovering) return;
      wake();
    };
    const down = (event: Event) => {
      if (onScene(event.target)) return;
      wake();
    };
    const focus = (event: Event) => {
      if (onScene(event.target)) return;
      wake();
    };
    if (startHidden) {
      setIdle(true);
      arm();
    } else {
      wake();
    }
    view.addEventListener("pointermove", over);
    view.addEventListener("pointerdown", down);
    const onKey = (event: Event) => {
      if (onScene(event.target) || onScene(doc.activeElement)) return;
      wake();
    };
    view.addEventListener("keydown", onKey);
    view.addEventListener("focusin", focus);
    return () => {
      view.clearTimeout(timer);
      view.removeEventListener("pointermove", over);
      view.removeEventListener("pointerdown", down);
      view.removeEventListener("keydown", onKey);
      view.removeEventListener("focusin", focus);
    };
  }, [enabled, playing, startHidden, ref]);
  return idle;
}
