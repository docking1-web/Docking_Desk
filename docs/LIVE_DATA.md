# Live bot data

Bot Scenes is a **personal dashboard** first. There is no official API to read Grok Bot (or consumer ChatGPT / Claude) activity, so **bots push their own status**. A later X showcase, embeddable widget, or theme shop can reuse this same feed; nothing is public by default.

This note is the producer contract. The viewer already has an event-driven engine on [PR #2](https://github.com/docking1-web/Docking_Desk/pull/2) (`office/src/engine`, schema `scene-events.v1`). A thin adapter turns the snapshot below into those events. Prior art: Cubicle-style JSON feeds and “the user pushes, the office does not pull from the vendor” in `/workspace/x_posts/ai_office_app_research.md`.

## Status schema (`bot-status.v1`)

One JSON document, UTF-8. Unknown fields are ignored. `state` is exactly one of `idle`, `working`, `waiting`, `done`, `error`. `look` is a look id the theme understands (not an image). `progress` is 0–1 when known. Timestamps are ISO-8601 with a zone offset.

```json
{
  "schema": "bot-status.v1",
  "updated": "2026-12-05T21:40:00-05:00",
  "bots": [
    {
      "id": "desk-bot",
      "name": "Desk",
      "look": "blob-amber",
      "project": "Morning plan",
      "state": "waiting",
      "activity": "Draft is ready for a yes or no",
      "progress": 1,
      "question": {
        "id": "q-2026-12-05-draft",
        "text": "Post this draft?",
        "options": [
          { "id": "yes", "label": "Yes" },
          { "id": "no", "label": "No" }
        ]
      },
      "started": "2026-12-05T08:15:00-05:00",
      "updated": "2026-12-05T08:40:00-05:00"
    },
    {
      "id": "coder",
      "name": "Coder",
      "look": "blob-teal",
      "project": "Scene engine",
      "state": "working",
      "activity": "Writing the status adapter",
      "progress": 0.4,
      "updated": "2026-12-05T21:39:48-05:00"
    }
  ]
}
```

Rules: `id` is stable. `waiting` should include a `question` with at least Yes and No. Omit `question` in every other state. A bot that has nothing to say can be `idle` with a short `activity` or none. Do not put secrets, tokens, emails, or raw tool logs in this file.

## Transport

**P1 (now):** the page **polls** a local file or HTTP endpoint (for example `office/public/data/status.json`, overridable with `VITE_STATUS_URL`). Default interval **3 s**, with backoff on error. Use `ETag` / `If-Modified-Since` when the host supports them. Same-origin first; a remote URL is opt-in.

**Later:** the same document can arrive by push (webhook into a tiny local relay, EventSource, or WebSocket). The adapter does not change. Do not wait on a vendor API that does not exist.

## Answers

The person answers in the scene (Yes/No, later voice). The engine records a `reply` event. The page then writes that reply to an **answer sink** the bot reads:

- P1: a sibling file, `answers.json`, append-only, or a `POST` to `VITE_ANSWER_URL`.
- Each row: `{ "schema": "bot-answer.v1", "questionId", "botId", "choiceId", "answer", "source": "touch"|"voice"|"text", "at" }`.

The bot’s next status update must clear the question and move `state` off `waiting`. If it does not, the scene keeps showing the unanswered question. Replies stay on this machine unless the user turns on a later relay.

## Staleness

Compare `bot.updated` (else the document’s `updated`) to the dashboard clock.

| Age | Scene |
| --- | --- |
| Fresh (default: under **90 s**) | Show the stated state |
| Stale (90 s–15 min) | Dim, treat as `idle`, label “last seen …” |
| Offline (over **15 min**, or the file is missing) | `offline` in the strip, no false “working” motion |

A bot may also send the engine a `ttlS` on the mapped event; the PR #2 reducer already falls back to `idle` when that TTL expires. A `waiting` question does not auto-dismiss just because the row is stale; it stays until answered or the bot withdraws it.

## Privacy

Nothing is public by default. The status file and answer file stay on the user’s machine or a URL they chose.

**Showcase mode** (for a later X clip or public demo) is a redacted view of the same feed, not a second pipeline: drop `activity` detail, `question` text, draft payloads, and any trading levels; keep state, color, and a generic label (“Desk”, “Coder”, or “Bot A”). Never ship tokens or personal identifiers. Keep this product visually and in copy separate from the SPX / Bitcoin trading desk when it is on display.

A future widget would be given only the redacted snapshot, and only if the user opts in.

## Mapping onto the PR #2 engine

`bot-status.v1` is a **current snapshot**. `scene-events.v1` is an **event log** the engine folds (`load`, `push`, `answer` in `office/src/engine`). The adapter, on each new snapshot:

1. For every bot, `push` an `activity` event: `bot.id` / `name`, `appearance.avatar` ← `look`, `project`, `state` (`waiting` maps to engine `waiting`), `title` ← `activity`, `intensity` or `payload.progress` ← `progress`, `ts` / `minute` from `updated`.
2. If `state === "waiting"` and a question is present, also `push` a `needs_human` event (`question`, `choices`, `eventId` ← `question.id`).
3. Skip a bot whose payload is unchanged (same `updated` and `question.id`).
4. On a tap, call `engine.answer({ botId, choiceId, source })`, then write the answer sink.
5. Map stale / offline as above. Engine-only states (`blocked`, `offline`) may appear after this mapping; producers do not have to send them.

The sample trading day can keep playing from `docking-desk.feed.v1` until a live file is configured. Live clock mode already follows Eastern time; a live status poll should run in that mode, not as a replay scrub.

## Phased plan

| Phase | What ships | Done when |
| --- | --- | --- |
| **P1** | A mock `status.json` and `answers.json` (or in-memory equivalents) the office polls and writes. Two or more invented bots, one `waiting`. | The scene follows the file; Yes/No lands in the answer file; staleness is visible if you freeze `updated`. |
| **P2** | One real bot you own pushes the same schema (a Grok Bot routine writing the file, or a small local hook). | That bot’s real waiting / working / done shows up, and its process reads the answer. |
| **P3** | Several bots share one document. | The strip and the scene stay readable; stale bots dim independently; no cross-talk of answers. |

A documented Claude Code hook, an OpenClaw connector, and any hosted relay wait until after P3 and a clear yes.
