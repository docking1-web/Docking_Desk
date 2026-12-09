import type { ThemeId } from "../scene/themes";

export interface StageChrome {
  theme: ThemeId;
  reduced: boolean;
}

let state: StageChrome = { theme: "wallstreet", reduced: false };
const listeners = new Set<() => void>();

/** Stable until the next publish, so a picture-in-picture root can subscribe safely. */
export function getStage(): StageChrome {
  return state;
}

export function publishStage(next: Partial<StageChrome>) {
  const theme = next.theme ?? state.theme;
  const reduced = next.reduced ?? state.reduced;
  if (theme === state.theme && reduced === state.reduced) return;
  state = { theme, reduced };
  for (const listener of listeners) listener();
}

export function subscribeStage(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
