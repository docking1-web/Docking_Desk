import { useCallback, useEffect, useMemo, useState } from "react";
import { loadFeed } from "./feed/loadFeed";
import type { DeskDay } from "./feed/types";
import { DAY_END, DAY_START, eventAt, formatClock, formatLongDate } from "./feed/time";
import { SceneStage } from "./scene/SceneStage";
import { isThemeId, THEMES, type ThemeId } from "./scene/themes";
import { Scrubber } from "./ui/Scrubber";
import { SidePanel } from "./ui/SidePanel";

function readView(): { theme: ThemeId; minute: number } {
  const raw = window.location.hash.replace(/^#/, "");
  const [themePart, timePart] = raw.split("@");
  const theme = themePart && isThemeId(themePart) ? themePart : "wallstreet";
  let minute = 8 * 60 + 40;
  if (timePart && /^\d{2}:\d{2}$/.test(timePart)) {
    const [hour, mins] = timePart.split(":").map(Number);
    if (hour >= 0 && hour < 24 && mins >= 0 && mins < 60) {
      minute = Math.min(DAY_END, Math.max(DAY_START, hour * 60 + mins));
    }
  }
  return { theme, minute };
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduced(query.matches);
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);
  return reduced;
}

export function App() {
  const initial = useMemo(readView, []);
  const [day, setDay] = useState<DeskDay | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [theme, setTheme] = useState<ThemeId>(initial.theme);
  const [minute, setMinute] = useState(initial.minute);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(30);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    let cancel = false;
    loadFeed()
      .then((loaded) => {
        if (!cancel) setDay(loaded);
      })
      .catch((reason: unknown) => {
        if (!cancel) setError(reason instanceof Error ? reason.message : "Could not read the feed");
      });
    return () => {
      cancel = true;
    };
  }, []);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last = performance.now();
    let carry = 0;
    let painted = last;
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      carry += dt * speed;
      if (now - painted >= 100 && carry > 0) {
        const step = carry;
        carry = 0;
        painted = now;
        setMinute((current) => {
          const next = current + step;
          return next >= DAY_END ? DAY_START : next;
        });
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [playing, speed]);

  useEffect(() => {
    if (playing) return;
    const next = `#${theme}@${formatClock(minute)}`;
    if (window.location.hash !== next) {
      history.replaceState(null, "", next);
    }
  }, [theme, minute, playing]);

  useEffect(() => {
    const applyHash = () => {
      const view = readView();
      setTheme(view.theme);
      setMinute(view.minute);
      setPlaying(false);
    };
    window.addEventListener("hashchange", applyHash);
    return () => window.removeEventListener("hashchange", applyHash);
  }, []);

  const seek = useCallback((next: number) => {
    setPlaying(false);
    setMinute(Math.min(DAY_END, Math.max(DAY_START, next)));
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLElement && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if (event.key === " ") {
        event.preventDefault();
        setPlaying((value) => !value);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        seek(minute + 5);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        seek(minute - 5);
      } else if (event.key >= "1" && event.key <= "6") {
        const next = THEMES[Number(event.key) - 1];
        if (next) setTheme(next.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [minute, seek]);

  const current = day ? eventAt(day.events, minute) : null;
  const active = THEMES.find((item) => item.id === theme);

  return (
    <div className="app" data-theme={theme}>
      <header className="top">
        <div>
          <p className="eyebrow">Grok Bot at work</p>
          <h1>Docking's Desk</h1>
          <p className="lede">
            {day
              ? `${formatLongDate(day.date)} · sample replay · ${day.timezone.replace("_", " ")}`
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

      {day && current && (
        <>
          <div className="layout">
            <div id="office-stage">
              <SceneStage
                theme={theme}
                activity={current.activity}
                needsYou={current.needsYou}
                title={current.title}
                reduced={reduced}
              />
              <p className="scene-blurb">{active?.blurb}</p>
            </div>
            <SidePanel event={current} events={day.events} onSeek={seek} />
          </div>
          <Scrubber
            minute={minute}
            playing={playing}
            speed={speed}
            events={day.events}
            onMinute={seek}
            onToggle={() => setPlaying((value) => !value)}
            onReplay={() => {
              setMinute(DAY_START);
              setPlaying(true);
            }}
            onSpeed={setSpeed}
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
