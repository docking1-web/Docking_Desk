import { describe, expect, it } from "vitest";
import { dockStartsHidden, hideSvgLabels, svgLabelScale } from "./layout";

describe("small-stage labels", () => {
  it("hides board type in the 360×203 pop-out and on a phone", () => {
    expect(hideSvgLabels(360, 203)).toBe(true);
    expect(svgLabelScale(360, 203)).toBeLessThan(12 / 13);
    expect(hideSvgLabels(390, 844)).toBe(true);
  });

  it("keeps board type on a full 1440×900 stage", () => {
    expect(hideSvgLabels(1440, 900)).toBe(false);
    expect(svgLabelScale(1440, 900)).toBeGreaterThanOrEqual(1);
  });
});

describe("pop-out dock", () => {
  it("starts hidden in pop-out and visible in the full view", () => {
    expect(dockStartsHidden("pop", false)).toBe(true);
    expect(dockStartsHidden("full", true)).toBe(true);
    expect(dockStartsHidden("full", false)).toBe(false);
    expect(dockStartsHidden("orb", false)).toBe(true);
  });
});
