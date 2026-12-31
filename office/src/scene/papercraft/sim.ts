import type { BotSnapshot, BotStateName } from "../../engine/types";
import {
  layoutForCount,
  pathTo,
  stationsOf,
  workStations,
  type Point,
  type RoomLayout,
  type Station,
} from "./layout";

export type BotPose = "stand" | "walk" | "work" | "wait" | "sit" | "carry";
export type CarryKind = "envelope" | "scroll" | null;

export interface SimBot {
  id: string;
  name: string;
  look?: string;
  index: number;
  state: BotStateName;
  x: number;
  y: number;
  facing: 1 | -1;
  yaw: number;
  pose: BotPose;
  path: Point[];
  pathI: number;
  stationId: string | null;
  bounce: number;
  workT: number;
  carry: CarryKind;
  carryUntil: number;
  seated: boolean;
}

export interface RoomSim {
  bots: SimBot[];
  lamps: Record<string, number>;
  layout: RoomLayout;
  time: number;
  occupiedBy: Map<string, string>;
}

function roleOf(state: BotStateName, needsHuman: boolean): "work" | "wait" | "rest" {
  if (needsHuman || state === "waiting") return "wait";
  if (state === "working" || state === "error" || state === "blocked") return "work";
  return "rest";
}

function claim(occupiedBy: Map<string, string>, stations: Station[]): Station | undefined {
  return stations.find((station) => !occupiedBy.has(station.id));
}

function overflowStations(layout: RoomLayout): Station[] {
  return layout.stations.filter((station) => station.kind === "walk" || station.kind === "handoff");
}

/** Assign every bot a unique station. Never reuse a claimed desk, shelf, pinboard, wait spot, or cushion. */
export function assignStations(bots: SimBot[], layout: RoomLayout): Map<string, string> {
  const occupiedBy = new Map<string, string>();
  const work = workStations(layout);
  const wait = stationsOf(layout, "wait");
  const rest = stationsOf(layout, "rest");
  const overflow = overflowStations(layout);
  const fallbackWait = wait.length > 0 ? wait : overflow;
  const fallbackRest = rest.length > 0 ? rest : overflow;

  for (const bot of bots) {
    const role = roleOf(bot.state, bot.state === "waiting");
    let station: Station | undefined;
    if (role === "work") station = claim(occupiedBy, work) ?? claim(occupiedBy, overflow) ?? claim(occupiedBy, fallbackWait);
    else if (role === "wait") station = claim(occupiedBy, fallbackWait) ?? claim(occupiedBy, overflow) ?? claim(occupiedBy, work);
    else station = claim(occupiedBy, fallbackRest) ?? claim(occupiedBy, overflow) ?? claim(occupiedBy, fallbackWait);
    if (!station) station = claim(occupiedBy, layout.stations);
    if (!station) continue;
    occupiedBy.set(station.id, bot.id);
    const stand = { x: station.x, y: station.y };
    if (bot.stationId !== station.id) {
      bot.stationId = station.id;
      bot.path = pathTo(layout, { x: bot.x, y: bot.y }, stand);
      bot.pathI = 0;
      bot.seated = false;
    }
  }
  return occupiedBy;
}

export function uniqueStations(bots: SimBot[]): boolean {
  const seen = new Set<string>();
  for (const bot of bots) {
    if (!bot.stationId) continue;
    if (seen.has(bot.stationId)) return false;
    seen.add(bot.stationId);
  }
  return true;
}

function blankBot(bot: BotSnapshot, index: number, x: number, y: number): SimBot {
  return {
    id: bot.id,
    name: bot.name || bot.id,
    look: bot.appearance?.avatar,
    index,
    state: bot.needsHuman ? "waiting" : bot.state,
    x,
    y,
    facing: 1,
    yaw: 0.7,
    pose: "stand",
    path: [],
    pathI: 0,
    stationId: null,
    bounce: 0,
    workT: index * 0.7,
    carry: null,
    carryUntil: 0,
    seated: false,
  };
}

