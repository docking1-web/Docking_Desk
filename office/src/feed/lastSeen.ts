/** Clean relative time for a stale bot. Prefer the bot's activity text at the call site. */
export function formatLastSeen(updated: string | undefined, now: Date): string {
  if (!updated) return "Last seen earlier";
  const epoch = Date.parse(updated);
  if (!Number.isFinite(epoch)) return "Last seen earlier";
  const ageS = Math.max(0, Math.round((now.getTime() - epoch) / 1000));
  if (ageS < 10) return "Just now";
  if (ageS < 60) return `${ageS}s ago`;
  const ageM = Math.round(ageS / 60);
  if (ageM < 60) return `${ageM}m ago`;
  const ageH = Math.round(ageM / 60);
  return `${ageH}h ago`;
}

export function staleTitle(activity: string | undefined, updated: string | undefined, now: Date): string {
  const text = activity?.trim();
  if (text) return text;
  return formatLastSeen(updated, now);
}
