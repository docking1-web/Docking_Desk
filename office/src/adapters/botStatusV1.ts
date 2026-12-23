import { formatIso, minuteOfDay } from "../engine/time";
import {
  SCENE_SCHEMA,
  type BotStateName,
  type Choice,
  type SceneAction,
  type SceneEvent,
} from "../engine/types";

export const BOT_STATUS_SCHEMA = "bot-status.v1" as const;
export const BOT_ANSWER_SCHEMA = "bot-answer.v1" as const;

export const STATUS_STATES = ["idle", "working", "waiting", "done", "error"] as const;
export type StatusState = (typeof STATUS_STATES)[number];

export const FRESH_MS = 90_000;
export const OFFLINE_MS = 15 * 60_000;

const STATE_SET = new Set<string>(STATUS_STATES);

export interface StatusQuestion {
  id: string;
  text: string;
  options: Choice[];
}

export interface StatusBot {
  id: string;
  name?: string;
  look?: string;
  project?: string;
  state: StatusState;
  activity?: string;
  progress?: number;
  question?: StatusQuestion;
  started?: string;
  updated?: string;
}

export interface BotStatusDoc {
  schema: typeof BOT_STATUS_SCHEMA;
  updated: string;
  bots: StatusBot[];
}

export interface BotAnswer {
  schema: typeof BOT_ANSWER_SCHEMA;
  questionId: string;
  botId: string;
  choiceId?: string;
  answer: string;
  source: "touch" | "voice" | "text";
  at: string;
}

export interface SeenBot {
  updated: string;
  questionId: string;
}

export interface AdaptOptions {
  now?: Date;
  timeZone?: string;
  seqStart?: number;
  seen?: Map<string, SeenBot>;
  /** Live snapshots should use the dashboard clock so a new row is not held until the next minute. */
  minute?: number;
}

export type ParseStatusResult = { ok: true; doc: BotStatusDoc } | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed;
}

function parseQuestion(value: unknown): StatusQuestion | undefined {
  if (!isRecord(value)) return undefined;
  const id = text(value.id, 200);
  const question = text(value.text, 500);
  if (!id || !question || !Array.isArray(value.options)) return undefined;
  const options: Choice[] = [];
  for (const item of value.options.slice(0, 8)) {
    if (!isRecord(item)) continue;
    const optionId = text(item.id, 40);
    const label = text(item.label, 80);
    if (optionId && label) options.push({ id: optionId, label });
  }
  if (options.length === 0) return undefined;
  return { id, text: question, options };
}

function parseBot(value: unknown, index: number): StatusBot | string {
  if (!isRecord(value)) return `bots[${index}] must be an object`;
  const id = text(value.id, 200);
  if (!id) return `bots[${index}].id must be a non-empty string`;
  const state = value.state;
  if (typeof state !== "string" || !STATE_SET.has(state)) {
    return `bots[${index}].state must be idle, working, waiting, done, or error`;
  }
  const progress = value.progress;
  if (progress !== undefined && (typeof progress !== "number" || !Number.isFinite(progress))) {
    return `bots[${index}].progress must be a number from 0 to 1`;
  }
  return {
    id,
    name: text(value.name, 80),
    look: text(value.look, 80),
    project: text(value.project, 80),
    state: state as StatusState,
    activity: text(value.activity, 300),
    progress: typeof progress === "number" ? Math.min(1, Math.max(0, progress)) : undefined,
    question: parseQuestion(value.question),
    started: text(value.started, 40),
    updated: text(value.updated, 40),
  };
}

/** Reject a document that is not bot-status.v1. Unknown fields are ignored. */
export function parseBotStatus(raw: unknown): ParseStatusResult {
  if (!isRecord(raw)) return { ok: false, error: "Status feed must be a JSON object" };
  if (raw.schema !== BOT_STATUS_SCHEMA) return { ok: false, error: "Status schema must be bot-status.v1" };
  const updated = text(raw.updated, 40);
  if (!updated || !Number.isFinite(Date.parse(updated))) {
    return { ok: false, error: "Status updated must be an ISO-8601 timestamp" };
  }
  if (!Array.isArray(raw.bots) || raw.bots.length === 0) {
    return { ok: false, error: "Status feed needs at least one bot" };
  }
  const bots: StatusBot[] = [];
  for (let i = 0; i < raw.bots.length; i++) {
    const bot = parseBot(raw.bots[i], i);
    if (typeof bot === "string") return { ok: false, error: bot };
    bots.push(bot);
  }
  return { ok: true, doc: { schema: BOT_STATUS_SCHEMA, updated, bots } };
}