function snapToStations(bots: SimBot[], layout: RoomLayout): void {
  for (const bot of bots) {
    const station = layout.stations.find((item) => item.id === bot.stationId);
    if (!station) continue;
    bot.x = station.x;
    bot.y = station.y;
    bot.path = [];
    bot.pathI = 0;
    const resting = bot.state !== "waiting" && bot.state !== "working" && bot.state !== "error" && bot.state !== "blocked";
    bot.pose = bot.state === "waiting" ? "wait" : bot.state === "working" || bot.state === "error" || bot.state === "blocked" ? "work" : resting && station.kind === "rest" ? "sit" : "stand";
    bot.seated = bot.pose === "sit";
  }
}

export function createSim(worldBots: BotSnapshot[]): RoomSim {
  const layout = layoutForCount(Math.max(1, worldBots.length));
  const bots = worldBots.map((bot, index) => blankBot(bot, index, layout.cols * 0.5, layout.rows * 0.5));
  const occupiedBy = assignStations(bots, layout);
  snapToStations(bots, layout);
  return { bots, lamps: {}, layout, time: 0, occupiedBy };
}

function syncRoster(sim: RoomSim, worldBots: BotSnapshot[]): void {
  const layout = layoutForCount(Math.max(1, worldBots.length));
  const tierChanged = sim.layout.tier !== layout.tier;
  sim.layout = layout;
  const byId = new Map(sim.bots.map((bot) => [bot.id, bot]));
  const next: SimBot[] = worldBots.map((bot, index) => {
    const previous = byId.get(bot.id);
    const state = bot.needsHuman ? "waiting" : bot.state;
    if (previous) {
      previous.name = bot.name || bot.id;
      previous.look = bot.appearance?.avatar;
      previous.index = index;
      previous.state = state;
      if (tierChanged) previous.stationId = null;
      return previous;
    }
    return blankBot(bot, index, layout.cols * 0.5, layout.rows * 0.55);
  });
  sim.bots = next;
  sim.occupiedBy = assignStations(sim.bots, layout);
  if (tierChanged || next.length !== byId.size) snapToStations(sim.bots, layout);
}

function separate(bots: SimBot[], layout: RoomLayout): void {
  for (let i = 0; i < bots.length; i++) {
    const a = bots[i]!;
    for (let j = i + 1; j < bots.length; j++) {
      const b = bots[j]!;
      const aWalking = a.pose === "walk" || a.pose === "carry";
      const bWalking = b.pose === "walk" || b.pose === "carry";
      if (!aWalking && !bWalking) continue;
      const aTarget = a.path[a.pathI];
      const bTarget = b.path[b.pathI];
      const aNear = aTarget ? Math.hypot(aTarget.x - a.x, aTarget.y - a.y) < 28 : true;
      const bNear = bTarget ? Math.hypot(bTarget.x - b.x, bTarget.y - b.y) < 28 : true;
      if ((aWalking && aNear) || (bWalking && bNear)) continue;
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const dist = Math.hypot(dx, dy);
      const gap = a.carry || b.carry ? 108 : 86;
      if (dist >= gap || dist < 0.0001) continue;
      const push = (gap - dist) * 0.45;
      const nx = dx / dist;
      const ny = dy / dist;
      a.x = Math.max(40, Math.min(layout.cols - 40, a.x + nx * push));
      a.y = Math.max(40, Math.min(layout.rows - 40, a.y + ny * push));
      b.x = Math.max(40, Math.min(layout.cols - 40, b.x - nx * push));
      b.y = Math.max(40, Math.min(layout.rows - 40, b.y - ny * push));
    }
  }
}

