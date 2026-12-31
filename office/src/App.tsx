import { useEffect, useMemo, useState } from "react";
import { formatClock } from "./feed/time";
import { isThemeId, type ThemeId } from "./scene/themes";
import { isPopoutWindow, readView } from "./view/hash";
import { useDeskEngine, usePrefersReducedMotion } from "./view/hooks";
import { initialUserPaused, resumeAllowed, sceneMotionPaused, toggleUserPaused } from "./view/motion";
import { publishStage } from "./view/stageBus";
import { StageFrame } from "./view/StageFrame";

export function App() {
  const popout = useMemo(isPopoutWindow, []);
  const { engine, snap, day, error, feed, setFeedKind } = useDeskEngine();
  const [theme, setTheme] = useState<ThemeId>(() => readView().theme);
  const reduced = usePrefersReducedMotion();
  const [userPaused, setUserPaused] = useState(() =>
    typeof window === "undefined" ? false : initialUserPaused(window.matchMedia("(prefers-reduced-motion: reduce)").matches),
  );
  const paused = sceneMotionPaused({ reducedMotion: reduced, userPaused });

  useEffect(() => {
    if (reduced) setUserPaused(true);
  }, [reduced]);

  useEffect(() => {
    publishStage({ theme, reduced: paused });
  }, [theme, paused]);

  useEffect(() => {
    engine.setMotionPaused(paused);
  }, [engine, paused]);

  useEffect(() => {
    if (snap.playing) return;
    const next = snap.mode === "live" ? `#${theme}@live` : `#${theme}@${formatClock(snap.minute)}`;
    if (window.location.hash !== next) {
      history.replaceState(null, "", `${window.location.pathname}${window.location.search}${next}`);
    }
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

  return (
    <StageFrame
      engine={engine}
      snap={snap}
      day={day}
      error={error}
      theme={isThemeId(theme) ? theme : "papercraft"}
      onTheme={setTheme}
      reduced={paused}
      reducedMotion={reduced}
      paused={paused}
      onToggleMotion={() => {
        if (reduced && !resumeAllowed(reduced)) {
          setUserPaused(true);
          return;
        }
        setUserPaused((value) => toggleUserPaused(value));
      }}
      feed={feed}
      onFeedKind={setFeedKind}
      popout={popout}
    />
  );
}
