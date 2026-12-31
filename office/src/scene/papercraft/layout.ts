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
  /** Sprite scale calibrated against the approved studio stills. */
  scale?: number;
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

/**
 * Feet anchors measured from the 1280×720 studio stills.
 * Desk feet sit behind the desk front so the foreground overlay covers the waist.
 */
const SMALL_STATIONS: Station[] = [
  { id: "desk-a", kind: "desk", x: 384, y: 350, scale: 0.94, lampId: "lamp-desk", bay: "core" },
  { id: "pin-a", kind: "pinboard", x: 826, y: 404, scale: 0.84, lampId: "lamp-pin", bay: "core" },
  { id: "shelf-a", kind: "shelf", x: 168, y: 428, scale: 0.72, bay: "core" },
  { id: "wait-a", kind: "wait", x: 308, y: 646, scale: 0.86, bay: "wait" },
  { id: "rest-a", kind: "rest", x: 1012, y: 612, scale: 0.86, lampId: "lamp-rest", bay: "core" },
  { id: "rest-b", kind: "rest", x: 1148, y: 648, scale: 0.78, lampId: "lamp-rest", bay: "core" },
  { id: "walk-c", kind: "walk", x: 612, y: 502, scale: 0.88, bay: "core" },
  { id: "pad-1", kind: "walk", x: 520, y: 548, bay: "core" },
  { id: "pad-2", kind: "walk", x: 742, y: 548, bay: "core" },
];

const MEDIUM_STATIONS: Station[] = [
  ...SMALL_STATIONS.filter((station) => station.kind !== "rest"),
  { id: "rest-a", kind: "rest", x: 1008, y: 608, scale: 0.74, lampId: "lamp-rest", bay: "core" },
  { id: "wait-b", kind: "wait", x: 448, y: 658, scale: 0.74, bay: "wait" },
  { id: "rest-b", kind: "rest", x: 1146, y: 646, scale: 0.7, lampId: "lamp-rest", bay: "rest" },
];

const LARGE_STATIONS: Station[] = [
  { id: "desk-a", kind: "desk", x: 236, y: 332, scale: 0.56, lampId: "lamp-desk", bay: "core" },
  { id: "desk-b", kind: "desk", x: 448, y: 246, scale: 0.5, lampId: "lamp-desk-b", bay: "desk-wing" },
  { id: "shelf-b", kind: "shelf", x: 678, y: 250, scale: 0.6, bay: "archive" },
  { id: "pin-a", kind: "pinboard", x: 948, y: 360, scale: 0.68, lampId: "lamp-pin", bay: "plan-wing" },
  { id: "pin-b", kind: "pinboard", x: 1126, y: 404, scale: 0.64, lampId: "lamp-pin", bay: "plan-wing" },
  { id: "shelf-a", kind: "shelf", x: 142, y: 438, scale: 0.54, bay: "core" },
  { id: "handoff", kind: "handoff", x: 640, y: 436, scale: 0.7, bay: "walkway" },
  { id: "walk-c", kind: "walk", x: 560, y: 500, scale: 0.62, bay: "walkway" },
  { id: "walk-d", kind: "walk", x: 804, y: 502, scale: 0.68, bay: "walkway" },
  { id: "wait-a", kind: "wait", x: 368, y: 642, scale: 0.78, bay: "wait" },
  { id: "wait-b", kind: "wait", x: 500, y: 658, scale: 0.68, bay: "wait" },
  { id: "rest-a", kind: "rest", x: 928, y: 586, scale: 0.38, lampId: "lamp-rest", bay: "rest" },
  { id: "rest-b", kind: "rest", x: 996, y: 612, scale: 0.38, lampId: "lamp-rest", bay: "rest" },
  { id: "rest-c", kind: "rest", x: 1066, y: 642, scale: 0.38, lampId: "lamp-rest", bay: "rest" },
  { id: "rest-d", kind: "rest", x: 760, y: 560, scale: 0.38, lampId: "lamp-rest", bay: "rest" },
  { id: "pad-1", kind: "walk", x: 540, y: 560, bay: "walkway" },
  { id: "pad-2", kind: "walk", x: 860, y: 540, bay: "walkway" },
  { id: "pad-3", kind: "walk", x: 560, y: 620, bay: "walkway" },
];

function floorWaypoints(points: Array<[number, number]>): Point[] {
  return points.map(([x, y]) => ({ x, y }));
}

const COMPACT_WAYPOINTS = floorWaypoints([
  [292, 636],
  [448, 640],
  [520, 548],
  [638, 498],
  [742, 548],
  [808, 430],
  [900, 620],
  [1022, 616],
  [376, 380],
  [168, 450],
]);

const EXPANDED_WAYPOINTS = floorWaypoints([
  [356, 636],
  [492, 640],
  [540, 560],
  [628, 432],
  [560, 500],
  [790, 498],
  [860, 540],
  [936, 390],
  [1004, 608],
  [560, 620],
  [226, 350],
  [368, 330],
  [684, 280],
]);

export function layoutForTier(tier: RoomTier): RoomLayout {
  if (tier === "large") {
    return {
      tier,
      cols: 1280,
      rows: 720,
      stations: LARGE_STATIONS,
      waypoints: EXPANDED_WAYPOINTS,
      bays: ["core", "desk-wing", "archive", "plan-wing", "walkway", "wait", "rest"],
      cameraPad: 1.6,
    };
  }
  if (tier === "medium") {
    return {
      tier,
      cols: 1280,
      rows: 720,
      stations: MEDIUM_STATIONS,
      waypoints: COMPACT_WAYPOINTS,
      bays: ["core", "wait", "rest"],
      cameraPad: 1.2,
    };
  }
  return {
    tier: "small",
    cols: 1280,
    rows: 720,
    stations: SMALL_STATIONS,
    waypoints: COMPACT_WAYPOINTS,
    bays: ["core", "wait"],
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
  const rank = { desk: 0, pinboard: 1, shelf: 2 } as const;
  return layout.stations
    .filter((station) => station.kind === "desk" || station.kind === "shelf" || station.kind === "pinboard")
    .sort((a, b) => rank[a.kind as keyof typeof rank] - rank[b.kind as keyof typeof rank]);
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
  if (Math.hypot(start.x - from.x, start.y - from.y) > 12) path.push(start);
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