function stepBot(bot: SimBot, dt: number, paused: boolean, layout: RoomLayout, time: number, courierBusy: boolean): boolean {
  bot.workT += paused ? 0 : dt;
  if (paused) {
    bot.bounce = 0;
    return false;
  }
  const target = bot.path[bot.pathI];
  if (target) {
    const dx = target.x - bot.x;
    const dy = target.y - bot.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 8) {
      bot.x = target.x;
      bot.y = target.y;
      bot.pathI += 1;
    } else {
      const speed = 170;
      const step = Math.min(dist, speed * dt);
      const lane = ((bot.index % 3) - 1) * (bot.carry ? 22 : 14);
      bot.x += (dx / dist) * step;
      bot.y += (dy / dist) * step + (Math.abs(dx) > Math.abs(dy) ? lane * 0.08 : 0);
      bot.facing = dx >= 0 ? 1 : -1;
      bot.yaw = Math.atan2(dx, dy);
      bot.pose = bot.carry ? "carry" : "walk";
      bot.bounce = Math.sin(time * 10 + bot.index) * 3.2;
      bot.seated = false;
      return false;
    }
  }
  bot.bounce = 0;
  const station = layout.stations.find((item) => item.id === bot.stationId);
  if (station && bot.pathI >= bot.path.length) {
    bot.x = station.x;
    bot.y = station.y;
    if (station.kind === "shelf" && station.x < layout.cols * 0.35) bot.facing = -1;
    else if (station.kind === "desk" || station.kind === "pinboard" || station.kind === "shelf") bot.facing = 1;
  }
  const role = roleOf(bot.state, bot.state === "waiting");
  if (role === "wait") {
    bot.pose = "wait";
    bot.carry = null;
    bot.seated = false;
    return false;
  }
  if (role === "rest") {
    const onCushion = station?.kind === "rest";
    bot.pose = onCushion ? "sit" : "stand";
    bot.seated = onCushion;
    bot.carry = null;
    return false;
  }
  if (bot.carry && time < bot.carryUntil) {
    bot.pose = "carry";
    return false;
  }
  if (bot.carry && time >= bot.carryUntil) {
    bot.carry = null;
    bot.workT = 0;
    if (station) {
      bot.path = pathTo(layout, { x: bot.x, y: bot.y }, { x: station.x, y: station.y });
      bot.pathI = 0;
    }
    return false;
  }
  if (!courierBusy && !bot.carry && bot.workT > 11 + (bot.index % 4) && station && station.kind !== "handoff") {
    const dest = layout.stations.find((item) => item.kind === "handoff") ?? layout.stations.find((item) => item.kind === "walk");
    if (dest) {
      bot.carry = bot.index % 2 === 0 ? "envelope" : "scroll";
      bot.carryUntil = time + 3.2;
      bot.path = pathTo(layout, { x: bot.x, y: bot.y }, { x: dest.x, y: dest.y });
      bot.pathI = 0;
      bot.workT = 0;
      bot.pose = "carry";
      return false;
    }
  }
  bot.pose = "work";
  return false;
}

export function stepSim(sim: RoomSim, worldBots: BotSnapshot[], dt: number, paused: boolean): void {
  syncRoster(sim, worldBots);
  if (!paused) sim.time += dt;
  let courierBusy = sim.bots.some((bot) => bot.carry !== null);
  for (const bot of sim.bots) {
    if (stepBot(bot, dt, paused, sim.layout, sim.time, courierBusy)) courierBusy = true;
  }
  if (!paused) separate(sim.bots, sim.layout);
  const occupied = new Set(
    sim.bots.filter((bot) => bot.pose !== "walk" && bot.pose !== "carry").map((bot) => bot.stationId),
  );
  for (const station of sim.layout.stations) {
    if (!station.lampId) continue;
    const want = occupied.has(station.id) ? 1 : 0.18;
    const current = sim.lamps[station.lampId] ?? 0.18;
    sim.lamps[station.lampId] = paused ? want : current + (want - current) * Math.min(1, dt * 4);
  }
  const floorWant = sim.layout.tier === "large" && sim.bots.some((bot) => bot.stationId?.startsWith("rest")) ? 1 : 0.22;
  const floorNow = sim.lamps["lamp-floor"] ?? 0.22;
  sim.lamps["lamp-floor"] = paused ? floorWant : floorNow + (floorWant - floorNow) * Math.min(1, dt * 4);
}
