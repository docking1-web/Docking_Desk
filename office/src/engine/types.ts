/**
 * Scene events are small facts: "bot X did Y at time T".
 * The engine folds them into the current world. Producers (a replay file today,
 * a relay later) only send JSON. The viewer sends reply events back the same way.
 *
 * A future live setup can POST these to a relay, which pushes them down a
 * persistent connection. This module does not open that connection.
 * Unknown JSON fields are ignored so a producer can add its own.
 */

export const SCENE_SCHEMA = "scene-events.v1" as const;

export const BOT_STATES = ["idle", "working", "waiting", "blocked", "done", "error", "offline"] as const;
export type BotStateName = (typeof BOT_STATES)[number];

/** Fixed pose vocabulary. An unknown producer verb is kept as actionLabel and shown as "work". */
export const SCENE_ACTIONS = [
  "sleep",
  "idle",
  "read",
  "plan",
  "draw",
  "code",
  "watch",
  "alert",
  "scan",
  "grade",
  "talk",
  "wait",
  "work",
] as const;
export type SceneAction = (typeof SCENE_ACTIONS)[number];

export const HEADGEAR = ["none", "visor", "goggles", "hood"] as const;
export type Headgear = (typeof HEADGEAR)[number];

/**
 * How a bot may look. Themes pick art from these ids and colors.
 * A feed can set them; it cannot send drawn art.
 * `avatar` is the selectable look id for a later picker. Themes ignore ids they don't know.
 */
export interface BotAppearance {
  avatar?: string;
  suit?: string;
  skin?: string;
  ink?: string;
  headgear?: Headgear;
}

export interface BotRef {
  id: string;
  name?: string;
  role?: string;
  appearance?: BotAppearance;
}

export interface ProjectRef {
  id: string;
  name?: string;
}

export interface LevelCard {
  line: string;
  up: string[];
  down: string[];
  invalidation: string;
}

export interface DraftCard {
  kind: "verbatim" | "snippet";
  source: string;
  text: string;
}

/** Rich detail a theme may draw. Unknown kinds are kept and simply not drawn yet. */
export interface ScenePayload {
  kind: string;
  levels?: LevelCard;
  draft?: DraftCard;
}

export interface Choice {
  id: string;
  label: string;
}

export interface HumanAsk {
  eventId: string;
  question: string;
  choices?: Choice[];
  askedAt: string;
}

export interface HumanReply {
  eventId: string;
  inReplyTo: string;
  answer: string;
  choiceId?: string;
  /** touch: a button. voice: a later speech path. text: typed. */
  source?: "touch" | "voice" | "text";
  at: string;
}

interface EventCommon {
  schema: typeof SCENE_SCHEMA;
  id: string;
  /** ISO-8601 timestamp, with a zone offset. */
  ts: string;
  epoch: number;
  /** Minute of the civil day in the engine's time zone. Sample replay selects on this. */
  minute: number;
  seq: number;
  /**
   * feed: part of the loaded day, chosen by the clock.
   * viewer: an answer from this screen. It stays applied while the page is open,
   * including when the clock scrubs back to the question.
   */
  origin: "feed" | "viewer";
  bot: BotRef;
  /** Desk-event id when this row was adapted from docking-desk.feed.v1. */
  sourceEventId?: string;
}

export interface ActivityEvent extends EventCommon {
  kind: "activity";
  project?: ProjectRef;
  state: BotStateName;
  action: SceneAction;
  actionLabel?: string;
  tag?: string;
  title: string;
  detail?: string;
  needsHuman?: boolean;
  /** 0 to 1. Themes may map this to motion later. */
  intensity?: number;
  payload?: ScenePayload;
  /** Seconds after `ts` before this bot falls idle if nothing newer arrives. */
  ttlS?: number;
}

export interface NeedsHumanEvent extends EventCommon {
  kind: "needs_human";
  project?: ProjectRef;
  tag?: string;
  title: string;
  detail?: string;
  question: string;
  choices?: Choice[];
  payload?: ScenePayload;
  ttlS?: number;
}

export interface ReplyEvent extends EventCommon {
  kind: "reply";
  inReplyTo: string;
  answer: string;
  choiceId?: string;
  source?: "touch" | "voice" | "text";
}

export type SceneEvent = ActivityEvent | NeedsHumanEvent | ReplyEvent;

/** One bot after folding every event up to the clock. */
export interface BotSnapshot {
  id: string;
  name?: string;
  role?: string;
  appearance?: BotAppearance;
  project?: ProjectRef;
  state: BotStateName;
  action: SceneAction;
  actionLabel?: string;
  tag: string;
  title: string;
  detail: string;
  since: string;
  sinceEpoch: number;
  needsHuman: boolean;
  ask?: HumanAsk;
  reply?: HumanReply;
  payload?: ScenePayload;
  /** Tag that last supplied `payload.levels`, so a board can keep that plan's name. */
  levelsTag?: string;
  intensity?: number;
  ttlS?: number;
  sourceEventId?: string;
}

export interface World {
  bots: Record<string, BotSnapshot>;
  /** First-seen order. A later theme can seat these at desks. */
  botOrder: string[];
  projects: Record<string, ProjectRef>;
  /** The bot a single-character theme draws. The one that changed most recently. */
  focusId: string | null;
}
