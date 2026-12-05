import {
  ACTIVITIES,
  type Activity,
  type DeskDay,
  type DeskEvent,
  type DraftCard,
  type FeedSource,
  type LevelCard,
} from "./types";

const ACTIVITY_SET = new Set<string>(ACTIVITIES);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function asString(value: unknown, label: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`Feed ${label} must be a non-empty string`);
  }
  return value;
}

function parseLevels(value: unknown): LevelCard | undefined {
  if (value === undefined) return undefined;
  if (!isRecord(value)) throw new Error("Feed levels must be an object");
  const up = value.up;
  const down = value.down;
  if (!Array.isArray(up) || !Array.isArray(down)) {
    throw new Error("Feed levels need up and down arrays");
  }
  return {
    line: asString(value.line, "levels.line"),
    up: up.map((item, i) => asString(item, `levels.up[${i}]`)),
    down: down.map((item, i) => asString(item, `levels.down[${i}]`)),
    invalidation: asString(value.invalidation, "levels.invalidation"),
  };
}

function parseDraft(value: unknown): DraftCard | undefined {
  if (value === undefined) return undefined;
  if (!isRecord(value)) throw new Error("Feed draft must be an object");
  const kind = value.kind;
  if (kind !== "verbatim" && kind !== "snippet") {
    throw new Error("Feed draft.kind must be verbatim or snippet");
  }
  return {
    kind,
    source: asString(value.source, "draft.source"),
    text: asString(value.text, "draft.text"),
  };
}

function parseEvent(value: unknown, index: number): DeskEvent {
  if (!isRecord(value)) throw new Error(`Feed event ${index} must be an object`);
  const activity = value.activity;
  if (typeof activity !== "string" || !ACTIVITY_SET.has(activity)) {
    throw new Error(`Feed event ${index} has an unknown activity`);
  }
  const minute = value.minute;
  if (typeof minute !== "number" || !Number.isFinite(minute)) {
    throw new Error(`Feed event ${index} needs a minute`);
  }
  return {
    id: asString(value.id, `event ${index} id`),
    minute,
    activity: activity as Activity,
    title: asString(value.title, `event ${index} title`),
    detail: asString(value.detail, `event ${index} detail`),
    needsYou: Boolean(value.needsYou),
    tag: asString(value.tag, `event ${index} tag`),
    levels: parseLevels(value.levels),
    draft: parseDraft(value.draft),
  };
}

/** Reject a feed that does not match docking-desk.feed.v1. */
export function parseDeskDay(raw: unknown): DeskDay {
  if (!isRecord(raw)) throw new Error("Feed must be a JSON object");
  if (raw.schema !== "docking-desk.feed.v1") {
    throw new Error("Feed schema must be docking-desk.feed.v1");
  }
  if (!Array.isArray(raw.events) || raw.events.length === 0) {
    throw new Error("Feed needs at least one event");
  }
  const events = raw.events.map(parseEvent).sort((a, b) => a.minute - b.minute);
  return {
    schema: "docking-desk.feed.v1",
    date: asString(raw.date, "date"),
    timezone: asString(raw.timezone, "timezone"),
    title: asString(raw.title, "title"),
    source: asString(raw.source, "source"),
    note: asString(raw.note, "note"),
    events,
  };
}

export function httpFeed(id: string, url: string): FeedSource {
  return {
    id,
    async load() {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Feed request failed (${response.status})`);
      }
      return parseDeskDay(await response.json());
    },
  };
}

/**
 * Default source is the static sample day served next to the app.
 * Set VITE_FEED_URL to a document with the same schema to plug in a live feed.
 * The office only reads. It never posts, approves, or trades.
 */
export function resolveFeed(): FeedSource {
  const override = import.meta.env.VITE_FEED_URL;
  const url = override || `${import.meta.env.BASE_URL}data/sample-day.json`;
  return httpFeed(override ? "live" : "sample", url);
}

export async function loadFeed(): Promise<DeskDay> {
  return resolveFeed().load();
}
