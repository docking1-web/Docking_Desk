import { lazy, memo, Suspense, useEffect, useRef, useState } from "react";
import type { BotSnapshot } from "../engine/types";
import { ACTIVITY_LABEL } from "../feed/types";
import { hideSvgLabels } from "../view/layout";
import { useSceneBacking } from "../view/useBacking";
import { OrbFace } from "./OrbFace";
import type { AskAnchor } from "./papercraft/RoomCanvas";

const RoomCanvas = lazy(() => import("./papercraft/RoomCanvas").then((mod) => ({ default: mod.RoomCanvas })));
import { PapercraftOrb } from "./themes/Papercraft";
import type { SceneView } from "./present";
import { DESK_SKIN } from "./skin";
import { sceneFor, THEMES, type ThemeId } from "./themes";

export type StageView = "full" | "pop" | "orb";

export const SceneStage = memo(function SceneStage({
  theme,
  scene,
  reduced,
  view,
  onOrbTap,
  caption,
  bots = [],
  onPaperAsks,
}: {
  theme: ThemeId;
  scene: SceneView;
  reduced: boolean;
  view: StageView;
  onOrbTap?: () => void;
  caption?: string;
  bots?: BotSnapshot[];
  onPaperAsks?: (asks: AskAnchor[]) => void;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(view !== "full");
  useSceneBacking(stageRef);
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const viewWindow = el.ownerDocument.defaultView ?? window;
    const apply = () => setCompact(hideSvgLabels(el.clientWidth, el.clientHeight));
    apply();
    const observer = new viewWindow.ResizeObserver(apply);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const Scene = sceneFor(theme);
  const meta = THEMES.find((item) => item.id === theme);
  const name = meta?.name ?? "Office";
  const { activity, title, needsYou, tag, notes, notesTag, appearance } = scene;
  const tape = [title, tag, ACTIVITY_LABEL[activity], DESK_SKIN.tapeNote].filter(Boolean).join("  ·  ");
  const paperRoom = theme === "papercraft" && view !== "orb";
  return (
    <div
      ref={stageRef}
      className={`stage theme-${theme} act-${activity}${needsYou ? " needs-you" : ""}${compact ? " stage-compact" : ""}`}
      data-bot={scene.botId}
    >
      <div className="scene-raster">
        {view === "orb" ? (
          theme === "papercraft" ? (
            <PapercraftOrb needsYou={needsYou} />
          ) : (
            <OrbFace theme={theme} needsYou={needsYou} />
          )
        ) : paperRoom ? (
          <Suspense fallback={null}>
            <RoomCanvas bots={bots} paused={reduced} onAsks={onPaperAsks} cover={view === "pop"} />
          </Suspense>
        ) : (
          <svg
            className="scene-swap"
            viewBox={theme === "papercraft" ? "-160 -90 1920 1080" : "0 0 1000 640"}
            preserveAspectRatio={compact && view === "full" ? "xMidYMin meet" : "xMidYMid meet"}
            role="img"
            aria-label={`${name}. The agent is ${caption || ACTIVITY_LABEL[activity]}.`}
          >
            <Scene
              activity={activity}
              title={title}
              reduced={reduced}
              tag={tag}
              needsYou={needsYou}
              notes={notes}
              notesTag={notesTag}
              appearance={appearance}
              view={view}
            />
          </svg>
        )}
        {view === "full" && theme === "cyberpunk" && <div className="fx-rain" aria-hidden="true" />}
        {compact && view !== "orb" && !paperRoom && (
          <p className="stage-summary">
            {[tag, notes?.line, caption || ACTIVITY_LABEL[activity]].filter(Boolean).join(" · ")}
          </p>
        )}
        {view === "full" && !paperRoom && (
          <div className="tape" aria-hidden="true">
            <div className="tape-track">
              <span>{tape}</span>
              <span>{tape}</span>
            </div>
          </div>
        )}
      </div>
      {view === "orb" && onOrbTap && (
        <button type="button" className="orb-hit" aria-label="Open the question" onClick={onOrbTap} />
      )}
    </div>
  );
});
