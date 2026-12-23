export type StatusKind = "sample" | "mock" | "url";

export interface StatusRequest {
  kind: StatusKind;
  url?: string;
}

function clean(value: string | null | undefined): string {
  return (value ?? "").trim();
}

/**
 * Sample day stays the default.
 * `?status=mock` starts the in-browser live mock.
 * `?status=<path-or-url>` polls that bot-status.v1 document.
 * `VITE_STATUS_URL` is the same override when the query is empty.
 */
export function resolveStatusRequest(
  search: string,
  envUrl?: string,
  base = "/",
): StatusRequest {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const query = clean(params.get("status") ?? params.get("feed"));
  const configured = query || clean(envUrl);
  if (!configured || configured === "sample") return { kind: "sample" };
  if (configured === "mock" || configured === "live-mock" || configured === "live") return { kind: "mock" };
  if (/^https?:\/\//i.test(configured) || configured.startsWith("/")) return { kind: "url", url: configured };
  const prefix = base.endsWith("/") ? base : `${base}/`;
  return { kind: "url", url: `${prefix}${configured.replace(/^\.\//, "")}` };
}

export function writeStatusQuery(kind: StatusKind, url?: string) {
  const next = new URL(window.location.href);
  if (kind === "sample") next.searchParams.delete("status");
  else if (kind === "mock") next.searchParams.set("status", "mock");
  else if (url) next.searchParams.set("status", url);
  history.replaceState(null, "", `${next.pathname}${next.search}${next.hash}`);
}
