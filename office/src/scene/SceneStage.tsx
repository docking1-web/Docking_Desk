import { memo } from "react";
import { ACTIVITY_LABEL, type Activity } from "../feed/types";
import { sceneFor, type ThemeId } from "./themes";
import { THEMES } from "./themes";

export const SceneStage = memo(function SceneStage({
  theme,
  activity,
  needsYou,
  title,
  reduced,
}: {
  theme: ThemeId;
  activity: Activity;
  needsYou: boolean;
  title: string;
  reduced: boolean;
}) {
  const Scene = sceneFor(theme);
  const meta = THEMES.find((item) => item.id === theme);
  const name = meta?.name ?? "Office";
  const tape = `${title}  ·  ${ACTIVITY_LABEL[activity]}  ·  draft only  ·  not financial advice`;
  return (
    <div className={`stage theme-${theme} act-${activity}${needsYou ? " needs-you" : ""}`}>
      <svg viewBox="0 0 1000 640" role="img" aria-label={`${name}. The agent is ${ACTIVITY_LABEL[activity]}.`}>
        <Scene activity={activity} title={title} reduced={reduced} />
      </svg>
      {theme === "cyberpunk" && <div className="fx-rain" aria-hidden="true" />}
      <div className="stage-caption">
        <span className="dot" aria-hidden="true" />
        <span>{ACTIVITY_LABEL[activity]}</span>
        {needsYou && <span className="needs">Needs you</span>}
      </div>
      <div className="tape" aria-hidden="true">
        <div className="tape-track">
          <span>{tape}</span>
          <span>{tape}</span>
        </div>
      </div>
    </div>
  );
});
