import { parseBotStatus, type BotStatusDoc } from "../adapters/botStatusV1";

export const POLL_MS = 3000;
export const POLL_MAX_MS = 30_000;

export interface StatusLoad {
  doc?: BotStatusDoc;
  unchanged?: boolean;
}

export interface StatusSource {
  id: string;
  load: (cache: PollCache) => Promise<StatusLoad>;
}

export interface PollCache {
  etag?: string;
  lastModified?: string;
}

export interface PollHandlers {
  onDoc: (doc: BotStatusDoc) => void;
  onError: (error: unknown) => void;
}

export function nextBackoff(failures: number, base = POLL_MS, max = POLL_MAX_MS): number {
  const wait = base * 2 ** Math.max(0, failures - 1);
  return Math.min(max, wait);
}

export function httpStatusSource(id: string, url: string): StatusSource {
  return {
    id,
    async load(cache) {
      const headers: Record<string, string> = {};
      if (cache.etag) headers["If-None-Match"] = cache.etag;
      if (cache.lastModified) headers["If-Modified-Since"] = cache.lastModified;
      const response = await fetch(url, { headers, cache: "no-store" });
      if (response.status === 304) return { unchanged: true };
      if (!response.ok) throw new Error(`Status request failed (${response.status})`);
      const etag = response.headers.get("ETag") ?? undefined;
      const lastModified = response.headers.get("Last-Modified") ?? undefined;
      if (etag) cache.etag = etag;
      if (lastModified) cache.lastModified = lastModified;
      const parsed = parseBotStatus(await response.json());
      if (!parsed.ok) throw new Error(parsed.error);
      return { doc: parsed.doc };
    },
  };
}

export function jsonStatusSource(id: string, read: () => unknown): StatusSource {
  return {
    id,
    async load() {
      const parsed = parseBotStatus(read());
      if (!parsed.ok) throw new Error(parsed.error);
      return { doc: parsed.doc };
    },
  };
}

/** Poll a status source. Backs off after errors. Returns a stop function. */
export function startStatusPoll(source: StatusSource, handlers: PollHandlers, intervalMs = POLL_MS): () => void {
  let stopped = false;
  let failures = 0;
  let timer = 0;
  const cache: PollCache = {};

  const schedule = (wait: number) => {
    timer = window.setTimeout(() => {
      void tick();
    }, wait);
  };

  const tick = async () => {
    if (stopped) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      failures += 1;
      handlers.onError(new Error("offline"));
      if (source.id === "bridge") {
        stopped = true;
        return;
      }
      schedule(nextBackoff(failures, intervalMs));
      return;
    }
    try {
      const loaded = await source.load(cache);
      if (stopped) return;
      failures = 0;
      if (!loaded.unchanged && loaded.doc) handlers.onDoc(loaded.doc);
      schedule(intervalMs);
    } catch (error) {
      if (stopped) return;
      failures += 1;
      handlers.onError(error);
      // One failed bridge read is enough to fall back. Further polls only repeat the same console error.
      if (source.id === "bridge") {
        stopped = true;
        return;
      }
      schedule(nextBackoff(failures, intervalMs));
    }
  };

  void tick();
  return () => {
    stopped = true;
    window.clearTimeout(timer);
  };
}
