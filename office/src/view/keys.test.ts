import { describe, expect, it } from "vitest";
import { spaceShortcutBlocked } from "./keys";

describe("space playback shortcut", () => {
  it("skips Space on buttons and other interactive controls", () => {
    expect(spaceShortcutBlocked({ tagName: "BUTTON" })).toBe(true);
    expect(spaceShortcutBlocked({ tagName: "A" })).toBe(true);
    expect(spaceShortcutBlocked({ tagName: "INPUT" })).toBe(true);
    expect(spaceShortcutBlocked({ tagName: "SELECT" })).toBe(true);
    expect(spaceShortcutBlocked({ tagName: "TEXTAREA" })).toBe(true);
    expect(spaceShortcutBlocked({ tagName: "DIV", getAttribute: () => "button" })).toBe(true);
    expect(spaceShortcutBlocked({ tagName: "DIV", isContentEditable: true })).toBe(true);
  });

  it("still allows Space on the page body", () => {
    expect(spaceShortcutBlocked({ tagName: "BODY" })).toBe(false);
    expect(spaceShortcutBlocked({ tagName: "MAIN" })).toBe(false);
    expect(spaceShortcutBlocked(null)).toBe(false);
  });
});
