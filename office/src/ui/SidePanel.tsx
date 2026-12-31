import type { HumanAsk } from "../engine/types";
import type { DeskEvent } from "../feed/types";
import { ACTIVITY_LABEL } from "../feed/types";
import { formatEt } from "../feed/time";

const RULES = [
  "A stale checklist item is dropped when it is more than 90 minutes old.",
  "At most one follow-up note goes out in a day.",
  "The desk holds if a note was filed in the last 45 minutes.",
  "A note never repeats a checklist item that is already done.",
  "Special alerts are capped at two a day, scanned near 10:15 AM and 2:15 PM ET.",
  "Every post is a draft until a person approves it. This page cannot approve or send.",
];

export function SidePanel({
  event,
  events,
  ask,
  onSeek,
  onAnswer,
}: {
  event: DeskEvent;
  events: DeskEvent[];
  ask?: HumanAsk;
  onSeek: (minute: number) => void;
  onAnswer: (choiceId: string, label: string) => void;
}) {
  return (
    <aside className="side">
      <p className="eyebrow">{event.tag}</p>
      <h2>{event.title}</h2>
      <p className="activity-line">{ACTIVITY_LABEL[event.activity]}</p>
      <p className="detail">{event.detail}</p>
      {event.notes && (
        <dl className="notes">
          <div>
            <dt>Line</dt>
            <dd>{event.notes.line}</dd>
          </div>
          <div>
            <dt>Up</dt>
            <dd>{event.notes.up.join(" · ")}</dd>
          </div>
          <div>
            <dt>Down</dt>
            <dd>{event.notes.down.join(" · ")}</dd>
          </div>
          <div>
            <dt>Invalidation</dt>
            <dd>{event.notes.invalidation}</dd>
          </div>
        </dl>
      )}
      {event.draft && (
        <figure className="draft">
          <figcaption>
            {event.draft.kind === "verbatim" ? "Draft text from the sample" : "Posts-log snippet"}
            <span>{event.draft.source}</span>
          </figcaption>
          <pre>{event.draft.text}</pre>
          <p className="draft-note">
            Shown here only. The studio is a viewer: it shows what each bot is doing.
          </p>
        </figure>
      )}
      {ask?.choices && ask.choices.length > 0 && (
        <div className="choices" role="group" aria-label={ask.question}>
          <p className="choices-q">{ask.question}</p>
          <div className="choices-row">
            {ask.choices.map((choice) => (
              <button key={choice.id} type="button" className="ghost" onClick={() => onAnswer(choice.id, choice.label)}>
                {choice.label}
              </button>
            ))}
          </div>
        </div>
      )}
      <ol className="agenda">
        {events.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              className={item.id === event.id ? "on" : ""}
              onClick={() => onSeek(item.minute)}
            >
              <time>{formatEt(item.minute).replace(" ET", "")}</time>
              <span>{item.title}</span>
            </button>
          </li>
        ))}
      </ol>
      <details className="rules">
        <summary>How a task becomes a draft</summary>
        <ul>
          {RULES.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </details>
    </aside>
  );
}
