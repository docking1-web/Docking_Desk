import { BOT_ANSWER_SCHEMA, type BotAnswer } from "../adapters/botStatusV1";

const memory: BotAnswer[] = [];
let answerUrl: string | undefined = typeof import.meta !== "undefined" ? import.meta.env?.VITE_ANSWER_URL : undefined;

export function setAnswerUrl(url: string | undefined) {
  answerUrl = url?.trim() || undefined;
}

export function getAnswerUrl(): string | undefined {
  return answerUrl;
}

export function listAnswers(): BotAnswer[] {
  return memory.slice();
}

export function clearAnswers() {
  memory.length = 0;
}

export function recordAnswer(input: Omit<BotAnswer, "schema">): BotAnswer {
  const row: BotAnswer = { schema: BOT_ANSWER_SCHEMA, ...input };
  memory.push(row);
  const url = answerUrl || import.meta.env.VITE_ANSWER_URL;
  if (url) {
    void fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(row),
    }).catch(() => {
      /* The in-memory sink still holds the reply if the post fails. */
    });
  }
  return row;
}

export function answerFor(questionId: string): BotAnswer | undefined {
  for (let i = memory.length - 1; i >= 0; i--) {
    if (memory[i]?.questionId === questionId) return memory[i];
  }
  return undefined;
}