export type Freshness = "fresh" | "stale" | "offline";

export function freshnessOf(updated: string | undefined, now: Date): Freshness {
  if (!updated) return "offline";
  const epoch = Date.parse(updated);
  if (!Number.isFinite(epoch)) return "offline";
  const age = now.getTime() - epoch;
  if (age > OFFLINE_MS) return "offline";
  if (age > FRESH_MS) return "stale";
  return "fresh";
}

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "project";
}

function actionFor(state: BotStateName): SceneAction {
  if (state === "idle" || state === "offline") return "idle";
  if (state === "waiting") return "wait";
  if (state === "done") return "idle";
  if (state === "error") return "alert";
  return "work";
}

function engineState(state: StatusState, freshness: Freshness, waiting: boolean): BotStateName {
  if (freshness === "offline") return waiting ? "waiting" : "offline";
  if (freshness === "stale" && !waiting) return "idle";
  if (state === "done") return "done";
  return state;
}

function titleFor(bot: StatusBot, freshness: Freshness, waiting: boolean): string {
  if (freshness === "offline") return "Offline";
  if (freshness === "stale" && !waiting) {
    const seen = bot.updated ?? "";
    return seen ? `Last seen ${seen}` : "Last seen earlier";
  }
  return bot.activity || bot.project || bot.name || bot.id;
}

/**
 * bot-status.v1 snapshot → scene-events.v1.
 * Unchanged bots (same updated and question id) are skipped.
 * A waiting question stays even when the row is stale.
 */
export function adaptBotStatus(doc: BotStatusDoc, options: AdaptOptions = {}): SceneEvent[] {
  const now = options.now ?? new Date();
  const timeZone = options.timeZone ?? "America/New_York";
  const seen = options.seen;
  let seq = options.seqStart ?? 0;
  const events: SceneEvent[] = [];
  const ordered = [...doc.bots].sort((a, b) => Number(a.state === "waiting") - Number(b.state === "waiting"));

  for (const bot of ordered) {
    const updated = bot.updated ?? doc.updated;
    const questionId = bot.question?.id ?? "";
    const previous = seen?.get(bot.id);
    if (previous && previous.updated === updated && previous.questionId === questionId) continue;
    seen?.set(bot.id, { updated, questionId });

    const stamp = Date.parse(updated);
    const epoch = Number.isFinite(stamp) ? stamp : now.getTime();
    const ts = Number.isFinite(stamp) ? updated : formatIso(now.getTime(), timeZone);
    const minute = options.minute ?? minuteOfDay(new Date(epoch), timeZone);
    const freshness = freshnessOf(updated, now);
    const waiting = bot.state === "waiting" && Boolean(bot.question);
    const state = engineState(bot.state, freshness, waiting);
    const title = titleFor(bot, freshness, waiting);
    const project = bot.project ? { id: slug(bot.project), name: bot.project } : undefined;
    const appearance = bot.look ? { avatar: bot.look } : undefined;

    events.push({
      schema: SCENE_SCHEMA,
      kind: "activity",
      id: `status:${bot.id}:${updated}:activity`,
      ts,
      epoch,
      minute,
      seq: seq++,
      origin: "feed",
      bot: { id: bot.id, name: bot.name, appearance },
      project,
      state,
      action: actionFor(state),
      tag: bot.project,
      title,
      detail: bot.activity,
      needsHuman: waiting,
      intensity: bot.progress,
    });

    if (!waiting || !bot.question) continue;
    events.push({
      schema: SCENE_SCHEMA,
      kind: "needs_human",
      id: bot.question.id,
      ts,
      epoch,
      minute,
      seq: seq++,
      origin: "feed",
      bot: { id: bot.id, name: bot.name, appearance },
      project,
      tag: bot.project,
      title,
      detail: bot.activity,
      question: bot.question.text,
      choices: bot.question.options,
    });
  }
  return events;
}

export function fallbackReason(error: unknown, online = true): string {
  if (!online) return "offline";
  if (error instanceof Error && error.message) return error.message;
  return "status feed unavailable";
}
