import { describe, expect, it } from "vitest";
import type { BotSnapshot, BotStateName } from "../../engine/types";
import { assignStations, createSim, stepSim, uniqueStations } from "./sim";
import { layoutForCount } from "./layout";

const STATES: BotStateName[] = ["working", "waiting", "idle", "working", "done", "working", "idle", "working", "waiting"];

function roster(count: number): BotSnapshot[] {
  return Array.from({ length: count }, (_, index) => {
    const state = STATES[index % STATES.length] ?? "working";
    return {
      id: `bot-${index + 1}`,
      name: `Bot ${index + 1}`,
      appearance: { avatar: "coral" },
      state,
      action: state === "waiting" ? "wait" : state === "working" ? "work" : "idle",
      tag: "Studio",
      title: "Working in the studio",
      detail: "",
      since: "2026-12-25T16:00:00Z",
      sinceEpoch: Date.parse("2026-12-25T16:00:00Z"),
      needsHuman: state === "waiting",
    };
  });
}

describe("papercraft station occupancy", () => {
  it("never places two bots on the same station or cushion for 1–9 bots", () => {
    for (let count = 1; count <= 9; count++) {
      const bots = roster(count);
      const sim = createSim(bots);
      expect(uniqueStations(sim.bots)).toBe(true);
      for (let step = 0; step < 80; step++) stepSim(sim, bots, 0.05, false);
      expect(uniqueStations(sim.bots)).toBe(true);
      const claimed = new Set(sim.bots.map((bot) => bot.stationId));
      expect(claimed.size).toBe(count);
    }
  });

  it("sits idle bots only on cushions", () => {
    const bots = roster(5).map((bot, index) => ({
      ...bot,
      state: index === 0 ? ("working" as const) : ("idle" as const),
      needsHuman: false,
      action: index === 0 ? ("work" as const) : ("idle" as const),
    }));
    const sim = createSim(bots);
    for (const bot of sim.bots) {
      if (bot.state !== "idle") continue;
      const station = sim.layout.stations.find((item) => item.id === bot.stationId);
      if (station?.kind === "rest") expect(bot.pose).toBe("sit");
      else expect(bot.pose).not.toBe("sit");
    }
  });

  it("keeps arrived bots locked to their station anchors", () => {
    const bots = roster(5);
    const sim = createSim(bots);
    for (let step = 0; step < 40; step++) stepSim(sim, bots, 0.05, false);
    for (const bot of sim.bots) {
      if (bot.pose === "walk" || bot.pose === "carry") continue;
      const station = sim.layout.stations.find((item) => item.id === bot.stationId);
      expect(station).toBeTruthy();
      expect(bot.x).toBe(station!.x);
      expect(bot.y).toBe(station!.y);
    }
  });

  it("keeps unique stations after a carry handoff reassignment", () => {
    const bots = roster(6).map((bot) => ({ ...bot, state: "working" as const, needsHuman: false, action: "work" as const }));
    const sim = createSim(bots);
    sim.bots[0]!.carry = "envelope";
    sim.bots[0]!.carryUntil = sim.time + 0.2;
    sim.bots[0]!.pose = "carry";
    sim.bots[0]!.path = [];
    sim.bots[0]!.pathI = 0;
    for (let step = 0; step < 40; step++) {
      stepSim(sim, bots, 0.05, false);
      expect(uniqueStations(sim.bots)).toBe(true);
    }
    expect(sim.bots[0]?.carry).toBeNull();
    const occupied = assignStations(sim.bots, layoutForCount(6));
    expect(occupied.size).toBe(6);
    expect(uniqueStations(sim.bots)).toBe(true);
  });
});
