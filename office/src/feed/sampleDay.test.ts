import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { readMockBotStatus, createMockClock } from "./mockBotStatus";

const banned = [
  ["s", "px"].join(""),
  ["s", "py"].join(""),
  ["b", "tc"].join(""),
  "50," + "650",
  "cash " + "open",
  "cash " + "market",
  "lev" + "els",
];

function hits(text: string): string[] {
  const lower = text.toLowerCase();
  return banned.filter((token) => lower.includes(token));
}

describe("sample and mock copy", () => {
  it("keeps trading wording out of the sample day and mock status", () => {
    const root = join(dirname(fileURLToPath(import.meta.url)), "../../public/data/sample-day.json");
    const sample = readFileSync(root, "utf8");
    const mock = JSON.stringify(readMockBotStatus(createMockClock(() => new Date("2026-12-23T16:00:00-05:00"))));
    expect(hits(sample)).toEqual([]);
    expect(hits(mock)).toEqual([]);
  });
});
