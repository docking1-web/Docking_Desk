import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { adaptDeskDay } from "../adapters/legacyFeedV1";
import { parseDeskDay } from "../feed/loadFeed";
import { DAY_END, DAY_START, eventAt } from "../feed/time";
import { presentWorld } from "../scene/present";
import sampleDay from "../../public/data/sample-day.json";
import { createEngine } from "./engine";
import { parseSceneEvent } from "./parse";
import { formatIso, minuteOfDay, zonedLocalToEpoch } from "./time";
import { SCENE_SCHEMA, type SceneEvent } from "./types";

const day = parseDeskDay(sampleDay);
const ZONE = "America/New_York";

function engineAt(minute: number) {
  const engine = createEngine({
    mode: "replay",
    minute,
    timeZone: ZONE,
    now: () => new Date("2026-12-06T15:40:00Z"),
  });
  engine.load(adaptDeskDay(day), { replayDate: day.date, timeZone: day.timezone });
  engine.seek(minute);
  return engine;
}

describe("civil time", () => {
  it("reads Eastern wall time in winter and summer", () => {
    expect(minuteOfDay(new Date("2026-12-06T15:40:00Z"), ZONE)).toBe(10 * 60 + 40);
    expect(minuteOfDay(new Date("2026-07-06T14:40:00Z"), ZONE)).toBe(10 * 60 + 40);
  });

  it("round-trips a desk minute to an offset timestamp", () => {
    const winter = zonedLocalToEpoch("2026-12-04", 8 * 60 + 40, ZONE);
    expect(formatIso(winter, ZONE)).toBe("2026-12-04T08:40:00-05:00");
    expect(minuteOfDay(new Date(winter), ZONE)).toBe(520);

    const summer = zonedLocalToEpoch("2026-07-04", 8 * 60 + 40, ZONE);
    expect(formatIso(summer, ZONE)).toBe("2026-07-04T08:40:00-04:00");
    expect(minuteOfDay(new Date(summer), ZONE)).toBe(520);
  });
});

describe("parseSceneEvent", () => {
  const base = {
    schema: SCENE_SCHEMA,
    id: "evt-1",
    ts: "2026-12-04T08:40:00-05:00",
    bot: { id: "desk-bot", name: "Docking", appearance: { avatar: "analyst" }, extra: true },
    project: { id: "notes", name: "Studio notes" },
    state: "working",
    action: "draw",
    tag: "Notes",
    title: "Drafting notes",
    detail: "One line.",
    needs_human: false,
    vendor: { ignored: true },
  };

  it("accepts a good event and ignores unknown fields", () => {
    const parsed = parseSceneEvent(base, { timeZone: ZONE, seq: 3 });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.event.kind).toBe("activity");
    if (parsed.event.kind !== "activity") return;
    expect(parsed.event.minute).toBe(520);
    expect(parsed.event.bot.appearance?.avatar).toBe("analyst");
    expect(parsed.event.seq).toBe(3);
    expect("vendor" in parsed.event).toBe(false);
  });

  it("keeps an unknown verb as work and remembers the label", () => {
    const parsed = parseSceneEvent({ ...base, id: "evt-2", action: "compile" }, { timeZone: ZONE, seq: 1 });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok || parsed.event.kind !== "activity") return;
    expect(parsed.event.action).toBe("work");
    expect(parsed.event.actionLabel).toBe("compile");
  });

  it("rejects a bad event without throwing", () => {
    expect(parseSceneEvent({ schema: SCENE_SCHEMA, kind: "activity" }, { timeZone: ZONE, seq: 1 })).toEqual({
      ok: false,
      error: "Event bot must be an object with an id",
    });
    expect(parseSceneEvent(null, { timeZone: ZONE, seq: 1 }).ok).toBe(false);
    expect(parseSceneEvent({ ...base, schema: "nope" }, { timeZone: ZONE, seq: 1 }).ok).toBe(false);
    expect(parseSceneEvent({ ...base, kind: "needs_human", question: "" }, { timeZone: ZONE, seq: 1 }).ok).toBe(false);
  });

  it("reads a needs-human question and a reply", () => {
    const ask = parseSceneEvent(
      {
        schema: SCENE_SCHEMA,
        kind: "needs_human",
        id: "ask-1",
        ts: "2026-12-05T14:02:11Z",
        bot: { id: "coder-1", name: "Patch" },
        question: "Ship the invoice change?",
        choices: [
          { id: "yes", label: "Yes" },
          { id: "no", label: "No" },
        ],
        title: "Invoice review",
      },
      { timeZone: ZONE, seq: 1 },
    );
    expect(ask.ok).toBe(true);
    if (!ask.ok || ask.event.kind !== "needs_human") return;
    expect(ask.event.question).toBe("Ship the invoice change?");
    expect(ask.event.choices).toHaveLength(2);

    const reply = parseSceneEvent(
      {
        kind: "reply",
        id: "reply-1",
        ts: "2026-12-05T14:03:00Z",
        bot: { id: "coder-1" },
        in_reply_to: "ask-1",
        answer: "Yes",
        choice_id: "yes",
        source: "voice",
      },
      { timeZone: ZONE, seq: 2 },
    );
    expect(reply.ok).toBe(true);
    if (!reply.ok || reply.event.kind !== "reply") return;
    expect(reply.event.source).toBe("voice");
    expect(reply.event.inReplyTo).toBe("ask-1");
  });

  it("stores titles as plain text", () => {
    const parsed = parseSceneEvent(
      { ...base, id: "evt-html", title: "<script>alert(1)</script>" },
      { timeZone: ZONE, seq: 1 },
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok || parsed.event.kind !== "activity") return;
    expect(parsed.event.title).toBe("<script>alert(1)</script>");
  });
});

