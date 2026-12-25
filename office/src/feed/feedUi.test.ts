import { describe, expect, it } from "vitest";
import { bridgeFeedActive, mockFeedActive, sampleDayActive } from "./feedUi";

describe("feed control highlight", () => {
  it("marks Sample Day active when a live feed falls back", () => {
    expect(sampleDayActive({ kind: "mock", live: false, fallback: true })).toBe(true);
    expect(sampleDayActive({ kind: "bridge", live: false, fallback: true })).toBe(true);
    expect(sampleDayActive({ kind: "sample", live: false, fallback: false })).toBe(true);
    expect(sampleDayActive({ kind: "mock", live: true, fallback: false })).toBe(false);
  });

  it("marks Live Mock and Live Bridge only while those feeds are playing", () => {
    expect(mockFeedActive({ kind: "mock", live: true, fallback: false })).toBe(true);
    expect(mockFeedActive({ kind: "mock", live: false, fallback: true })).toBe(false);
    expect(bridgeFeedActive({ kind: "bridge", live: true, fallback: false })).toBe(true);
    expect(bridgeFeedActive({ kind: "url", live: true, fallback: false })).toBe(false);
  });
});
