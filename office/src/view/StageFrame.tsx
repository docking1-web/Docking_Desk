import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Engine, EngineSnapshot } from "../engine/engine";
import { ACTIVITY_LABEL, type DeskDay } from "../feed/types";
import { eventAt } from "../feed/time";
import type { StatusKind } from "../feed/statusSource";
import { recordAnswer } from "../feed/answers";
import { clampDemoCount, rosterForDemo } from "../feed/demoBots";
import { bridgeFeedActive, mockFeedActive, sampleDayActive } from "../feed/feedUi";
import { SceneStage, type StageView } from "../scene/SceneStage";
import type { AskAnchor } from "../scene/papercraft/RoomCanvas";
import { activityFromBot, presentWorld } from "../scene/present";
import { THEMES, type ThemeId } from "../scene/themes";
import { Scrubber } from "../ui/Scrubber";
import { SidePanel } from "../ui/SidePanel";
import type { FeedStatus } from "./hooks";
import { useChromeIdle, useFullscreen } from "./hooks";
import { spaceShortcutBlocked } from "./keys";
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
  const [demoCount, setDemoCount] = useState<number | null>(null);
  const [demoAnswered, setDemoAnswered] = useState<Set<string>>(() => new Set());
  const [paperAsks, setPaperAsks] = useState<AskAnchor[]>([]);
  const [askCursor, setAskCursor] = useState(0);
  const [narrow, setNarrow] = useState(() => (typeof window === "undefined" ? false : window.innerWidth <= 520));
  const scene = presentWorld(snap.world);
  const current = day ? eventAt(day.events, snap.minute) : null;
  const feedBots = useMemo(() => snap.world.botOrder.map((id) => snap.world.bots[id]).filter(Boolean), [snap.world]);
  const demoEnabled = feed?.kind === "sample" || feed?.kind === "mock" || Boolean(feed?.fallback);
  const bots = useMemo(() => {
    if (!demoEnabled || demoCount === null) return feedBots;
    return rosterForDemo(feedBots, demoCount, demoAnswered);
  }, [demoAnswered, demoCount, demoEnabled, feedBots]);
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
  useEffect(() => {
    const apply = () => setNarrow(window.innerWidth <= 520);
    apply();
    window.addEventListener("resize", apply);
    return () => window.removeEventListener("resize", apply);
  }, []);
  useEffect(() => {
    if (askCursor >= paperAsks.length) setAskCursor(0);
  }, [askCursor, paperAsks.length]);
  const visibleAsks = paperAsks.slice(0, 1);
  const live = Boolean(feed?.live);
  useEffect(() => {
    setDemoCount(null);
  }, [feed?.kind, feed?.fallback]);
  const paperScene = scene ?? {
    botId: bots[0]?.id ?? "studio",
    activity: "idle" as const,
    title: "Studio",
    tag: "",
    needsYou: bots.some((bot) => bot.needsHuman),
  };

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
    (choiceId: string, label: string, botId?: string) => {
      const target = (botId ? bots.find((bot) => bot.id === botId) : undefined) ?? asking;
      const targetAsk = target?.ask ?? ask;
      const id = target?.id ?? scene?.botId;
      if (!id || !targetAsk) return;
      engine.answer({ botId: id, choiceId, answer: label, source: "touch" });
      if (id.startsWith("demo-") && targetAsk.eventId) {
        setDemoAnswered((prev) => new Set(prev).add(targetAsk.eventId));
      }
      recordAnswer({
        questionId: targetAsk.eventId,
        botId: id,
        choiceId,
        answer: label,
        source: "touch",
        at: new Date().toISOString(),
      });
    },
    [ask, asking, bots, engine, scene?.botId],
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
      if (event.key === " ") {
        if (spaceShortcutBlocked(target)) return;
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
          {!scene && bots.length === 0 && !error && theme !== "papercraft" && <p className="banner">Opening the office…</p>}
          {(scene || theme === "papercraft") && (
            <SceneStage
              theme={theme}
              scene={paperScene}
              reduced={reduced}
              view={popout ? "pop" : view}
              caption={live ? paperScene.title : undefined}
              bots={bots}
              onPaperAsks={theme === "papercraft" ? setPaperAsks : undefined}
              onOrbTap={view === "orb" && choices.length > 0 && !orbSheet ? () => setOrbSheet(true) : undefined}
            />
          )}
          {paintedAsk &&
            visibleAsks.map((item) => (
              <div
                key={item.botId}
                className="paper-ask paper-ask-scene"
                role="group"
                aria-label={item.question}
                style={{ left: Math.max(8, item.x), top: Math.max(8, item.y) }}
              >
                <span className="paper-ask-who">{item.name} asks</span>
                <p className="paper-ask-q">{item.question}</p>
                {item.choices.map((choice) => (
                  <button
                    key={choice.id}
                    type="button"
                    className={choice.id === "yes" ? "ask-yes" : "ask-no"}
                    onClick={() => answer(choice.id, choice.label, item.botId)}
                  >
                    <span>{choice.label}</span>
                  </button>
                ))}
                {narrow && paperAsks.length > 1 && (
                  <div className="ask-queue">
                    <button type="button" onClick={() => setAskCursor((value) => (value + paperAsks.length - 1) % paperAsks.length)}>
                      Prev
                    </button>
                    <span>
                      {askCursor + 1} of {paperAsks.length}
                    </span>
                    <button type="button" onClick={() => setAskCursor((value) => (value + 1) % paperAsks.length)}>
                      Next
                    </button>
                  </div>
                )}
              </div>
            ))}
          {paintedAsk && paperAsks.length === 0 && choices.length > 0 && ask && (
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
          <div className="strip-scroll" tabIndex={0} role="region" aria-label="Bot status list">
            {(popAsk
              ? [...bots].sort((a, b) => Number(Boolean(b.needsHuman)) - Number(Boolean(a.needsHuman))).slice(0, 3)
              : bots
            ).map((bot) => (
              <span key={bot.id} className={`pill${bot.needsHuman ? " need" : ""}${bot.state === "idle" || bot.state === "offline" ? " dim" : ""}`}>
                <span className={`status-dot state-${bot.state}`} aria-hidden="true" />
                <span className="pill-name">{bot.name || bot.id}</span>
                <span className="pill-meta">{live || bot.id.startsWith("demo-") ? bot.title : ACTIVITY_LABEL[activityFromBot(bot)]}</span>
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
            {popAsk && bots.length > 3 && <span className="pill pill-more">+{bots.length - 3}</span>}
          </div>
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
            <button type="button" aria-pressed={sampleDayActive(feed)} onClick={() => onFeedKind("sample")}>
              Sample Day
            </button>
            <button type="button" aria-pressed={mockFeedActive(feed)} onClick={() => onFeedKind("mock")}>
              Live Mock
            </button>
            <button type="button" aria-pressed={bridgeFeedActive(feed)} onClick={() => onFeedKind("bridge")}>
              Live Bridge
            </button>
          </div>
        )}
        {demoEnabled && theme === "papercraft" && view !== "orb" && (
          <div className="bot-switch" role="group" aria-label="Demo bots">
            <button
              type="button"
              onClick={() => setDemoCount((count) => clampDemoCount((count ?? Math.max(feedBots.length, 1)) - 1))}
            >
              − Bot
            </button>
            <button
              type="button"
              onClick={() => setDemoCount((count) => clampDemoCount((count ?? Math.max(feedBots.length, 1)) + 1))}
            >
              + Bot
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
