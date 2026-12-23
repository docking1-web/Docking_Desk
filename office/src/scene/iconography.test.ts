import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Themes may use words and original shapes. They may not name political,
 * ideological, or religious iconography. This is a text backstop, not a drawing check.
 */
const BANNED = [
  "bunting",
  "emblem",
  "crucifix",
  "swastika",
  "menorah",
  "rosary",
  "crescent",
  "pentagram",
  "ensign",
  "national flag",
  "star of david",
];

function sourceFiles(dir: string): string[] {
  const found: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) found.push(...sourceFiles(path));
    else if (/\.(tsx|ts|css)$/.test(name) && !name.endsWith(".test.ts")) found.push(path);
  }
  return found;
}

describe("theme pack", () => {
  it("does not name political, ideological, or religious iconography", () => {
    const root = dirname(fileURLToPath(import.meta.url));
    const hits: string[] = [];
    for (const path of sourceFiles(root)) {
      const text = readFileSync(path, "utf8").toLowerCase();
      for (const word of BANNED) {
        if (text.includes(word)) hits.push(`${path} contains "${word}"`);
      }
      if (/\bflags?\b/.test(text)) hits.push(`${path} contains "flag"`);
    }
    expect(hits).toEqual([]);
  });
});
