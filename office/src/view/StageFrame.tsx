import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Engine, EngineSnapshot } from "../engine/engine";
import { ACTIVITY_LABEL, type DeskDay } from "../feed/types";
import { eventAt } from "../feed/time";
import type { StatusKind } from "../feed/statusSource";
import { recordAnswer } from "../feed/answers";
import { SceneStage, type StageView } from "../scene/SceneStage";
import { activityFromBot, presentWorld } from "../scene/present";
import { THEMES, type ThemeId } from "../scene/themes";
import { Scrubber } from "../ui/Scrubber";
import { SidePanel } from "../ui/SidePanel";
import type { FeedStatus } from "./hooks";
import { useChromeIdle, useFullscreen } from "./hooks";
import { dockStartsHidden } from "./layout";
import { openScenePopout } from "./openPopout";

const VIEWS: Array<{ id: StageView; label: string }> = [
  { id: "full", label: "Full" },
  { id: "pop", label: "Pop-out" },
  { id: "orb", label: "Orb" },
];

function initialView(popout: boolean): StageView {
  if (popout) return "pop";
  const value = new URLSearchParams(window.location.search).get("view");
  if (value === "pop" || value === "orb" || value === "full") return value;
  return "full";
}

export function StageFrame({
  engine,
  snap,
  day,
  error,
  theme,
  onTheme,
  reduced,
  reducedMotion = false,
  paused = false,
  onToggleMotion,
  feed,
  onFeedKind,
  popout,
}: {
  engine: Engine;
  snap: EngineSnapshot;
  day: DeskDay | null;
  error: string | null;
  theme: ThemeId;
  onTheme: (theme: ThemeId) => void;
  reduced: boolean;
  reducedMotion?: boolean;
  paused?: boolean;
  onToggleMotion?: () => void;
  feed?: FeedStatus;
  onFeedKind?: (kind: StatusKind) => void;
  popout: boolean;
}) {
  const rootRef = useRef<HTMLElement | null>(null);
  const fullscreen = useFullscreen(rootRef);
  const [view, setView] = useState<StageView>(() => initialView(popout));
  const [details, setDetails] = useState(false);
  const [orbSheet, setOrbSheet] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const scene = presentWorld(snap.world);
  const current = day ? eventAt(day.events, snap.minute) : null;
  const bots = useMemo(() => snap.world.botOrder.map((id) => snap.world.bots[id]).filter(Boolean), [snap.world]);
  const asking = bots.find((bot) => bot.ask) ?? (scene ? snap.world.bots[scene.botId] : undefined);
  const ask = asking?.ask;
  const choices = ask?.choices ?? [];
  const popAsk = popout || view === "pop";
  useEffect(() => {
    if (!popAsk || choices.length === 0) setAskOpen(false);
  }, [popAsk, choices.length]);
  const hideChrome = !reducedMotion && !details;
  const quietDock = !reducedMotion && dockStartsHidden(view, popout);
  const idle = useChromeIdle(rootRef, hideChrome, snap.playing, quietDock);
  const paintedAsk = theme === "papercraft" && view === "full" && !popout;
  const live = Boolean(feed?.live);

  const seek = useCallback((minute: number) => engine.seek(minute), [engine]);
  useEffect(() => {
    const root = rootRef.current;
    const dock = root?.querySelector(".dock");
    if (!root || !dock) return;
    const apply = () => root.style.setProperty("--dock-h", `${Math.ceil(dock.getBoundingClientRect().height)}px`);
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(dock);
    return () => observer.disconnect();
  }, [day, view, live]);

  const answer = useCallback(
    (choiceId: string, label: string) => {
      const botId = asking?.id ?? scene?.botId;
      if (!botId || !ask) return;
      engine.answer({ botId, choiceId, answer: label, source: "touch" });
      recordAnswer({
        questionId: ask.eventId,
        botId,
        choiceId,
        answer: label,
        source: "touch",
        at: new Date().toISOString(),
      });
    },
    [ask, asking?.id, engine, scene?.botId],
  );

  useEffect(() => {
    const viewWindow = rootRef.current?.ownerDocument.defaultView ?? window;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLElement && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      if (event.key === "Escape") {
        if (details) {
          setDetails(false);
          event.preventDefault();
        }
        return;
      }
      if (event.key === " " ) {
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
      } else if (event.key >= "1" && event.key <= "6" && !event.metaKey && !event.altKey) {
        const next = THEMES[Number(event.key) - 1];
        if (next) onTheme(next.id);
      } else if ((event.key === "y" || event.key === "Y") && choices.some((choice) => choice.id === "yes")) {
        answer("yes", "Yes");
      } else if ((event.key === "n" || event.key === "N") && choices.some((choice) => choice.id === "no")) {
        answer("no", "No");
      }
    };
    viewWindow.addEventListener("keydown", onKey, true);
    return () => viewWindow.removeEventListener("keydown", onKey, true);
  }, [answer, choices, details, engine, fullscreen.toggle, onTheme, seek, snap.minute]);

  const className = [
    "app",
    `view-${view}`,
    popout ? "popout" : "",
    idle ? "chrome-idle" : "",
    fullscreen.active ? "is-fullscreen" : "",
    reducedMotion ? "is-reduced" : "",
    paused ? "is-paused" : "",
    live ? "is-live-feed" : "",
    choices.length > 0 ? "has-ask" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const motionLabel = paused ? "Resume animation" : "Pause animation";

  return (
    <main
      ref={rootRef}
      className={className}
      data-theme={theme}
      data-mode={snap.mode}
      data-view={view}
      data-playing={snap.playing ? "true" : "false"}
      data-feed={feed?.kind ?? "sample"}
      data-paused={paused ? "true" : "false"}
    >
      <div className="stage-well">
        <div className="stage-slot">
          {error && (
            <p className="banner" role="alert">
              {error}
            </p>
          )}
          {!scene && !error && <p className="banner">Opening the office…</p>}
          {scene && (
            <SceneStage
              theme={theme}
              scene={scene}
              reduced={reduced}
              view={popout ? "pop" : view}
              caption={live ? scene.title : undefined}
              onOrbTap={view === "orb" && choices.length > 0 && !orbSheet ? () => setOrbSheet(true) : undefined}
            />
          )}
          {paintedAsk && choices.length > 0 && ask && (
            <div className="paper-ask" role="group" aria-label={ask.question}>
              <span className="paper-ask-who">{asking?.name ? `${asking.name} asks` : "Coral asks"}</span>
              {choices.map((choice) => (
                <button
                  key={choice.id}
                  type="button"
                  className={choice.id === "yes" ? "ask-yes" : "ask-no"}
                  onClick={() => answer(choice.id, choice.label)}
                >
                  <span>{choice.label}</span>
                </button>
              ))}
            </div>
          )}
          {view !== "orb" && choices.length > 0 && ask && (!popAsk || askOpen) && !paintedAsk && (
            <div className="ask-bubble" role="group" aria-label={ask.question}>
              <p>{ask.question}</p>
              {choices.map((choice) => (
                <button
                  key={choice.id}
                  type="button"
                  className={choice.id === "yes" ? "ask-yes" : "ask-no"}
                  onClick={() => answer(choice.id, choice.label)}
                >
                  {choice.label}
                </button>
              ))}
            </div>
          )}
          {view === "orb" && choices.length > 0 && ask && orbSheet && (
            <div className="orb-sheet" role="group" aria-label={ask.question}>
              <p>{ask.question}</p>
              <div className="orb-sheet-actions">
                {choices.map((choice) => (
                  <button
                    key={choice.id}
                    type="button"
                    className={choice.id === "yes" ? "ask-yes" : "ask-no"}
                    onClick={() => answer(choice.id, choice.label)}
                  >
                    {choice.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {view !== "orb" && (
        <div className="strip" tabIndex={0} role="region" aria-label="Bots at work">
          <div className="strip-scroll">
            {bots.map((bot) => (
              <span key={bot.id} className={`pill${bot.needsHuman ? " need" : ""}${bot.state === "idle" || bot.state === "offline" ? " dim" : ""}`}>
                <span className={`status-dot state-${bot.state}`} aria-hidden="true" />
                <span className="pill-name">{bot.name || bot.id}</span>
                <span className="pill-meta">{live ? bot.title : ACTIVITY_LABEL[activityFromBot(bot)]}</span>
                {bot.needsHuman && (bot.ask?.choices?.length ?? 0) > 0 && (
                  popAsk ? (
                    <button
                      type="button"
                      className="pill-need pill-need-btn"
                      aria-expanded={askOpen}
                      onClick={() => setAskOpen((open) => !open)}
                    >
                      Needs you
                    </button>
                  ) : (
                    <span className="pill-need">Needs you</span>
                  )
                )}
              </span>
            ))}
          </div>
          {(popout || view === "pop") && onFeedKind && (
            <div className="feed-switch strip-feed" role="group" aria-label="Status source">
              <button type="button" aria-pressed={!live && !feed?.fallback} onClick={() => onFeedKind("sample")}>
                Day
              </button>
              <button type="button" aria-pressed={feed?.kind === "mock" && !feed.fallback} onClick={() => onFeedKind("mock")}>
                Mock
              </button>
            </div>
          )}
          {(popout || view === "pop") && onToggleMotion && (
            <button
              type="button"
              className="motion-toggle"
              aria-pressed={paused}
              aria-label={motionLabel}
              onClick={onToggleMotion}
            >
              {paused ? "Play" : "Pause"}
            </button>
          )}
          <button type="button" className="strip-open" aria-label="Details" onClick={() => setDetails(true)}>
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <path d="M3 4.5h12M3 9h12M3 13.5h8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      )}

      <div className="glance" role="region" aria-label="Feed and animation">
        {onFeedKind && (
          <div className="feed-switch" role="group" aria-label="Status source">
            <button type="button" aria-pressed={!live && !feed?.fallback} onClick={() => onFeedKind("sample")}>
              Sample Day
            </button>
            <button type="button" aria-pressed={feed?.kind === "mock" && !feed.fallback} onClick={() => onFeedKind("mock")}>
              Live Mock
            </button>
          </div>
        )}
        <p className="feed-status" role="status">
          {feed?.label ?? "Sample day"}
        </p>
        {onToggleMotion && (
          <button
            type="button"
            className="motion-toggle"
            aria-pressed={paused}
            aria-label={motionLabel}
            onClick={onToggleMotion}
          >
            {reducedMotion ? "Paused" : paused ? "Resume" : "Pause"}
          </button>
        )}
        {reducedMotion && <span className="feed-status">Reduced motion</span>}
      </div>

      <nav className={`dock${idle ? " is-idle" : ""}`} aria-label="Playback and view">
        <div className="view-switch" role="group" aria-label="Scene size">
          {VIEWS.map((item) => (
            <button key={item.id} type="button" aria-pressed={view === item.id} onClick={() => setView(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
        {!day && !live && (
          <button type="button" className="play" onClick={() => engine.togglePlay()}>
            {snap.playing ? "Pause" : "Play"}
          </button>
        )}
        {day && current && (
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
            onPopout={() => {
              setView("pop");
              void openScenePopout(engine, theme);
            }}
          />
        )}
        {live && (
          <div className="live-dock">
            <button type="button" className="ghost" aria-pressed={fullscreen.active} onClick={fullscreen.toggle}>
              {fullscreen.active ? "Exit full screen" : "Full screen"}
            </button>
            <button
              type="button"
              className="ghost"
              onClick={() => {
                setView("pop");
                void openScenePopout(engine, theme);
              }}
            >
              Pop out
            </button>
          </div>
        )}
      </nav>

      <div className={`drawer${details ? " is-open" : ""}`} role="dialog" aria-label="Desk details" inert={details ? undefined : true}>
        <button type="button" className="drawer-close" onClick={() => setDetails(false)}>
          Close
        </button>
        {day && current && (
          <SidePanel event={current} events={day.events} onSeek={seek} onAnswer={answer} />
        )}
        {live && (
          <aside className="side">
            <p className="eyebrow">Live status</p>
            <h2>{feed?.label ?? "Live feed"}</h2>
            <ul className="live-bots">
              {bots.map((bot) => (
                <li key={bot.id}>
                  <strong>{bot.name || bot.id}</strong>
                  <span>{bot.title}</span>
                </li>
              ))}
            </ul>
            {ask?.choices && ask.choices.length > 0 && (
              <div className="choices" role="group" aria-label={ask.question}>
                <p className="choices-q">{ask.question}</p>
                <div className="choices-row">
                  {ask.choices.map((choice) => (
                    <button key={choice.id} type="button" className="ghost" onClick={() => answer(choice.id, choice.label)}>
                      {choice.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </aside>
        )}
        <p className="legal drawer-legal">
          {live
            ? "The office is a viewer. Live mock tasks stay on software, design, research, and docs."
            : "General market commentary. Not financial advice. The office is a viewer: it does not trade, post, or send messages."}
        </p>
      </div>
    </main>
  );
}
