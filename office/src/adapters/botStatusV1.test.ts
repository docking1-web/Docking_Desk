import { describe, expect, it } from "vitest";
import { createEngine } from "../engine/engine";
import { adaptBotStatus, fallbackReason, freshnessOf, parseBotStatus } from "./botStatusV1";
import { resolveStatusRequest } from "../feed/statusSource";
import { nextBackoff } from "../feed/statusPoll";
import { createMockClock, readMockBotStatus } from "../feed/mockBotStatus";
import { clearAnswers, recordAnswer } from "../feed/answers";

const NOW = new Date("2026-12-23T16:00:00-05:00");

const SAMPLE = {
  schema: "bot-status.v1",
  updated: "2026-12-23T16:00:00-05:00",
  extra: true,
  bots: [
    {
      id: "coder",
      name: "Coder",
      look: "blob-teal",
      project: "Scene engine",
      state: "working",
      activity: "Writing the status adapter",
      progress: 0.4,
      updated: "2026-12-23T15:59:48-05:00",
      vendor: "ignored",
    },
    {
      id: "desk",
      name: "Desk",
      look: "blob-amber",
      project: "Style notes",
      state: "waiting",
      activity: "Draft is ready for a yes or no",
      progress: 1,
      question: {
        id: "q-style-notes",
        text: "Publish the style notes?",
        options: [
          { id: "yes", label: "Yes" },
          { id: "no", label: "No" },
        ],
      },
      updated: "2026-12-23T15:59:50-05:00",
    },
  ],
};

describe("bot-status.v1 parse", () => {
  it("accepts a good document and ignores unknown fields", () => {
    const parsed = parseBotStatus(SAMPLE);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.doc.bots).toHaveLength(2);
    expect(parsed.doc.bots[1]?.question?.text).toBe("Publish the style notes?");
  });

  it("rejects an invalid schema", () => {
    expect(parseBotStatus({ ...SAMPLE, schema: "nope" })).toEqual({
      ok: false,
      error: "Status schema must be bot-status.v1",
    });
    expect(parseBotStatus(null).ok).toBe(false);
    expect(parseBotStatus({ schema: "bot-status.v1", updated: SAMPLE.updated, bots: [] }).ok).toBe(true);
    expect(parseBotStatus({ schema: "bot-status.v1", updated: SAMPLE.updated }).ok).toBe(false);
  });
});

describe("bot-status.v1 adapter", () => {
  it("maps working and waiting onto activity and needs_human events", () => {
    const parsed = parseBotStatus(SAMPLE);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const events = adaptBotStatus(parsed.doc, { now: NOW, timeZone: "America/New_York" });
    expect(events.some((event) => event.kind === "activity" && event.bot.id === "coder" && event.state === "working")).toBe(
      true,
    );
    const ask = events.find((event) => event.kind === "needs_human");
    expect(ask?.kind).toBe("needs_human");
    if (ask?.kind !== "needs_human") return;
    expect(ask.question).toBe("Publish the style notes?");
    expect(ask.choices?.map((choice) => choice.id)).toEqual(["yes", "no"]);

    const engine = createEngine({ mode: "live", timeZone: "America/New_York", now: () => NOW });
    engine.load(events);
    const world = engine.getWorld();
    expect(world.bots.coder?.state).toBe("working");
    expect(world.bots.desk?.needsHuman).toBe(true);
    expect(world.bots.desk?.ask?.question).toBe("Publish the style notes?");
  });

  it("can stamp live events with the dashboard minute so they show before the next clock tick", () => {
    const parsed = parseBotStatus(SAMPLE);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const events = adaptBotStatus(parsed.doc, { now: NOW, minute: 12 });
    expect(events.every((event) => event.minute === 12)).toBe(true);
    const engine = createEngine({ mode: "live", minute: 12, timeZone: "America/New_York", now: () => NOW });
    engine.load(events);
    expect(engine.getWorld().bots.desk?.needsHuman).toBe(true);
  });

  it("skips a bot whose updated stamp and question id did not change", () => {
    const parsed = parseBotStatus(SAMPLE);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const seen = new Map();
    expect(adaptBotStatus(parsed.doc, { now: NOW, seen }).length).toBeGreaterThan(0);
    expect(adaptBotStatus(parsed.doc, { now: NOW, seen })).toEqual([]);
  });

  it("marks stale bots idle and offline bots offline, and keeps a waiting question", () => {
    expect(freshnessOf("2026-12-23T15:59:00-05:00", NOW)).toBe("fresh");
    expect(freshnessOf("2026-12-23T15:57:00-05:00", NOW)).toBe("stale");
    expect(freshnessOf("2026-12-23T15:40:00-05:00", NOW)).toBe("offline");

    const stale = parseBotStatus({
      ...SAMPLE,
      bots: [
        { ...SAMPLE.bots[0], updated: "2026-12-23T15:57:00-05:00" },
        { ...SAMPLE.bots[1], updated: "2026-12-23T15:57:00-05:00" },
      ],
    });
    expect(stale.ok).toBe(true);
    if (!stale.ok) return;
    const events = adaptBotStatus(stale.doc, { now: NOW });
    const coder = events.find((event) => event.kind === "activity" && event.bot.id === "coder");
    const desk = events.find((event) => event.kind === "activity" && event.bot.id === "desk");
    expect(coder && coder.kind === "activity" && coder.state).toBe("idle");
    expect(desk && desk.kind === "activity" && desk.needsHuman).toBe(true);
    expect(events.some((event) => event.kind === "needs_human")).toBe(true);
  });
});

