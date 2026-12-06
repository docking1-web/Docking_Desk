import { memo } from "react";
import { ACTIVITY_LABEL } from "../feed/types";
import { formatEt } from "../feed/time";
import type { SceneView } from "./present";
import { DESK_SKIN } from "./skin";
import { sceneFor, THEMES, type ThemeId } from "./themes";

export const SceneStage = memo(function SceneStage({
  theme,
  scene,
  reduced,
  minute,
}: {
  theme: ThemeId;
  scene: SceneView;
  reduced: boolean;
  minute: number;
}) {
  const Scene = sceneFor(theme);
  const meta = THEMES.find((item) => item.id === theme);
  const name = meta?.name ?? "Office";
  const { activity, title, needsYou, tag, levels, levelsTag, appearance } = scene;
  const tape = [title, tag, ACTIVITY_LABEL[activity], DESK_SKIN.tapeNote].filter(Boolean).join("  ·  ");
  return (
    <div className={`stage theme-${theme} act-${activity}${needsYou ? " needs-you" : ""}`} data-bot={scene.botId}>
      <svg viewBox="0 0 1000 640" preserveAspectRatio="xMidYMid meet" role="img" aria-label={`${name}. The agent is ${ACTIVITY_LABEL[activity]}.`}>
        <Scene
          activity={activity}
          title={title}
          reduced={reduced}
          tag={tag}
          needsYou={needsYou}
          levels={levels}
          levelsTag={levelsTag}
          appearance={appearance}
        />
      </svg>
      {theme === "cyberpunk" && <div className="fx-rain" aria-hidden="true" />}
      <div className="stage-caption">
        <span className="dot" aria-hidden="true" />
        <span>{ACTIVITY_LABEL[activity]}</span>
        {tag && <span className="caption-tag">{tag}</span>}
        <span className="caption-clock">{formatEt(minute)}</span>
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
