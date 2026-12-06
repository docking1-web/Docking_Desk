import { useEffect, useRef } from "react";
import type { Engine } from "../engine/engine";
import { SceneStage } from "../scene/SceneStage";
import { presentWorld } from "../scene/present";
import { THEMES, type ThemeId } from "../scene/themes";
import { useChromeIdle, useEngineSnapshot, useFullscreen, usePrefersReducedMotion } from "./hooks";

/** The scene alone: the fallback popup, and the picture-in-picture window. */
export function SceneShell({
  engine,
  theme,
  error,
  onTheme,
}: {
  engine: Engine;
  theme: ThemeId;
  error: string | null;
  onTheme: (theme: ThemeId) => void;
}) {
  const snap = useEngineSnapshot(engine);
  const reduced = usePrefersReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const fullscreen = useFullscreen(rootRef);
  const idle = useChromeIdle(rootRef, true);
  const scene = presentWorld(snap.world);
  const ask = scene ? snap.world.bots[scene.botId]?.ask : undefined;
  const choices = ask?.choices ?? [];

  useEffect(() => {
    const view = rootRef.current?.ownerDocument.defaultView ?? window;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLElement && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if (event.key === "f" || event.key === "F") {
        event.preventDefault();
        fullscreen.toggle();
      } else if (event.key === " ") {
        event.preventDefault();
        engine.togglePlay();
      } else if (event.key === "l" || event.key === "L") {
        engine.followLive();
      } else if (event.key >= "1" && event.key <= "6") {
        const next = THEMES[Number(event.key) - 1];
        if (next) onTheme(next.id);
      }
    };
    view.addEventListener("keydown", onKey);
    return () => view.removeEventListener("keydown", onKey);
  }, [engine, fullscreen.toggle, onTheme]);

  const className = [
    "app",
    "popout",
    idle ? "chrome-idle" : "",
    fullscreen.active ? "is-fullscreen" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div ref={rootRef} className={className} data-theme={theme} data-mode={snap.mode}>
      <div className="scene-screen">
        {error && (
          <p className="banner" role="alert">
            {error}
          </p>
        )}
        {!scene && !error && <p className="banner">Opening the sample day…</p>}
        {scene && (
          <div className="stage-slot">
            <SceneStage theme={theme} scene={scene} reduced={reduced} minute={snap.minute} />
          </div>
        )}
        {scene && choices.length > 0 && ask && (
          <div className="pop-choices" role="group" aria-label={ask.question}>
            {choices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                className="ghost"
                onClick={() =>
                  engine.answer({ botId: scene.botId, choiceId: choice.id, answer: choice.label, source: "touch" })
                }
              >
                {choice.label}
              </button>
            ))}
          </div>
        )}
        <div className={`pop-controls${idle ? " is-idle" : ""}`}>
          <button type="button" className="ghost" aria-pressed={snap.mode === "live"} onClick={() => engine.followLive()}>
            Live
          </button>
          <button type="button" className="play" aria-pressed={snap.playing} onClick={() => engine.togglePlay()}>
            {snap.playing ? "Pause" : "Play"}
          </button>
          <button type="button" className="ghost" aria-pressed={fullscreen.active} onClick={fullscreen.toggle}>
            {fullscreen.active ? "Exit full screen" : "Full screen"}
          </button>
        </div>
      </div>
    </div>
  );
}
