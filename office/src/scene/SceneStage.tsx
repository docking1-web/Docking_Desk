import { memo, useRef } from "react";
import { ACTIVITY_LABEL } from "../feed/types";
import { useSceneBacking } from "../view/useBacking";
import { OrbFace } from "./OrbFace";
import type { SceneView } from "./present";
import { DESK_SKIN } from "./skin";
import { sceneFor, THEMES, type ThemeId } from "./themes";

export type StageView = "full" | "pop" | "orb";

export const SceneStage = memo(function SceneStage({
  theme,
  scene,
  reduced,
  view,
}: {
  theme: ThemeId;
  scene: SceneView;
  reduced: boolean;
  view: StageView;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  useSceneBacking(stageRef);
  const Scene = sceneFor(theme);
  const meta = THEMES.find((item) => item.id === theme);
  const name = meta?.name ?? "Office";
  const { activity, title, needsYou, tag, levels, levelsTag, appearance } = scene;
  const tape = [title, tag, ACTIVITY_LABEL[activity], DESK_SKIN.tapeNote].filter(Boolean).join("  ·  ");
  return (
    <div
      ref={stageRef}
      className={`stage theme-${theme} act-${activity}${needsYou ? " needs-you" : ""}`}
      data-bot={scene.botId}
    >
      <div className="scene-raster">
        {view === "orb" ? (
          <OrbFace theme={theme} needsYou={needsYou} />
        ) : (
          <svg
            className="scene-swap"
            viewBox="0 0 1000 640"
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label={`${name}. The agent is ${ACTIVITY_LABEL[activity]}.`}
          >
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
        )}
        {view === "full" && theme === "cyberpunk" && <div className="fx-rain" aria-hidden="true" />}
        {view === "full" && (
          <div className="tape" aria-hidden="true">
            <div className="tape-track">
              <span>{tape}</span>
              <span>{tape}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