describe("sample day", () => {
  it("adapts all 21 events and keeps a second bot beside the desk", () => {
    const events = adaptDeskDay(day);
    const asks = events.filter((event) => event.kind === "needs_human");
    expect(day.events).toHaveLength(21);
    expect(asks.length).toBe(day.events.filter((event) => event.needsYou).length);
    expect(events.some((event) => event.bot.appearance?.avatar === "analyst")).toBe(true);

    const engine = createEngine({ mode: "replay", minute: 520, timeZone: ZONE });
    engine.load(events, { replayDate: day.date, timeZone: day.timezone });
    const other = engine.push({
      schema: SCENE_SCHEMA,
      id: "coder-edit",
      ts: "2026-12-04T08:40:00-05:00",
      bot: { id: "coder-1", name: "Patch", role: "coder", appearance: { avatar: "hood" } },
      project: { id: "api", name: "Billing API" },
      state: "working",
      action: "code",
      title: "Editing invoice.py",
      detail: "3 files changed",
    });
    expect(other.ok).toBe(true);
    engine.seek(520);
    const world = engine.getWorld();
    expect(Object.keys(world.bots).sort()).toEqual(["coder-1", "desk-bot"]);
    expect(world.bots["coder-1"].action).toBe("code");
    expect(world.bots["coder-1"].project?.id).toBe("api");
    expect(world.focusId).toBe("coder-1");
    expect(world.bots["desk-bot"].title).toBe("Notes are ready for a person");
  });

  it("matches every sample row at that minute", () => {
    const engine = engineAt(DAY_START);
    for (const event of day.events) {
      engine.seek(event.minute);
      const scene = presentWorld(engine.getWorld());
      const bot = engine.getWorld().bots["desk-bot"];
      expect(scene?.activity, event.id).toBe(event.activity);
      expect(scene?.title, event.id).toBe(event.title);
      expect(scene?.tag, event.id).toBe(event.tag);
      expect(scene?.needsYou, event.id).toBe(event.needsYou);
      expect(bot.sourceEventId, event.id).toBe(event.id);
      expect(bot.sourceEventId).toBe(eventAt(day.events, event.minute).id);
      if (event.notes) expect(scene?.notes).toEqual(event.notes);
      if (event.needsYou) {
        expect(bot.ask?.question).toBeTruthy();
        expect(bot.state).toBe("waiting");
      } else {
        expect(bot.ask).toBeUndefined();
      }
    }
  });

  it("shows the expected world at 8:40, 9:45, 10:45, and 17:50", () => {
    const at840 = engineAt(8 * 60 + 40).getWorld().bots["desk-bot"];
    expect(at840.title).toBe("Notes are ready for a person");
    expect(at840.action).toBe("draw");
    expect(at840.state).toBe("waiting");
    expect(at840.needsHuman).toBe(true);
    expect(at840.tag).toBe("Notes");
    expect(at840.project?.id).toBe("notes");
    expect(at840.payload?.notes?.line).toBe("Layout notes");
    expect(at840.ask?.question).toBe("Notes are ready for a person");
    expect(at840.ask?.choices?.map((choice) => choice.id)).toEqual(["yes", "no"]);
    expect(at840.appearance?.avatar).toBe("analyst");

    const at945 = engineAt(9 * 60 + 45).getWorld().bots["desk-bot"];
    expect(at945.title).toBe("Studio doors open");
    expect(at945.action).toBe("watch");
    expect(at945.state).toBe("working");
    expect(at945.needsHuman).toBe(false);
    expect(at945.ask).toBeUndefined();
    expect(at945.payload?.notes?.line).toBe("Layout notes");

    const at1045 = engineAt(10 * 60 + 45).getWorld().bots["desk-bot"];
    expect(at1045.title).toBe("Midday checklist");
    expect(at1045.action).toBe("alert");
    expect(at1045.tag).toBe("Notes");
    expect(at1045.needsHuman).toBe(false);

    const at1750 = engineAt(17 * 60 + 50).getWorld().bots["desk-bot"];
    expect(at1750.title).toBe("Friday review");
    expect(at1750.action).toBe("grade");
    expect(at1750.state).toBe("waiting");
    expect(at1750.tag).toBe("Week");
    expect(at1750.project?.id).toBe("week");
    expect(at1750.payload?.notes?.line).toBe("Docs outline");
  });

  it("turns the layout draft line into a yes/no question and accepts the answer", () => {
    const engine = engineAt(625);
    const before = engine.getWorld().bots["desk-bot"];
    expect(before.ask?.question).toBe("Keep the current heading, or switch to the shorter one?");
    expect(before.ask?.choices?.map((choice) => choice.id)).toEqual(["yes", "no"]);
    expect(before.project?.id).toBe("inbox");
    expect(before.tag).toBe("Layout");
    expect(before.notesTag).toBe("Notes");
    expect(before.payload?.notes?.line).toBe("Layout notes");

    const answered = engine.answer({ botId: "desk-bot", choiceId: "yes", source: "touch" });
    expect(answered.ok).toBe(true);
    const after = engine.getWorld().bots["desk-bot"];
    expect(after.needsHuman).toBe(false);
    expect(after.ask).toBeUndefined();
    expect(after.reply?.answer).toBe("Yes");
    expect(after.reply?.source).toBe("touch");
    expect(after.action).toBe("scan");
    expect(presentWorld(engine.getWorld())?.activity).toBe("scanning");

    expect(engine.answer({ botId: "desk-bot", choiceId: "no" }).ok).toBe(false);
    const again = engine.push({
      schema: SCENE_SCHEMA,
      id: "layout-ask",
      ts: "2026-12-04T10:25:00-05:00",
      bot: { id: "desk-bot" },
      state: "working",
      action: "scan",
      title: "duplicate",
    });
    expect(again).toMatchObject({ ok: true, duplicate: true });
    expect(engine.getWorld().bots["desk-bot"].title).not.toBe("duplicate");
  });

  it("drops a bad push and keeps the sample world", () => {
    const engine = engineAt(520);
    const result = engine.push({ schema: SCENE_SCHEMA, kind: "reply", id: "nope" });
    expect(result.ok).toBe(false);
    expect(engine.getWorld().bots["desk-bot"].title).toBe("Notes are ready for a person");
  });

  it("holds the first and last sample moments outside the posted hours", () => {
    expect(presentWorld(engineAt(60).getWorld())?.title).toBe("The desk is dark");
    expect(presentWorld(engineAt(23 * 60).getWorld())?.title).toBe("After hours");
  });

  it("lets a short ttl fall idle", () => {
    const minute = 600;
    const epoch = zonedLocalToEpoch("2026-12-04", minute, ZONE);
    const event: SceneEvent = {
      schema: SCENE_SCHEMA,
      kind: "activity",
      id: "brief",
      ts: formatIso(epoch, ZONE),
      epoch,
      minute,
      seq: 1,
      origin: "feed",
      bot: { id: "desk-bot" },
      state: "working",
      action: "read",
      title: "A short task",
      ttlS: 60,
    };
    const engine = createEngine({ mode: "replay", minute, timeZone: ZONE });
    engine.load([event], { replayDate: "2026-12-04", timeZone: ZONE });
    expect(engine.getWorld().bots["desk-bot"].state).toBe("working");
    engine.seek(602);
    expect(engine.getWorld().bots["desk-bot"].state).toBe("idle");
    expect(engine.getWorld().bots["desk-bot"].action).toBe("idle");
  });
});

