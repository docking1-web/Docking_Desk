const INTERACTIVE = new Set(["BUTTON", "A", "INPUT", "SELECT", "TEXTAREA"]);

export interface KeyTarget {
  tagName?: string;
  isContentEditable?: boolean;
  getAttribute?: (name: string) => string | null;
}

/** Space should activate a focused control, not also toggle playback. */
export function spaceShortcutBlocked(target: EventTarget | KeyTarget | null): boolean {
  if (!target || typeof target !== "object") return false;
  const node = target as KeyTarget;
  if (node.isContentEditable) return true;
  const tag = (node.tagName ?? "").toUpperCase();
  if (INTERACTIVE.has(tag)) return true;
  const role = node.getAttribute?.("role");
  return role === "button";
}
