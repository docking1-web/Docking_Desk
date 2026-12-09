import { describe, expect, it } from "vitest";
import { MAX_DPR, PIXEL_BUDGET, backingSize, chooseDpr } from "./backing";

function channel(hex: string, index: number): number {
  const value = hex.replace("#", "");
  return Number.parseInt(value.slice(index * 2, index * 2 + 2), 16) / 255;
}

function luminance(hex: string): number {
  const linear = [0, 1, 2].map((index) => {
    const c = channel(hex, index);
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrast(foreground: string, background: string): number {
  const lighter = Math.max(luminance(foreground), luminance(background));
  const darker = Math.min(luminance(foreground), luminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

/** Frost rgba(14, 18, 32, 0.86) over the page void. */
function frostOverVoid(): string {
  const mix = (fg: number, bg: number) => Math.round(fg * 0.86 + bg * 0.14);
  const voidRgb = [5, 7, 14];
  const frost = [14, 18, 32];
  const rgb = frost.map((value, index) => mix(value, voidRgb[index]));
  return `#${rgb.map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

describe("backing scale", () => {
  it("stays at 1.5 on a full 1440×900 stage when the screen is DPR 2", () => {
    expect(PIXEL_BUDGET).toBe(2_916_000);
    expect(chooseDpr(1440, 900, 2)).toBe(MAX_DPR);
    const size = backingSize(1440, 900, 2);
    expect(size).toEqual({ dpr: 1.5, w: 2160, h: 1350, pixels: 2_916_000 });
  });

  it("uses the device scale when it is already 1", () => {
    expect(chooseDpr(1440, 900, 1)).toBe(1);
    expect(backingSize(1280, 800, 1).pixels).toBe(1280 * 800);
  });

  it("never drops below 1 even when the window is larger than the budget", () => {
    expect(chooseDpr(4000, 3000, 2)).toBe(1);
    expect(chooseDpr(100, 100, 0.5)).toBe(1);
  });

  it("keeps pop-out and orb at the 1.5 cap on a DPR 2 screen", () => {
    expect(chooseDpr(360, 203, 2)).toBe(1.5);
    expect(chooseDpr(120, 120, 2)).toBe(1.5);
    expect(backingSize(360, 203, 2).pixels).toBeLessThan(200_000);
  });
});

describe("chrome contrast", () => {
  it("keeps strip and button text at 4.5:1 on the frosted background", () => {
    const frost = frostOverVoid();
    expect(contrast("#F4F7FC", frost)).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#D5E2F5", frost)).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#1A1204", "#FFC56A")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#F4F7FC", "#1C2436")).toBeGreaterThanOrEqual(4.5);
  });
});
