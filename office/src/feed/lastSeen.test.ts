import { describe, expect, it } from "vitest";
import { formatLastSeen, staleTitle } from "./lastSeen";

const NOW = new Date("2026-12-25T16:25:40.000Z");

describe("last seen formatter", () => {
  it("prefers activity text and otherwise uses relative time", () => {
    expect(staleTitle("Reviewing notes", "2026-12-25T16:25:39.580Z", NOW)).toBe("Reviewing notes");
    expect(staleTitle(undefined, "2026-12-25T16:25:39.580Z", NOW)).toBe("Just now");
    expect(formatLastSeen("2026-12-25T16:25:28.000Z", NOW)).toBe("12s ago");
    expect(formatLastSeen("2026-12-25T16:23:40.000Z", NOW)).toBe("2m ago");
    expect(formatLastSeen("2026-12-25T16:25:39.580Z", NOW)).not.toMatch(/T\d{2}:/);
  });
});
