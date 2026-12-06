import { minuteOfDay } from "./time";
import {
  BOT_STATES,
  HEADGEAR,
  SCENE_ACTIONS,
  SCENE_SCHEMA,
  type ActivityEvent,
  type BotAppearance,
  type BotRef,
  type BotStateName,
  type Choice,
  type DraftCard,
  type Headgear,
  type LevelCard,
  type NeedsHumanEvent,
  type ProjectRef,
  type ReplyEvent,
  type SceneAction,
  type SceneEvent,
  type ScenePayload,
} from "./types";

const STATE_SET = new Set<string>(BOT_STATES);
const ACTION_SET = new Set<string>(SCENE_ACTIONS);
const HEADGEAR_SET = new Set<string>(HEADGEAR);

/** Legacy activity words, and a few plain aliases, accepted as `action`. */
const ACTION_ALIASES: Record<string, SceneAction> = {
  sleeping: "sleep",
  reading: "read",
  drawing: "draw",
  watching: "watch",
  "break-check": "alert",
  break_check: "alert",
  scanning: "scan",
  grading: "grade",
  coding: "code",
  waiting: "wait",
  working: "work",
  offline: "sleep",
};

const LIMITS = {
  id: 200,
  title: 300,
  detail: 4000,
  question: 500,
  answer: 500,
  tag: 40,
  name: 80,
  label: 80,
  level: 80,
  choices: 8,
  list: 8,
};

export interface ParseContext {
  timeZone: string;
  seq: number;
  origin?: "feed" | "viewer";
}

export type ParseResult = { ok: true; event: SceneEvent } | { ok: false; error: string };

type Fail = { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function clip(value: string, max: number): string {
  const trimmed = value.trim();
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed;
}

function read(record: Record<string, unknown>, ...keys: string[]): unknown {
  for (const key of keys) {
    if (record[key] !== undefined) return record[key];
  }
  return undefined;
}

function optionalText(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = clip(value, max);
  return trimmed === "" ? undefined : trimmed;
}

function requiredText(value: unknown, max: number, label: string): string | Fail {
  if (typeof value !== "string" || value.trim() === "") {
    return { ok: false, error: `${label} must be a non-empty string` };
  }
  return clip(value, max);
}

function isError(value: unknown): value is Fail {
  return isRecord(value) && value.ok === false && typeof value.error === "string";
}

function parseBot(value: unknown): BotRef | Fail {
  if (!isRecord(value)) return { ok: false, error: "Event bot must be an object with an id" };
  const id = requiredText(value.id, LIMITS.id, "bot.id");
  if (isError(id)) return id;
  const appearance = parseAppearance(value.appearance);
  return {
    id,
    name: optionalText(value.name, LIMITS.name),
    role: optionalText(value.role, LIMITS.name),
    appearance,
  };
}

function parseAppearance(value: unknown): BotAppearance | undefined {
  if (!isRecord(value)) return undefined;
  const headgearRaw = optionalText(value.headgear, 20);
  const headgear = headgearRaw && HEADGEAR_SET.has(headgearRaw) ? (headgearRaw as Headgear) : undefined;
  const appearance: BotAppearance = {
    avatar: optionalText(value.avatar, LIMITS.name),
    suit: optionalText(value.suit, 40),
    skin: optionalText(value.skin, 40),
    ink: optionalText(value.ink, 40),
    headgear,
  };
  if (!appearance.avatar && !appearance.suit && !appearance.skin && !appearance.ink && !appearance.headgear) {
    return undefined;
  }
  return appearance;
}

function parseProject(value: unknown): ProjectRef | undefined {
  if (!isRecord(value)) return undefined;
  const id = optionalText(value.id, LIMITS.id);
  if (!id) return undefined;
  return { id, name: optionalText(value.name, LIMITS.name) };
}

function parseStringList(value: unknown, label: string): string[] | Fail {
  if (!Array.isArray(value)) return { ok: false, error: `${label} must be an array of strings` };
  const items: string[] = [];
  for (const item of value.slice(0, LIMITS.list)) {
    const text = requiredText(item, LIMITS.level, label);
    if (isError(text)) return text;
    items.push(text);
  }
  return items;
}

function parseLevels(value: unknown): LevelCard | undefined | Fail {
  if (value === undefined) return undefined;
  if (!isRecord(value)) return { ok: false, error: "levels must be an object" };
  const line = requiredText(value.line, LIMITS.level, "levels.line");
  if (isError(line)) return line;
  const up = parseStringList(value.up, "levels.up");
  if (isError(up)) return up;
  const down = parseStringList(value.down, "levels.down");
  if (isError(down)) return down;
  const invalidation = requiredText(value.invalidation, 200, "levels.invalidation");
  if (isError(invalidation)) return invalidation;
  return { line, up, down, invalidation };
}

function parseDraft(value: unknown): DraftCard | undefined | Fail {
  if (value === undefined) return undefined;
  if (!isRecord(value)) return { ok: false, error: "draft must be an object" };
  const kind = value.kind;
  if (kind !== "verbatim" && kind !== "snippet") {
    return { ok: false, error: "draft.kind must be verbatim or snippet" };
  }
  const source = requiredText(value.source, 200, "draft.source");
  if (isError(source)) return source;
  const text = requiredText(value.text, LIMITS.detail, "draft.text");
  if (isError(text)) return text;
  return { kind, source, text };
}

function parsePayload(value: unknown): ScenePayload | undefined | Fail {
  if (value === undefined) return undefined;
  if (!isRecord(value)) return { ok: false, error: "payload must be an object" };
  const levels = parseLevels(read(value, "levels"));
  if (isError(levels)) return levels;
  const draft = parseDraft(read(value, "draft"));
  if (isError(draft)) return draft;
  const kind = optionalText(value.kind, 40) ?? (levels && draft ? "levels-and-draft" : levels ? "levels" : draft ? "draft" : "note");
  if (!levels && !draft && kind === "note" && optionalText(value.kind, 40) === undefined) return undefined;
  return { kind, levels, draft };
}

function parseChoices(value: unknown): Choice[] | undefined | Fail {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) return { ok: false, error: "choices must be an array" };
  const choices: Choice[] = [];
  for (const item of value.slice(0, LIMITS.choices)) {
    if (!isRecord(item)) return { ok: false, error: "each choice needs an id and a label" };
    const id = requiredText(item.id, 40, "choice.id");
    if (isError(id)) return id;
    const label = requiredText(item.label, LIMITS.label, "choice.label");
    if (isError(label)) return label;
    choices.push({ id, label });
  }
  return choices.length > 0 ? choices : undefined;
}

