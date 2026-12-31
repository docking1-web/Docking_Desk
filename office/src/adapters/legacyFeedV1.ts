import { formatIso, zonedLocalToEpoch } from "../engine/time";
import type {
  BotRef,
  BotStateName,
  Choice,
  ProjectRef,
  SceneAction,
  SceneEvent,
  ScenePayload,
} from "../engine/types";
import type { Activity, DeskDay, DeskEvent } from "../feed/types";

/**
 * The one bot in the bundled sample day.
 * `appearance.avatar` is only an id. Themes keep their own costumes until a picker exists.
 */
export const SAMPLE_BOT: BotRef = {
  id: "desk-bot",
  name: "Docking",
  role: "analyst",
  appearance: { avatar: "analyst" },
};

const ACTIVITY_MAP: Record<Activity, { state: BotStateName; action: SceneAction }> = {
  sleeping: { state: "offline", action: "sleep" },
  idle: { state: "idle", action: "idle" },
  reading: { state: "working", action: "read" },
  drawing: { state: "working", action: "draw" },
  watching: { state: "working", action: "watch" },
  "break-check": { state: "working", action: "alert" },
  scanning: { state: "working", action: "scan" },
  grading: { state: "working", action: "grade" },
};

const PROJECTS: Record<string, ProjectRef> = {
  Notes: { id: "notes", name: "Studio notes" },
  Docs: { id: "docs", name: "Docs plan" },
  Week: { id: "week", name: "Weekly review" },
  Inbox: { id: "inbox", name: "Inbox scan" },
  Layout: { id: "inbox", name: "Inbox scan" },
  Style: { id: "inbox", name: "Inbox scan" },
  Data: { id: "data", name: "Morning brief" },
  Desk: { id: "desk", name: "Desk" },
};

function projectForTag(tag: string): ProjectRef {
  return PROJECTS[tag] ?? { id: tag.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "desk", name: tag };
}

function payloadFor(event: DeskEvent): ScenePayload | undefined {
  if (!event.notes && !event.draft) return undefined;
  const notes = event.notes
    ? {
        line: event.notes.line,
        up: [...event.notes.up],
        down: [...event.notes.down],
        invalidation: event.notes.invalidation,
      }
    : undefined;
  const draft = event.draft ? { ...event.draft } : undefined;
  const kind = notes && draft ? "notes-and-draft" : notes ? "notes" : "draft";
  return { kind, notes, draft };
}

/** Pull a Yes/No line out of a sample draft. Otherwise the event title is the question. */
const YES_NO: Choice[] = [
  { id: "yes", label: "Yes" },
  { id: "no", label: "No" },
];

function questionFor(event: DeskEvent): { question: string; choices: Choice[] } {
  const lines = event.draft?.text.split("\n") ?? [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed.includes("?")) continue;
    const question = trimmed.replace(/\s*yes\s*\/\s*no\s*$/i, "").trim();
    return { question, choices: YES_NO };
  }
  return { question: event.title, choices: YES_NO };
}

/**
 * docking-desk.feed.v1 → scene-events.v1.
 * One sample row becomes an activity. When it needs a person, a needs_human event follows
 * at the same minute so the pose stays the sample's activity and the question is still there.
 */
export function adaptDeskDay(day: DeskDay, bot: BotRef = SAMPLE_BOT): SceneEvent[] {
  const events: SceneEvent[] = [];
  let seq = 0;
  for (const item of day.events) {
    const epoch = zonedLocalToEpoch(day.date, item.minute, day.timezone);
    const ts = formatIso(epoch, day.timezone);
    const mapped = ACTIVITY_MAP[item.activity];
    const project = projectForTag(item.tag);
    events.push({
      schema: "scene-events.v1",
      kind: "activity",
      id: item.id,
      ts,
      epoch,
      minute: item.minute,
      seq: seq++,
      origin: "feed",
      bot,
      project,
      state: item.needsYou ? "waiting" : mapped.state,
      action: mapped.action,
      tag: item.tag,
      title: item.title,
      detail: item.detail,
      needsHuman: item.needsYou,
      payload: payloadFor(item),
      sourceEventId: item.id,
    });
    if (!item.needsYou) continue;
    const ask = questionFor(item);
    events.push({
      schema: "scene-events.v1",
      kind: "needs_human",
      id: `${item.id}:ask`,
      ts,
      epoch,
      minute: item.minute,
      seq: seq++,
      origin: "feed",
      bot,
      project,
      tag: item.tag,
      title: item.title,
      detail: item.detail,
      question: ask.question,
      choices: ask.choices,
      sourceEventId: item.id,
    });
  }
  return events;
}
