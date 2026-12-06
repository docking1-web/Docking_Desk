import type { ClockMode } from "../engine/clock";
import { DAY_END, DAY_START } from "../feed/time";
import { isThemeId, type ThemeId } from "../scene/themes";

export interface ViewHash {
  theme: ThemeId;
  mode: ClockMode;
  minute: number;
}

/** `#theme@HH:MM` parks the replay. Anything else, including `#theme`, follows the clock. */
export function readView(): ViewHash {
  const raw = window.location.hash.replace(/^#/, "");
  const [themePart, timePart] = raw.split("@");
  const theme = themePart && isThemeId(themePart) ? themePart : "wallstreet";
  if (timePart && /^\d{2}:\d{2}$/.test(timePart)) {
    const [hour, mins] = timePart.split(":").map(Number);
    if (hour >= 0 && hour < 24 && mins >= 0 && mins < 60) {
      return {
        theme,
        mode: "replay",
        minute: Math.min(DAY_END, Math.max(DAY_START, hour * 60 + mins)),
      };
    }
  }
  return { theme, mode: "live", minute: 8 * 60 + 40 };
}

export function isPopoutWindow(): boolean {
  return new URLSearchParams(window.location.search).get("popout") === "1";
}
