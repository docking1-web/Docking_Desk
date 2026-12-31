import type { FeedStatus } from "../view/hooks";

/** Sample Day is active whenever that reel is what is actually playing, including live fallback. */
export function sampleDayActive(feed: Pick<FeedStatus, "live" | "fallback" | "kind"> | undefined): boolean {
  if (!feed) return true;
  return !feed.live;
}

export function mockFeedActive(feed: Pick<FeedStatus, "live" | "fallback" | "kind"> | undefined): boolean {
  return feed?.kind === "mock" && feed.live && !feed.fallback;
}

export function bridgeFeedActive(feed: Pick<FeedStatus, "live" | "fallback" | "kind"> | undefined): boolean {
  return feed?.kind === "bridge" && feed.live && !feed.fallback;
}