describe("clock", () => {
  it("follows a fixed Eastern clock in live mode", () => {
    const now = new Date("2026-12-06T15:40:30Z");
    const engine = createEngine({ mode: "live", timeZone: ZONE, now: () => now });
    expect(Math.floor(engine.getSnapshot().minute)).toBe(10 * 60 + 40);
    expect(engine.getSnapshot().mode).toBe("live");
    engine.play();
    expect(engine.getSnapshot().mode).toBe("replay");
    expect(engine.getSnapshot().playing).toBe(true);
    engine.followLive();
    expect(engine.getSnapshot().mode).toBe("live");
    expect(engine.getSnapshot().playing).toBe(false);
  });

  it("loops the desk day while a replay is playing", () => {
    const engine = createEngine({ mode: "replay", minute: DAY_END - 0.2, timeZone: ZONE });
    engine.play();
    engine.tickAt(0);
    engine.tickAt(200);
    expect(engine.getSnapshot().minute).toBe(DAY_START);
    expect(engine.getSnapshot().playing).toBe(true);
  });
});

describe("playback rAF halt", () => {
  it("drops animation frames on pause, reduced motion, and a hidden tab", () => {
    const frames: FrameRequestCallback[] = [];
    let nextId = 1;
    const host = {
      requestAnimationFrame(cb: FrameRequestCallback) {
        frames.push(cb);
        return nextId++;
      },
      cancelAnimationFrame() {
        frames.length = 0;
      },
      closed: false,
    };
    const listeners = new Map<string, Set<() => void>>();
    const doc = {
      hidden: false,
      visibilityState: "visible",
      addEventListener(type: string, fn: () => void) {
        const set = listeners.get(type) ?? new Set();
        set.add(fn);
        listeners.set(type, set);
      },
      removeEventListener(type: string, fn: () => void) {
        listeners.get(type)?.delete(fn);
      },
    };
    let reduced = false;
    const media = {
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    };
    const previous = {
      window: globalThis.window,
      document: globalThis.document,
      matchMedia: globalThis.matchMedia,
      requestAnimationFrame: globalThis.requestAnimationFrame,
      performance: globalThis.performance,
    };
    Object.assign(globalThis, {
      window: host,
      document: doc,
      matchMedia: () => ({ ...media, matches: reduced }),
      requestAnimationFrame: host.requestAnimationFrame.bind(host),
      performance: { now: () => 0 },
    });
    const flush = () => {
      const pending = frames.splice(0);
      for (const cb of pending) cb(0);
      return pending.length;
    };
    try {
      const engine = createEngine({ mode: "replay", minute: 400, timeZone: ZONE });
      const stop = engine.start();
      expect(flush()).toBe(1);
      expect(flush()).toBe(1);
      engine.setMotionPaused(true);
      expect(flush()).toBe(0);
      engine.setMotionPaused(false);
      expect(flush()).toBe(1);
      reduced = true;
      media.matches = true;
      for (const fn of listeners.get("visibilitychange") ?? []) fn();
      expect(flush()).toBe(0);
      reduced = false;
      media.matches = false;
      engine.setMotionPaused(false);
      doc.hidden = true;
      doc.visibilityState = "hidden";
      for (const fn of listeners.get("visibilitychange") ?? []) fn();
      expect(flush()).toBe(0);
      doc.hidden = false;
      doc.visibilityState = "visible";
      for (const fn of listeners.get("visibilitychange") ?? []) fn();
      expect(flush()).toBe(1);
      stop();
    } finally {
      Object.assign(globalThis, previous);
    }
  });
});

describe("engine core stays free of React", () => {
  it("does not import react", () => {
    const root = dirname(fileURLToPath(import.meta.url));
    const files = readdirSync(root).filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"));
    for (const name of files) {
      const source = readFileSync(join(root, name), "utf8");
      expect(source, name).not.toMatch(/from ["']react["']/);
    }
  });
});
