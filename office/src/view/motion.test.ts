import { describe, expect, it } from "vitest";
import { initialUserPaused, resumeAllowed, sceneMotionPaused, toggleUserPaused } from "./motion";

describe("animation pause", () => {
  it("starts paused when reduced motion is preferred", () => {
    expect(initialUserPaused(true)).toBe(true);
    expect(initialUserPaused(false)).toBe(false);
    expect(sceneMotionPaused({ reducedMotion: true, userPaused: false })).toBe(true);
  });

  it("lets the person pause and resume when motion is allowed", () => {
    expect(sceneMotionPaused({ reducedMotion: false, userPaused: false })).toBe(false);
    expect(toggleUserPaused(false)).toBe(true);
    expect(sceneMotionPaused({ reducedMotion: false, userPaused: true })).toBe(true);
    expect(toggleUserPaused(true)).toBe(false);
  });

  it("never forces motion when reduced motion is preferred", () => {
    expect(resumeAllowed(true)).toBe(false);
    expect(sceneMotionPaused({ reducedMotion: true, userPaused: false })).toBe(true);
    expect(resumeAllowed(false)).toBe(true);
  });
});
