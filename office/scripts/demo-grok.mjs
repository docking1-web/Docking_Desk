#!/usr/bin/env node
/**
 * Short live sequence against the local bridge:
 * idle → working at the desk → carrying / collaborating → waiting Yes/No → rest.
 */
const base = (process.env.BRIDGE_URL || "http://127.0.0.1:4177").replace(/\/$/, "");
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function push(body) {
  const response = await fetch(`${base}/bot-status`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(await response.text());
  console.log(`${body.state}: ${body.activity}`);
}

async function main() {
  const grok = { id: "grok", name: "Grok", look: "coral", project: "Bot Scenes" };
  await push({ ...grok, state: "idle", activity: "Waking from rest" });
  await wait(2500);
  await push({ ...grok, state: "working", activity: "Reviewing notes at the desk", progress: 0.35 });
  await wait(3500);
  await push({ ...grok, state: "working", activity: "Carrying a folded envelope to the pinboard", progress: 0.6 });
  await wait(3500);
  await push({
    ...grok,
    state: "waiting",
    activity: "Draft is ready for a yes or no",
    progress: 1,
    question: {
      id: "q-grok-demo",
      text: "File the studio notes?",
      options: [
        { id: "yes", label: "Yes" },
        { id: "no", label: "No" },
      ],
    },
  });
  await wait(8000);
  await push({ ...grok, state: "done", activity: "Notes filed", progress: 1 });
  await wait(2500);
  await push({ ...grok, state: "idle", activity: "Back to rest" });
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