function parseAction(value: unknown): { action: SceneAction; actionLabel?: string } | Fail {
  if (typeof value !== "string" || value.trim() === "") {
    return { ok: false, error: "Event action must be a non-empty string" };
  }
  const raw = value.trim();
  const key = raw.toLowerCase();
  if (ACTION_SET.has(key)) return { action: key as SceneAction };
  const alias = ACTION_ALIASES[key];
  if (alias) return { action: alias, actionLabel: key === alias ? undefined : clip(raw, LIMITS.label) };
  return { action: "work", actionLabel: clip(raw, LIMITS.label) };
}

function parseState(value: unknown): BotStateName | Fail {
  if (typeof value !== "string" || !STATE_SET.has(value)) {
    return { ok: false, error: "Event state must be idle, working, waiting, blocked, done, error, or offline" };
  }
  return value as BotStateName;
}

function parseWhen(
  record: Record<string, unknown>,
  timeZone: string,
): { ts: string; epoch: number; minute: number } | Fail {
  const ts = requiredText(record.ts, 40, "Event ts");
  if (isError(ts)) return ts;
  const epoch = Date.parse(ts);
  if (!Number.isFinite(epoch)) return { ok: false, error: "Event ts must be an ISO-8601 timestamp" };
  return { ts, epoch, minute: minuteOfDay(new Date(epoch), timeZone) };
}

function parseIntensity(value: unknown): number | undefined | Fail {
  if (value === undefined) return undefined;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return { ok: false, error: "intensity must be a number from 0 to 1" };
  }
  return Math.min(1, Math.max(0, value));
}

function parseTtl(record: Record<string, unknown>): number | undefined | Fail {
  const value = read(record, "ttl_s", "ttlS");
  if (value === undefined) return undefined;
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return { ok: false, error: "ttl_s must be a non-negative number of seconds" };
  }
  return value;
}

function parseReplySource(value: unknown): ReplyEvent["source"] | Fail {
  if (value === undefined) return undefined;
  if (value === "touch" || value === "voice" || value === "text") return value;
  return { ok: false, error: "reply source must be touch, voice, or text" };
}

