import { spawn, type ChildProcess } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const port = 4188;
const base = `http://127.0.0.1:${port}`;

let child: ChildProcess | undefined;

async function waitForBridge() {
  const start = Date.now();
  while (Date.now() - start < 4000) {
    try {
      const response = await fetch(`${base}/status.json`);
      if (response.ok) return;
    } catch {
      /* still booting */
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error("bridge did not start");
}

describe("status bridge HTTP", () => {
  beforeAll(async () => {
    child = spawn(process.execPath, [join(root, "scripts/status-bridge.mjs")], {
      env: { ...process.env, PORT: String(port) },
      stdio: "ignore",
    });
    await waitForBridge();
  });

  afterAll(() => {
    child?.kill("SIGTERM");
  });

  it("handles CORS preflight and upserts bot-status.v1 rows", async () => {
    const preflight = await fetch(`${base}/status.json`, {
      method: "OPTIONS",
      headers: { Origin: "http://127.0.0.1:5173", "Access-Control-Request-Method": "GET" },
    });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-origin")).toBe("http://127.0.0.1:5173");

    const posted = await fetch(`${base}/bot-status`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://localhost:4173" },
      body: JSON.stringify({
        id: "grok",
        name: "Grok",
        look: "coral",
        state: "working",
        activity: "Reviewing notes",
        project: "Bot Scenes",
        progress: 0.4,
      }),
    });
    expect(posted.ok).toBe(true);

    const status = await fetch(`${base}/status.json`);
    const doc = (await status.json()) as { schema: string; bots: Array<{ id: string; state: string }> };
    expect(doc.schema).toBe("bot-status.v1");
    expect(doc.bots.some((bot) => bot.id === "grok" && bot.state === "working")).toBe(true);
  });

  it("records answers and deletes a bot", async () => {
    await fetch(`${base}/bot-status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: "grok",
        name: "Grok",
        state: "waiting",
        activity: "Needs a yes or no",
        question: {
          id: "q-grok-demo",
          text: "File the studio notes?",
          options: [
            { id: "yes", label: "Yes" },
            { id: "no", label: "No" },
          ],
        },
      }),
    });
    const answered = await fetch(`${base}/answer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        schema: "bot-answer.v1",
        questionId: "q-grok-demo",
        botId: "grok",
        choiceId: "yes",
        answer: "Yes",
        source: "touch",
        at: new Date().toISOString(),
      }),
    });
    expect(answered.ok).toBe(true);
    const answers = (await (await fetch(`${base}/answers.json`)).json()) as { answers: Array<{ questionId: string }> };
    expect(answers.answers.some((row) => row.questionId === "q-grok-demo")).toBe(true);

    const removed = await fetch(`${base}/bot-status/grok`, { method: "DELETE" });
    expect(removed.ok).toBe(true);
    const status = (await (await fetch(`${base}/status.json`)).json()) as { bots: Array<{ id: string }> };
    expect(status.bots.some((bot) => bot.id === "grok")).toBe(false);
  });
});
