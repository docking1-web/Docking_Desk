import type { BotAppearance, BotSnapshot, LevelCard, World } from "../engine/types";
import type { Activity } from "../feed/types";

/**
 * What today's single-character themes know how to draw.
 * `appearance` is passed through even when a theme keeps its own costume,
 * so a later picker can set a look without a new scene API.
 */
export interface SceneProps {
  activity: Activity;
  title: string;
  reduced: boolean;
  tag: string;
  needsYou: boolean;
  levels?: LevelCard;
  /** Tag that belongs to `levels`, which can outlive the current task. */
  levelsTag?: string;
  appearance?: BotAppearance;
  /** Full room, the 360×203 pop-out, or the round portrait. */
  view?: "full" | "pop" | "orb";
}

export interface SceneView {
  botId: string;
  activity: Activity;
  title: string;
  tag: string;
  needsYou: boolean;
  levels?: LevelCard;
  levelsTag?: string;
  appearance?: BotAppearance;
}

/** Map the generic action back onto the pose vocabulary the six themes already use. */
export function activityFromBot(bot: BotSnapshot): Activity {
  switch (bot.action) {
    case "sleep":
      return "sleeping";
    case "idle":
      return "idle";
    case "read":
      return "reading";
    case "draw":
    case "plan":
    case "code":
      return "drawing";
    case "watch":
      return "watching";
    case "alert":
      return "break-check";
    case "scan":
      return "scanning";
    case "grade":
      return "grading";
    case "talk":
      return "reading";
    case "wait":
      return "watching";
    case "work":
      return "reading";
    default: {
      const exhaustive: never = bot.action;
      return exhaustive;
    }
  }
}

/** The focused bot, in the shape the current themes render. Null before any event. */
export function presentWorld(world: World): SceneView | null {
  if (!world.focusId) return null;
  const bot = world.bots[world.focusId];
  if (!bot) return null;
  return {
    botId: bot.id,
    activity: activityFromBot(bot),
    title: bot.title,
    tag: bot.tag,
    needsYou: bot.needsHuman,
    levels: bot.payload?.levels,
    levelsTag: bot.levelsTag,
    appearance: bot.appearance,
  };
}
