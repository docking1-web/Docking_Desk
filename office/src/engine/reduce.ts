import type {
  ActivityEvent,
  BotSnapshot,
  NeedsHumanEvent,
  ReplyEvent,
  SceneEvent,
  ScenePayload,
  World,
} from "./types";

export function emptyWorld(): World {
  return { bots: {}, botOrder: [], projects: {}, focusId: null };
}

function place(world: World, bot: BotSnapshot): World {
  const projects = bot.project ? { ...world.projects, [bot.project.id]: bot.project } : world.projects;
  const botOrder = world.botOrder.includes(bot.id) ? world.botOrder : [...world.botOrder, bot.id];
  return {
    bots: { ...world.bots, [bot.id]: bot },
    botOrder,
    projects,
    focusId: bot.id,
  };
}

/** Levels stay up until a newer event brings new ones. A draft is only the current event's draft. */
function activityPayload(previous: ScenePayload | undefined, next: ScenePayload | undefined): ScenePayload | undefined {
  const levels = next?.levels ?? previous?.levels;
  const draft = next?.draft;
  if (!levels && !draft) return undefined;
  const kind = levels && draft ? "levels-and-draft" : levels ? "levels" : "draft";
  return { kind, levels, draft };
}

function reduceActivity(world: World, event: ActivityEvent): World {
  const previous = world.bots[event.bot.id];
  const needsHuman = Boolean(event.needsHuman);
  const bot: BotSnapshot = {
    id: event.bot.id,
    name: event.bot.name ?? previous?.name,
    role: event.bot.role ?? previous?.role,
    appearance: event.bot.appearance ?? previous?.appearance,
    project: event.project ?? previous?.project,
    state: needsHuman ? "waiting" : event.state,
    action: event.action,
    actionLabel: event.actionLabel,
    tag: event.tag ?? previous?.tag ?? "",
    title: event.title,
    detail: event.detail ?? "",
    since: event.ts,
    sinceEpoch: event.epoch,
    needsHuman,
    ask: undefined,
    reply: undefined,
    payload: activityPayload(previous?.payload, event.payload),
    levelsTag: event.payload?.levels ? (event.tag ?? previous?.levelsTag) : previous?.levelsTag,
    intensity: event.intensity,
    ttlS: event.ttlS,
    sourceEventId: event.sourceEventId ?? event.id,
  };
  return place(world, bot);
}

function reduceAsk(world: World, event: NeedsHumanEvent): World {
  const previous = world.bots[event.bot.id];
  const bot: BotSnapshot = {
    id: event.bot.id,
    name: event.bot.name ?? previous?.name,
    role: event.bot.role ?? previous?.role,
    appearance: event.bot.appearance ?? previous?.appearance,
    project: event.project ?? previous?.project,
    state: "waiting",
    action: previous && previous.action !== "wait" ? previous.action : "wait",
    actionLabel: previous?.actionLabel,
    tag: event.tag ?? previous?.tag ?? "",
    title: event.title || previous?.title || event.question,
    detail: event.detail ?? previous?.detail ?? "",
    since: previous?.since ?? event.ts,
    sinceEpoch: previous?.sinceEpoch ?? event.epoch,
    needsHuman: true,
    ask: {
      eventId: event.id,
      question: event.question,
      choices: event.choices,
      askedAt: event.ts,
    },
    reply: undefined,
    payload: event.payload ?? previous?.payload,
    levelsTag: event.payload?.levels ? (event.tag ?? previous?.levelsTag) : previous?.levelsTag,
    intensity: previous?.intensity,
    ttlS: event.ttlS ?? previous?.ttlS,
    sourceEventId: event.sourceEventId ?? previous?.sourceEventId ?? event.id,
  };
  return place(world, bot);
}

function reduceReply(world: World, event: ReplyEvent): World {
  const previous = world.bots[event.bot.id];
  if (!previous?.ask || previous.ask.eventId !== event.inReplyTo) return world;
  const bot: BotSnapshot = {
    ...previous,
    state: previous.state === "waiting" || previous.state === "blocked" ? "working" : previous.state,
    action: previous.action === "wait" ? "talk" : previous.action,
    needsHuman: false,
    ask: undefined,
    reply: {
      eventId: event.id,
      inReplyTo: event.inReplyTo,
      answer: event.answer,
      choiceId: event.choiceId,
      source: event.source,
      at: event.ts,
    },
  };
  return place(world, bot);
}

/** Pure fold of one event. The input world is not changed. */
export function reduce(world: World, event: SceneEvent): World {
  switch (event.kind) {
    case "activity":
      return reduceActivity(world, event);
    case "needs_human":
      return reduceAsk(world, event);
    case "reply":
      return reduceReply(world, event);
    default: {
      const exhaustive: never = event;
      return exhaustive;
    }
  }
}

export interface ProjectionClock {
  /** Minute of day used to choose feed events. */
  minute: number;
  /** Epoch used only for ttl. Sample replay passes the virtual instant on the sample date. */
  atEpoch: number;
}

function bySeq(a: SceneEvent, b: SceneEvent): number {
  return a.seq - b.seq;
}

/**
 * World at a clock reading.
 * Feed events use a step function: the latest event at or before the minute, and if the
 * clock is still before the first event, the first moment (so the desk is never blank).
 * Viewer replies apply after that, so an answer sticks when the clock scrubs back to it.
 */
export function projectWorld(events: readonly SceneEvent[], clock: ProjectionClock): World {
  const feed = events.filter((event) => event.origin !== "viewer").sort(bySeq);
  let historical: SceneEvent[] = [];
  if (feed.length > 0) {
    const ready = feed.filter((event) => event.minute <= clock.minute + 0.001);
    if (ready.length > 0) {
      historical = ready;
    } else {
      const first = Math.min(...feed.map((event) => event.minute));
      historical = feed.filter((event) => Math.abs(event.minute - first) < 0.001);
    }
  }
  const session = events.filter((event) => event.origin === "viewer").sort(bySeq);
  let world = emptyWorld();
  for (const event of historical) world = reduce(world, event);
  for (const event of session) world = reduce(world, event);
  return applyTtl(world, clock.atEpoch);
}

function applyTtl(world: World, atEpoch: number): World {
  let bots = world.bots;
  let changed = false;
  for (const bot of Object.values(world.bots)) {
    if (bot.ttlS === undefined || bot.ttlS <= 0) continue;
    if (atEpoch - bot.sinceEpoch <= bot.ttlS * 1000) continue;
    if (!changed) {
      bots = { ...world.bots };
      changed = true;
    }
    bots[bot.id] = {
      ...bot,
      state: "idle",
      action: "idle",
      actionLabel: undefined,
      needsHuman: false,
      ask: undefined,
    };
  }
  return changed ? { ...world, bots } : world;
}
