/** Activity feed for the office. A live routine can publish the same schema. */

export const ACTIVITIES = [
  "sleeping",
  "reading",
  "drawing",
  "watching",
  "break-check",
  "scanning",
  "grading",
  "idle",
] as const;

export type Activity = (typeof ACTIVITIES)[number];

export interface LevelCard {
  line: string;
  up: string[];
  down: string[];
  invalidation: string;
}

export interface DraftCard {
  /** verbatim is copied from a sample file. snippet is a posts-log excerpt. */
  kind: "verbatim" | "snippet";
  source: string;
  text: string;
}

export interface DeskEvent {
  id: string;
  /** Minutes from midnight in America/New_York. */
  minute: number;
  activity: Activity;
  title: string;
  detail: string;
  needsYou: boolean;
  tag: string;
  levels?: LevelCard;
  draft?: DraftCard;
}

export interface DeskDay {
  schema: "docking-desk.feed.v1";
  date: string;
  timezone: string;
  title: string;
  source: string;
  note: string;
  events: DeskEvent[];
}

export interface FeedSource {
  /** "sample" for the bundled day, or whatever a live publisher calls itself. */
  readonly id: string;
  load(): Promise<DeskDay>;
}

export const ACTIVITY_LABEL: Record<Activity, string> = {
  sleeping: "Sleeping",
  reading: "Reading premarket data",
  drawing: "Drawing levels",
  watching: "Watching for a break",
  "break-check": "Checking a level break",
  scanning: "Scanning for a news move",
  grading: "Grading the scorecard",
  idle: "Idle",
};
