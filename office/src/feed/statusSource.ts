export type StatusKind = "sample" | "mock" | "url" | "bridge";

export interface StatusRequest {
  kind: StatusKind;
  url?: string;
  answerUrl?: string;
}

export const BRIDGE_STATUS_URL = "http://127.0.0.1:4177/status.json";
export const BRIDGE_ANSWER_URL = "http://127.0.0.1:4177/answer";

function clean(value: string | null | undefined): string {
  return (value ?? "").trim();
}

export function inferAnswerUrl(statusUrl: string | undefined, explicit?: string): string | undefined {
  const override = clean(explicit);
  if (override) return override;
  if (!statusUrl) return undefined;
  try {
    if (!/^https?:\/\//i.test(statusUrl)) return undefined;
    const url = new URL(statusUrl);
    const local = url.hostname === "127.0.0.1" || url.hostname === "localhost";
    if (local && url.pathname.endsWith("/status.json")) {
      url.pathname = url.pathname.replace(/\/status\.json$/, "/answer");
      url.search = "";
      url.hash = "";
      return url.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

/**
 * Sample day stays the default.
 * `?status=mock` starts the in-browser live mock.
 * `?status=bridge` polls the local bot-status bridge.
 * `?status=<path-or-url>` polls that bot-status.v1 document.
 * `?answer=<url>` is the Yes/No sink; a local `/status.json` infers `/answer`.
 * `VITE_STATUS_URL` is the same override when the query is empty.
 */
export function resolveStatusRequest(
  search: string,
  envUrl?: string,
  base = "/",
): StatusRequest {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const query = clean(params.get("status") ?? params.get("feed"));
  const answerQuery = clean(params.get("answer"));
  const configured = query || clean(envUrl);
  if (!configured || configured === "sample") return answerQuery ? { kind: "sample", answerUrl: answerQuery } : { kind: "sample" };
  if (configured === "mock" || configured === "live-mock" || configured === "live") {
    return answerQuery ? { kind: "mock", answerUrl: answerQuery } : { kind: "mock" };
  }
  if (configured === "bridge") {
    return {
      kind: "bridge",
      url: BRIDGE_STATUS_URL,
      answerUrl: inferAnswerUrl(BRIDGE_STATUS_URL, answerQuery) ?? BRIDGE_ANSWER_URL,
    };
  }
  if (/^https?:\/\//i.test(configured) || configured.startsWith("/")) {
    return { kind: "url", url: configured, answerUrl: inferAnswerUrl(configured, answerQuery) };
  }
  const prefix = base.endsWith("/") ? base : `${base}/`;
  const url = `${prefix}${configured.replace(/^\.\//, "")}`;
  return { kind: "url", url, answerUrl: inferAnswerUrl(url, answerQuery) };
}

export function writeStatusQuery(kind: StatusKind, url?: string, answerUrl?: string) {
  const next = new URL(window.location.href);
  if (kind === "sample") next.searchParams.delete("status");
  else if (kind === "mock") next.searchParams.set("status", "mock");
  else if (kind === "bridge") next.searchParams.set("status", "bridge");
  else if (url) next.searchParams.set("status", url);
  if (kind === "sample" || kind === "mock") next.searchParams.delete("answer");
  else if (answerUrl) next.searchParams.set("answer", answerUrl);
  history.replaceState(null, "", `${next.pathname}${next.search}${next.hash}`);
}