function finishCommon(
  record: Record<string, unknown>,
  context: ParseContext,
  bot: BotRef,
): Pick<SceneEvent, "schema" | "id" | "ts" | "epoch" | "minute" | "seq" | "origin" | "bot"> | Fail {
  const id = requiredText(record.id, LIMITS.id, "Event id");
  if (isError(id)) return id;
  const when = parseWhen(record, context.timeZone);
  if (isError(when)) return when;
  return {
    schema: SCENE_SCHEMA,
    id,
    ts: when.ts,
    epoch: when.epoch,
    minute: when.minute,
    seq: context.seq,
    origin: context.origin ?? "feed",
    bot,
  };
}

function parseActivity(record: Record<string, unknown>, context: ParseContext, bot: BotRef): ParseResult {
  const common = finishCommon(record, context, bot);
  if (isError(common)) return common;
  const state = parseState(record.state);
  if (isError(state)) return state;
  const action = parseAction(record.action);
  if (isError(action)) return action;
  const title = requiredText(record.title, LIMITS.title, "Event title");
  if (isError(title)) return title;
  const payload = parsePayload(record.payload);
  if (isError(payload)) return payload;
  const intensity = parseIntensity(record.intensity);
  if (isError(intensity)) return intensity;
  const ttlS = parseTtl(record);
  if (isError(ttlS)) return ttlS;
  const explicitLabel = optionalText(read(record, "action_label", "actionLabel"), LIMITS.label);
  const needs = read(record, "needs_human", "needsHuman");
  const event: ActivityEvent = {
    ...common,
    kind: "activity",
    project: parseProject(record.project),
    state,
    action: action.action,
    actionLabel: explicitLabel ?? action.actionLabel,
    tag: optionalText(record.tag, LIMITS.tag),
    title,
    detail: optionalText(record.detail, LIMITS.detail),
    needsHuman: needs === true,
    intensity,
    payload,
    ttlS,
  };
  return { ok: true, event };
}

function parseNeedsHuman(record: Record<string, unknown>, context: ParseContext, bot: BotRef): ParseResult {
  const common = finishCommon(record, context, bot);
  if (isError(common)) return common;
  const question = requiredText(read(record, "question"), LIMITS.question, "question");
  if (isError(question)) return question;
  const choices = parseChoices(record.choices);
  if (isError(choices)) return choices;
  const payload = parsePayload(record.payload);
  if (isError(payload)) return payload;
  const ttlS = parseTtl(record);
  if (isError(ttlS)) return ttlS;
  const title = optionalText(record.title, LIMITS.title) ?? question;
  const event: NeedsHumanEvent = {
    ...common,
    kind: "needs_human",
    project: parseProject(record.project),
    tag: optionalText(record.tag, LIMITS.tag),
    title,
    detail: optionalText(record.detail, LIMITS.detail),
    question,
    choices,
    payload,
    ttlS,
  };
  return { ok: true, event };
}

function parseReply(record: Record<string, unknown>, context: ParseContext, bot: BotRef): ParseResult {
  const common = finishCommon(record, context, bot);
  if (isError(common)) return common;
  const inReplyTo = requiredText(read(record, "in_reply_to", "inReplyTo"), LIMITS.id, "in_reply_to");
  if (isError(inReplyTo)) return inReplyTo;
  const answer = requiredText(record.answer, LIMITS.answer, "answer");
  if (isError(answer)) return answer;
  const source = parseReplySource(record.source);
  if (isError(source)) return source;
  const event: ReplyEvent = {
    ...common,
    kind: "reply",
    inReplyTo,
    answer,
    choiceId: optionalText(read(record, "choice_id", "choiceId"), 40),
    source,
  };
  return { ok: true, event };
}

/**
 * Validate one scene-events.v1 object.
 * Bad input returns an error. It does not throw, so one bad message cannot blank the scene.
 * Fields this schema does not know are ignored.
 */
export function parseSceneEvent(raw: unknown, context: ParseContext): ParseResult {
  try {
    if (!isRecord(raw)) return { ok: false, error: "Event must be a JSON object" };
    const schema = raw.schema;
    if (schema !== undefined && schema !== SCENE_SCHEMA) {
      return { ok: false, error: "Event schema must be scene-events.v1" };
    }
    const bot = parseBot(raw.bot);
    if (isError(bot)) return bot;
    const kind = raw.kind === undefined ? "activity" : raw.kind;
    if (kind === "activity") return parseActivity(raw, context, bot);
    if (kind === "needs_human") return parseNeedsHuman(raw, context, bot);
    if (kind === "reply") return parseReply(raw, context, bot);
    return { ok: false, error: "Event kind must be activity, needs_human, or reply" };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not read the event" };
  }
}
