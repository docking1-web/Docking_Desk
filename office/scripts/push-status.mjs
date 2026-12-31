#!/usr/bin/env node
/**
 * Push one bot-status.v1 row, or delete a bot, against the local bridge.
 *
 *   node scripts/push-status.mjs --id grok --name Grok --state working --activity "Reviewing notes" --project "Bot Scenes"
 *   node scripts/push-status.mjs --delete --id grok
 */
const args = process.argv.slice(2);

function flag(name) {
  const index = args.indexOf(`--${name}`);
  if (index === -1) return undefined;
  return args[index + 1];
}

function has(name) {
  return args.includes(`--${name}`);
}

const base = (process.env.BRIDGE_URL || "http://127.0.0.1:4177").replace(/\/$/, "");

async function main() {
  if (has("delete")) {
    const id = flag("id");
    if (!id) throw new Error("--delete needs --id");
    const response = await fetch(`${base}/bot-status/${encodeURIComponent(id)}`, { method: "DELETE" });
    const body = await response.text();
    if (!response.ok) throw new Error(body || `delete failed (${response.status})`);
    console.log(body);
    return;
  }
  const id = flag("id");
  if (!id) throw new Error("--id is required");
  const payload = {
    id,
    name: flag("name"),
    look: flag("look"),
    state: flag("state") || "idle",
    activity: flag("activity"),
    project: flag("project"),
  };
  const progress = flag("progress");
  if (progress !== undefined) payload.progress = Number(progress);
  const question = flag("question");
  if (payload.state === "waiting") {
    payload.question = {
      id: flag("question-id") || `q-${id}`,
      text: question || "Continue?",
      options: [
        { id: "yes", label: "Yes" },
        { id: "no", label: "No" },
      ],
    };
  }
  const response = await fetch(`${base}/bot-status`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await response.text();
  if (!response.ok) throw new Error(body || `push failed (${response.status})`);
  console.log(body);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
