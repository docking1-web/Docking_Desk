import type { BotSnapshot, BotStateName } from "../engine/types";

const LOOKS = ["coral", "mint", "plum", "steel", "rose", "sage", "apricot", "ochre", "lavender"];
const NAMES = ["Coral", "Mint", "Plum", "Steel", "Rose", "Sage", "Apricot", "Ochre", "Lavender"];
const STATES: BotStateName[] = ["working", "waiting", "idle", "working", "done", "working", "idle", "working", "waiting"];

export const DEMO_BOT_MAX = 9;
export const DEMO_BOT_MIN = 1;

export function clampDemoCount(count: number): number {
  return Math.max(DEMO_BOT_MIN, Math.min(DEMO_BOT_MAX, count));
}

function extraBot(index: number): BotSnapshot {
  const state = STATES[index % STATES.length] ?? "working";
  const waiting = state === "waiting";
  return {
    id: `demo-${index + 1}`,
    name: NAMES[index % NAMES.length],
    appearance: { avatar: LOOKS[index % LOOKS.length] },
    state,
    action: waiting ? "wait" : state === "working" ? "work" : "idle",
    tag: "Studio",
    title: waiting
      ? "Needs a yes or no"
      : state === "working"
        ? index % 2 === 0
          ? "Sketching layout notes"
          : "Reviewing the docs checklist"
        : "Resting on a cushion",
    detail: "",
    since: new Date().toISOString(),
    sinceEpoch: Date.now(),
    needsHuman: waiting,
    ask: waiting
      ? {
          eventId: `demo-q-${index + 1}`,
          question: "Keep this layout?",
          choices: [
            { id: "yes", label: "Yes" },
            { id: "no", label: "No" },
          ],
          askedAt: new Date().toISOString(),
        }
      : undefined,
  };
}

function withoutAsk(bot: BotSnapshot): BotSnapshot {
  if (!bot.ask) return bot;
  return { ...bot, ask: undefined, needsHuman: false, state: bot.state === "waiting" ? "working" : bot.state };
}

/** Visible roster for Sample Day and Live Mock demo grow/shrink. */
export function rosterForDemo(feedBots: BotSnapshot[], visibleCount: number, answered: ReadonlySet<string> = new Set()): BotSnapshot[] {
  const count = clampDemoCount(visibleCount);
  const source =
    feedBots.length === 0
      ? Array.from({ length: count }, (_, index) => extraBot(index))
      : count <= feedBots.length
        ? feedBots.slice(0, count)
        : [...feedBots, ...Array.from({ length: count - feedBots.length }, (_, i) => extraBot(feedBots.length + i))];
  return source.map((bot) => (bot.ask && answered.has(bot.ask.eventId) ? withoutAsk(bot) : bot));
}
