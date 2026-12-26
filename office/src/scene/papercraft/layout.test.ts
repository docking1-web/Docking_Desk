import { describe, expect, it } from "vitest";
import {
  layoutForCount,
  layoutForTier,
  pathTo,
  stationsOf,
  tierForCount,
  workStations,
} from "./layout";
import { botColor, BOT_COLORS } from "./palette";

describe("modular papercraft tiers", () => {
  it("maps bot counts onto small, medium, and large rooms", () => {
    expect(tierForCount(1)).toBe("small");
    expect(tierForCount(3)).toBe("small");
    expect(tierForCount(4)).toBe("medium");
    expect(tierForCount(5)).toBe("medium");
    expect(tierForCount(6)).toBe("large");
    expect(tierForCount(9)).toBe("large");
  });

  it("grows stations and bays as the room expands", () => {
    const small = layoutForTier("small");
    const medium = layoutForTier("medium");
    const large = layoutForTier("large");
    expect(workStations(small).length).toBeGreaterThanOrEqual(3);
    expect(stationsOf(small, "rest").length).toBe(1);
    expect(stationsOf(medium, "wait").length).toBeGreaterThanOrEqual(1);
    expect(stationsOf(medium, "rest").length).toBeGreaterThanOrEqual(2);
    const anchors = medium.stations.filter((station) => station.kind !== "walk");
    for (let i = 0; i < anchors.length; i++) {
      for (let j = i + 1; j < anchors.length; j++) {
        const a = anchors[i]!;
        const b = anchors[j]!;
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(70);
      }
    }
    expect(medium.bays).toContain("wait");
    expect(large.bays).toEqual(expect.arrayContaining(["desk-wing", "archive", "plan-wing", "walkway", "wait", "rest"]));
    expect(stationsOf(large, "desk").length).toBe(2);
    expect(stationsOf(large, "pinboard").length).toBe(2);
    const largeAnchors = large.stations.filter((station) => station.kind !== "walk" && station.kind !== "handoff");
    for (let i = 0; i < largeAnchors.length; i++) {
      for (let j = i + 1; j < largeAnchors.length; j++) {
        const a = largeAnchors[i]!;
        const b = largeAnchors[j]!;
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(64);
      }
    }
    expect(stationsOf(large, "handoff").length).toBe(1);
    expect(layoutForCount(2).tier).toBe("small");
    expect(layoutForCount(8).stations.length).toBeGreaterThan(layoutForCount(2).stations.length);
  });

  it("routes walking bots across open-floor waypoints", () => {
    const layout = layoutForCount(7);
    const path = pathTo(layout, { x: 2, y: 2 }, { x: 9, y: 8 });
    expect(path.length).toBeGreaterThan(3);
    expect(path[0]).toEqual({ x: 2, y: 2 });
    expect(path[path.length - 1]).toEqual({ x: 9, y: 8 });
  });

  it("maps look ids onto the muted cardstock bot palette", () => {
    expect(botColor("blob-amber", 0)).toBe(BOT_COLORS[0]);
    expect(botColor("mint", 3)).toBe(BOT_COLORS[1]);
    expect(botColor(undefined, 8)).toBe(BOT_COLORS[8]);
  });
});
