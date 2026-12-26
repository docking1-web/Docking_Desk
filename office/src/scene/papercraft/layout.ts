export type RoomTier = "small" | "medium" | "large";

export type StationKind = "desk" | "shelf" | "pinboard" | "wait" | "rest" | "handoff" | "walk";

export interface Point {
  x: number;
  y: number;
}

export interface Station {
  id: string;
  kind: StationKind;
  x: number;
  y: number;
  lampId?: string;
  bay: string;
}

export interface Bay {
  id: string;
  /** 0 folded away, 1 fully open. */
  open: number;
}

export interface RoomLayout {
  tier: RoomTier;
  cols: number;
  rows: number;
  stations: Station[];
  waypoints: Point[];
  bays: string[];
  cameraPad: number;
}

export const TIER_SMALL_MAX = 3;
export const TIER_MEDIUM_MAX = 5;

export function tierForCount(count: number): RoomTier {
  if (count >= 6) return "large";
  if (count >= 4) return "medium";
  return "small";
}

export function nextTier(tier: RoomTier): RoomTier | null {
  if (tier === "small") return "medium";
  if (tier === "medium") return "large";
  return null;
}

export function prevTier(tier: RoomTier): RoomTier | null {
  if (tier === "large") return "medium";
  if (tier === "medium") return "small";
  return null;
}

const SMALL_STATIONS: Station[] = [
  { id: "desk-a", kind: "desk", x: 2.2, y: 2.3, lampId: "lamp-desk", bay: "core" },
  { id: "shelf-a", kind: "shelf", x: 1.15, y: 1.25, bay: "core" },
  { id: "pin-a", kind: "pinboard", x: 6.7, y: 1.7, lampId: "lamp-pin", bay: "core" },
  { id: "rest-a", kind: "rest", x: 6.9, y: 6.5, lampId: "lamp-rest", bay: "core" },
  { id: "walk-c", kind: "walk", x: 4.5, y: 4.8, bay: "core" },
  { id: "pad-1", kind: "walk", x: 3.0, y: 6.2, bay: "core" },
  { id: "pad-2", kind: "walk", x: 5.4, y: 3.6, bay: "core" },
];

const MEDIUM_STATIONS: Station[] = [
  ...SMALL_STATIONS,
  { id: "wait-a", kind: "wait", x: 1.7, y: 6.6, bay: "wait" },
  { id: "rest-b", kind: "rest", x: 7.6, y: 6.6, lampId: "lamp-rest", bay: "rest" },
  { id: "pad-1", kind: "walk", x: 4.8, y: 5.6, bay: "core" },
];

const LARGE_STATIONS: Station[] = [
  { id: "desk-a", kind: "desk", x: 2.3, y: 2.4, lampId: "lamp-desk", bay: "core" },
  { id: "shelf-a", kind: "shelf", x: 1.15, y: 1.2, bay: "core" },
  { id: "desk-b", kind: "desk", x: 1.7, y: 5.3, lampId: "lamp-desk-b", bay: "desk-wing" },
  { id: "shelf-b", kind: "shelf", x: 4.8, y: 1.2, bay: "archive" },
  { id: "shelf-c", kind: "shelf", x: 7.1, y: 1.25, bay: "archive" },
  { id: "pin-a", kind: "pinboard", x: 9.5, y: 1.9, lampId: "lamp-pin", bay: "plan-wing" },
  { id: "pin-b", kind: "pinboard", x: 10.9, y: 3.5, lampId: "lamp-pin", bay: "plan-wing" },
  { id: "handoff", kind: "handoff", x: 6.1, y: 5.4, bay: "walkway" },
  { id: "walk-c", kind: "walk", x: 6.0, y: 3.8, bay: "walkway" },
  { id: "wait-a", kind: "wait", x: 1.8, y: 8.3, bay: "wait" },
  { id: "wait-b", kind: "wait", x: 3.5, y: 8.6, bay: "wait" },
  { id: "rest-a", kind: "rest", x: 8.8, y: 7.8, lampId: "lamp-rest", bay: "rest" },
  { id: "rest-b", kind: "rest", x: 10.6, y: 8.5, lampId: "lamp-rest", bay: "rest" },
  { id: "pad-1", kind: "walk", x: 4.0, y: 7.0, bay: "walkway" },
  { id: "pad-2", kind: "walk", x: 7.8, y: 6.9, bay: "walkway" },
  { id: "pad-3", kind: "walk", x: 5.6, y: 8.2, bay: "walkway" },
];

function gridWaypoints(cols: number, rows: number): Point[] {
  const points: Point[] = [];
  for (let y = 2; y <= rows - 1; y += 1.4) {
    for (let x = 2; x <= cols - 1; x += 1.4) {
      points.push({ x, y });
    }
  }
  return points;
}

export function layoutForTier(tier: RoomTier): RoomLayout {
  if (tier === "large") {
    return {
      tier,
      cols: 12,
      rows: 10,
      stations: LARGE_STATIONS,
      waypoints: gridWaypoints(12, 10),
      bays: ["core", "desk-wing", "archive", "plan-wing", "walkway", "wait", "rest"],
      cameraPad: 1.6,
    };
  }
  if (tier === "medium") {
    return {
      tier,
      cols: 9,
      rows: 8,
      stations: MEDIUM_STATIONS,
      waypoints: gridWaypoints(9, 8),
      bays: ["core", "wait", "rest"],
      cameraPad: 1.2,
    };
  }
  return {
    tier: "small",
    cols: 8,
    rows: 7.4,
    stations: SMALL_STATIONS,
    waypoints: gridWaypoints(8, 7.4),
    bays: ["core"],
    cameraPad: 1,
  };
}

export function layoutForCount(count: number): RoomLayout {
  return layoutForTier(tierForCount(count));
}

export function stationsOf(layout: RoomLayout, kind: StationKind): Station[] {
  return layout.stations.filter((station) => station.kind === kind);
}

export function workStations(layout: RoomLayout): Station[] {
  return layout.stations.filter((station) => station.kind === "desk" || station.kind === "shelf" || station.kind === "pinboard");
}

export function nearestWaypoint(layout: RoomLayout, from: Point): Point {
  let best = layout.waypoints[0] ?? { x: from.x, y: from.y };
  let bestD = Infinity;
  for (const point of layout.waypoints) {
    const d = (point.x - from.x) ** 2 + (point.y - from.y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = point;
    }
  }
  return best;
}

/** Open-floor path: start, nearby waypoints, then the station approach. */
export function pathTo(layout: RoomLayout, from: Point, to: Point): Point[] {
  const start = nearestWaypoint(layout, from);
  const end = nearestWaypoint(layout, to);
  const path: Point[] = [{ x: from.x, y: from.y }];
  if (Math.hypot(start.x - from.x, start.y - from.y) > 0.15) path.push(start);
  const steps = 4;
  for (let i = 1; i <= steps; i++) {
    const t = i / (steps + 1);
    path.push({
      x: start.x + (end.x - start.x) * t,
      y: start.y + (end.y - start.y) * t,
    });
  }
  path.push(end);
  path.push({ x: to.x, y: to.y });
  return path;
}

export function roomBounds(layout: RoomLayout): { minX: number; minY: number; maxX: number; maxY: number } {
  return { minX: 0, minY: 0, maxX: layout.cols, maxY: layout.rows };
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function easeOut(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return 1 - (1 - x) ** 3;
}
