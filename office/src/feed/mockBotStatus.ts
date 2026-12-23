import { BOT_STATUS_SCHEMA, type BotStatusDoc, type StatusBot } from "../adapters/botStatusV1";
import { answerFor } from "./answers";
import { formatIso } from "../engine/time";

const ZONE = "America/New_York";

const YES_NO = [
  { id: "yes", label: "Yes" },
  { id: "no", label: "No" },
];

interface MockClock {
  now: () => Date;
  startedAt: number;
  stamps: Map<string, { key: string; updated: string }>;
}

function stamp(now: Date): string {
  return formatIso(now.getTime(), ZONE);
}

function bot(partial: StatusBot, now: Date, clock: MockClock): StatusBot {
  const key = `${partial.state}|${partial.activity ?? ""}|${partial.question?.id ?? ""}|${partial.progress ?? ""}`;
  const previous = clock.stamps.get(partial.id);
  const updated = previous && previous.key === key ? previous.updated : stamp(now);
  clock.stamps.set(partial.id, { key, updated });
  return { ...partial, updated };
}

/**
 * In-browser bot-status.v1 document. Tasks stay on software, design, research, and docs.
 * A waiting question stays until the answer sink has a matching reply.
 */
export function readMockBotStatus(clock: MockClock = createMockClock()): BotStatusDoc {
  const now = clock.now();
  const elapsed = Math.max(0, now.getTime() - clock.startedAt);
  const phase = Math.floor(elapsed / 4000) % 6;
  const cycle = Math.floor(elapsed / 24000);
  const questionId = `q-style-${cycle}`;
  const answered = answerFor(questionId);

  const deskWaiting = phase >= 1 && !answered;
  const desk: StatusBot = deskWaiting
    ? bot(
        {
          id: "desk",
          name: "Desk",
          look: "blob-amber",
          project: "Style notes",
          state: "waiting",
          activity: "Draft is ready for a yes or no",
          progress: 1,
          question: {
            id: questionId,
            text: cycle % 2 === 0 ? "Publish the style notes?" : "Keep the shorter heading?",
            options: YES_NO,
          },
        },
        now,
        clock,
      )
    : bot(
        {
          id: "desk",
          name: "Desk",
          look: "blob-amber",
          project: "Style notes",
          state: answered ? (phase >= 4 ? "idle" : "working") : phase === 0 ? "idle" : "working",
          activity: answered
            ? answered.choiceId === "no"
              ? "Holding the notes after a no"
              : "Filing the approved notes"
            : phase === 0
              ? "Waiting for the next notes pass"
              : "Editing the layout notes",
          progress: answered ? 0.8 : 0.3,
        },
        now,
        clock,
      );

  const coderWorking = phase !== 5;
  const coder: StatusBot = bot(
    {
      id: "coder",
      name: "Coder",
      look: "blob-teal",
      project: "Scene engine",
      state: coderWorking ? "working" : "idle",
      activity: coderWorking ? "Writing the status adapter" : "Adapter pass is idle",
      progress: coderWorking ? Math.min(0.95, 0.25 + (phase % 4) * 0.18) : undefined,
    },
    now,
    clock,
  );

  const research: StatusBot = bot(
    {
      id: "research",
      name: "Research",
      look: "blob-sage",
      project: "Docs review",
      state: phase === 1 || phase === 4 ? "working" : phase === 3 ? "done" : "idle",
      activity:
        phase === 1 || phase === 4
          ? "Reading the layout checklist"
          : phase === 3
            ? "Checklist notes are ready"
            : "Waiting on the next doc pass",
      progress: phase === 1 || phase === 4 ? 0.45 : phase === 3 ? 1 : undefined,
    },
    now,
    clock,
  );

  return {
    schema: BOT_STATUS_SCHEMA,
    updated: stamp(now),
    bots: [desk, coder, research],
  };
}

export function createMockClock(now: () => Date = () => new Date()): MockClock {
  return { now, startedAt: now().getTime(), stamps: new Map() };
}