describe("status source and fallback", () => {
  it("reads mock, sample, and a feed path from the query or config", () => {
    expect(resolveStatusRequest("", undefined, "/Docking_Desk/")).toEqual({ kind: "sample" });
    expect(resolveStatusRequest("?status=mock", undefined, "/Docking_Desk/")).toEqual({ kind: "mock" });
    expect(resolveStatusRequest("", "data/status.json", "/Docking_Desk/")).toEqual({
      kind: "url",
      url: "/Docking_Desk/data/status.json",
    });
    expect(resolveStatusRequest("?status=https://example.test/status.json")).toEqual({
      kind: "url",
      url: "https://example.test/status.json",
    });
    expect(resolveStatusRequest("?status=bridge")).toEqual({
      kind: "bridge",
      url: "http://127.0.0.1:4177/status.json",
      answerUrl: "http://127.0.0.1:4177/answer",
    });
    expect(resolveStatusRequest("?status=http://127.0.0.1:4177/status.json")).toEqual({
      kind: "url",
      url: "http://127.0.0.1:4177/status.json",
      answerUrl: "http://127.0.0.1:4177/answer",
    });
    expect(resolveStatusRequest("?status=http://127.0.0.1:4177/status.json&answer=http://127.0.0.1:4177/custom")).toEqual({
      kind: "url",
      url: "http://127.0.0.1:4177/status.json",
      answerUrl: "http://127.0.0.1:4177/custom",
    });
  });

  it("names offline and fetch failures for the sample-day fallback", () => {
    expect(fallbackReason(new Error("Status schema must be bot-status.v1"))).toBe("Status schema must be bot-status.v1");
    expect(fallbackReason(new Error("offline"), false)).toBe("offline");
    expect(nextBackoff(1)).toBe(3000);
    expect(nextBackoff(3)).toBe(12000);
    expect(nextBackoff(8)).toBe(30000);
  });
});

describe("local mock bot-status.v1 feed", () => {
  it("emits software and docs work, a Yes/No question, and an ack after a reply", () => {
    clearAnswers();
    let now = Date.parse("2026-12-23T16:00:00-05:00");
    const clock = createMockClock(() => new Date(now));
    const first = readMockBotStatus(clock);
    expect(parseBotStatus(first).ok).toBe(true);
    const blob = JSON.stringify(first).toLowerCase();
    expect(blob).not.toMatch(new RegExp("\\b(" + ["s", "px"].join("") + "|" + ["s", "py"].join("") + "|" + ["b", "tc"].join("") + "|bitcoin|trading)\\b"));

    now += 5000;
    const waiting = readMockBotStatus(clock);
    const desk = waiting.bots.find((bot) => bot.id === "desk");
    expect(desk?.state).toBe("waiting");
    expect(desk?.question?.options.map((option) => option.id)).toEqual(["yes", "no"]);

    recordAnswer({
      questionId: desk?.question?.id ?? "",
      botId: "desk",
      choiceId: "yes",
      answer: "Yes",
      source: "touch",
      at: new Date(now).toISOString(),
    });
    const acked = readMockBotStatus(clock);
    const after = acked.bots.find((bot) => bot.id === "desk");
    expect(after?.state).not.toBe("waiting");
    expect(after?.question).toBeUndefined();
    expect(after?.activity?.toLowerCase()).toContain("filing");
    clearAnswers();
  });
});
