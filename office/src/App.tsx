import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { eventAt, formatClock, formatLongDate } from "./feed/time";
import { SceneStage } from "./scene/SceneStage";
import { presentWorld } from "./scene/present";
import { THEMES, type ThemeId } from "./scene/themes";
import { Scrubber } from "./ui/Scrubber";
import { SidePanel } from "./ui/SidePanel";
import { isPopoutWindow, readView } from "./view/hash";
import { useChromeIdle, useDeskEngine, useFullscreen, usePrefersReducedMotion } from "./view/hooks";
import { openScenePopout } from "./view/openPopout";
import { SceneShell } from "./view/SceneShell";
import { publishStage } from "./view/stageBus";

export function App() {
  const popout = useMemo(isPopoutWindow, []);
  const { engine, snap, day, error } = useDeskEngine();
  const [theme, setTheme] = useState<ThemeId>(() => readView().theme);
  const reduced = usePrefersReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const fullscreen = useFullscreen(rootRef);
  const idle = useChromeIdle(
    rootRef,
    !popout && (snap.mode === "live" || snap.playing || fullscreen.active),
  );

  useEffect(() => {
    publishStage({ theme, reduced });
  }, [theme, reduced]);

  useEffect(() => {
    if (snap.playing) return;
    const next = snap.mode === "live" ? `#${theme}@live` : `#${theme}@${formatClock(snap.minute)}`;
    if (window.location.hash !== next) history.replaceState(null, "", next);
  }, [theme, snap.mode, snap.minute, snap.playing]);

  useEffect(() => {
    const applyHash = () => {
      const view = readView();
      setTheme(view.theme);
      if (view.mode === "live") engine.followLive();
      else engine.seek(view.minute);
    };
    window.addEventListener("hashchange", applyHash);
    return () => window.removeEventListener("hashchange", applyHash);
  }, [engine]);

  const seek = useCallback(
    (next: number) => {
      engine.seek(next);
    },
    [engine],
  );

  useEffect(() => {
    if (popout) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLElement && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if (event.key === " ") {
        event.preventDefault();
        engine.togglePlay();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        seek(snap.minute + 5);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        seek(snap.minute - 5);
      } else if (event.key === "f" || event.key === "F") {
        event.preventDefault();
        fullscreen.toggle();
      } else if (event.key >= "1" && event.key <= "6") {
        const next = THEMES[Number(event.key) - 1];
        if (next) setTheme(next.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [popout, engine, seek, snap.minute, fullscreen.toggle]);

  const pop = useCallback(() => {
    void openScenePopout(engine, theme);
  }, [engine, theme]);

  if (popout) {
    return <SceneShell engine={engine} theme={theme} error={error} onTheme={setTheme} />;
  }

  const scene = presentWorld(snap.world);
  const current = day ? eventAt(day.events, snap.minute) : null;
  const active = THEMES.find((item) => item.id === theme);
  const ask = scene ? snap.world.bots[scene.botId]?.ask : undefined;
  const className = ["app", idle ? "chrome-idle" : "", fullscreen.active ? "is-fullscreen" : ""].filter(Boolean).join(" ");

  return (
    <div ref={rootRef} className={className} data-theme={theme} data-mode={snap.mode}>
      <header className="top">
        <div>
          <p className="eyebrow">Grok Bot at work</p>
          <h1>Docking's Desk</h1>
          <p className="lede">
            {day
              ? `${formatLongDate(day.date)} · ${snap.mode === "live" ? "live clock" : "sample replay"} · ${day.timezone.replace("_", " ")}`
              : "Sample replay of one trading day"}
          </p>
        </div>
        <div className="picker" role="tablist" aria-label="Office style">
          {THEMES.map((item, index) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`theme-${item.id}`}
              aria-selected={item.id === theme}
              aria-controls="office-stage"
              title={item.blurb}
              onClick={() => setTheme(item.id)}
            >
              <span className="key">{index + 1}</span>
              {item.name}
            </button>
          ))}
        </div>
      </header>

      {error && (
        <p className="banner" role="alert">
          {error}. The feed must be schema docking-desk.feed.v1.
        </p>
      )}
      {!day && !error && <p className="banner">Opening the sample day…</p>}

      {day && current && scene && (
        <>
          <div className="layout">
            <div id="office-stage">
              <div className="stage-slot">
                <SceneStage theme={theme} scene={scene} reduced={reduced} minute={snap.minute} />
              </div>
              <p className="scene-blurb">{active?.blurb}</p>
            </div>
            <SidePanel
              event={current}
              events={day.events}
              ask={ask}
              onSeek={seek}
              onAnswer={(choiceId, label) => {
                engine.answer({ botId: scene.botId, choiceId, answer: label, source: "touch" });
              }}
            />
          </div>
          <Scrubber
            minute={snap.minute}
            playing={snap.playing}
            live={snap.mode === "live"}
            speed={snap.speed}
            fullscreen={fullscreen.active}
            events={day.events}
            onMinute={seek}
            onToggle={() => engine.togglePlay()}
            onReplay={() => engine.replayFromStart()}
            onSpeed={(speed) => engine.setSpeed(speed)}
            onLive={() => engine.followLive()}
            onFullscreen={fullscreen.toggle}
            onPopout={pop}
          />
          <p className="feed-note">{day.note}</p>
        </>
      )}

      <footer className="legal">
        <p>
          General market commentary. Not financial advice. SPX in this desk is the cash index, Yahoo ^GSPC, not
          futures. The office is a viewer: it does not trade, post, or send messages.
        </p>
        <p>
          <a href="https://x.com/docking">@docking on X</a>
        </p>
      </footer>
    </div>
  );
}
