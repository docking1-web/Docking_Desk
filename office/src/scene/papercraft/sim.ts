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
}

function roleOf(state: BotStateName, needsHuman: boolean): "work" | "wait" | "rest" {
  if (needsHuman || state === "waiting") return "wait";
  if (state === "working" || state === "error" || state === "blocked") return "work";
  return "rest";
}

function occupy(taken: Set<string>, stations: Station[]): Station | undefined {
  return stations.find((station) => !taken.has(station.id));
}

function assignStations(bots: SimBot[], layout: RoomLayout): void {
  const taken = new Set<string>();
  const work = workStations(layout);
  const wait = stationsOf(layout, "wait");
  const rest = stationsOf(layout, "rest");
  const fallbackWait = wait.length > 0 ? wait : stationsOf(layout, "walk");
  const fallbackRest = rest.length > 0 ? rest : stationsOf(layout, "walk");

  for (const bot of bots) {
    const role = roleOf(bot.state, bot.state === "waiting");
    let station: Station | undefined;
    if (role === "work") station = occupy(taken, work) ?? occupy(taken, fallbackWait);
    else if (role === "wait") station = occupy(taken, fallbackWait) ?? occupy(taken, work);
    else station = occupy(taken, fallbackRest) ?? occupy(taken, fallbackWait);
    if (!station) station = layout.stations[bot.index % layout.stations.length];
    if (!station) continue;
    taken.add(station.id);
    if (bot.stationId !== station.id) {
      bot.stationId = station.id;
      bot.path = pathTo(layout, { x: bot.x, y: bot.y }, { x: station.x, y: station.y });
      bot.pathI = 0;
      bot.seated = false;
    }
  }
}

export function createSim(worldBots: BotSnapshot[]): RoomSim {
  const layout = layoutForCount(worldBots.length);
  const bots: SimBot[] = worldBots.map((bot, index) => ({
    id: bot.id,
    name: bot.name || bot.id,
    look: bot.appearance?.avatar,
    index,
    state: bot.needsHuman ? "waiting" : bot.state,
    x: 4 + (index % 3) * 0.4,
    y: 4.2 + Math.floor(index / 3) * 0.3,
    facing: 1,
    pose: "stand",
    path: [],
    pathI: 0,
    stationId: null,
    bounce: 0,
    workT: index * 0.7,
    carry: null,
    carryUntil: 0,
    seated: false,
  }));
  assignStations(bots, layout);
  return { bots, lamps: {}, layout, time: 0 };
}

function syncRoster(sim: RoomSim, worldBots: BotSnapshot[]): void {
  const layout = layoutForCount(Math.max(1, worldBots.length));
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
      return previous;
    }
    return {
      id: bot.id,
      name: bot.name || bot.id,
      look: bot.appearance?.avatar,
      index,
      state,
      x: layout.cols * 0.5,
      y: layout.rows * 0.55,
      facing: 1,
      pose: "stand",
      path: [],
      pathI: 0,
      stationId: null,
      bounce: 0,
      workT: 0,
      carry: null,
      carryUntil: 0,
      seated: false,
    };
  });
  sim.bots = next;
  assignStations(sim.bots, layout);
}

function stepBot(bot: SimBot, dt: number, paused: boolean, layout: RoomLayout, time: number): void {
  bot.workT += paused ? 0 : dt;
  if (paused) {
    bot.bounce = 0;
    return;
  }
  const target = bot.path[bot.pathI];
  if (target) {
    const dx = target.x - bot.x;
    const dy = target.y - bot.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.06) {
      bot.x = target.x;
      bot.y = target.y;
      bot.pathI += 1;
    } else {
      const speed = 1.55;
      const step = Math.min(dist, speed * dt);
      bot.x += (dx / dist) * step;
      bot.y += (dy / dist) * step;
      bot.facing = dx - dy >= 0 ? 1 : -1;
      bot.pose = bot.carry ? "carry" : "walk";
      bot.bounce = Math.sin(time * 10 + bot.index) * 0.08;
      bot.seated = false;
      return;
    }
  }
  bot.bounce = 0;
  const station = layout.stations.find((item) => item.id === bot.stationId);
  const role = roleOf(bot.state, bot.state === "waiting");
  if (role === "wait") {
    bot.pose = "wait";
    bot.carry = null;
    return;
  }
  if (role === "rest") {
    bot.pose = "sit";
    bot.seated = true;
    bot.carry = null;
    return;
  }
  if (bot.carry && time < bot.carryUntil) {
    bot.pose = "carry";
    return;
  }
  if (bot.carry && time >= bot.carryUntil) {
    bot.carry = null;
    assignStations([bot], layout);
  }
  if (!bot.carry && bot.workT > 7 + (bot.index % 4) && station && station.kind !== "handoff") {
    const dest = layout.stations.find((item) => item.kind === "handoff") ?? workStations(layout).find((item) => item.id !== station.id);
    if (dest) {
      bot.carry = bot.index % 2 === 0 ? "envelope" : "scroll";
      bot.carryUntil = time + 3.2;
      bot.path = pathTo(layout, { x: bot.x, y: bot.y }, { x: dest.x, y: dest.y });
      bot.pathI = 0;
      bot.workT = 0;
      bot.pose = "carry";
      return;
    }
  }
  bot.pose = "work";
}

export function stepSim(sim: RoomSim, worldBots: BotSnapshot[], dt: number, paused: boolean): void {
  syncRoster(sim, worldBots);
  if (!paused) sim.time += dt;
  for (const bot of sim.bots) stepBot(bot, dt, paused, sim.layout, sim.time);
  const occupied = new Set(
    sim.bots.filter((bot) => bot.pose !== "walk" && bot.pose !== "carry").map((bot) => bot.stationId),
  );
  for (const station of sim.layout.stations) {
    if (!station.lampId) continue;
    const want = occupied.has(station.id) ? 1 : 0.18;
    const current = sim.lamps[station.lampId] ?? 0.18;
    sim.lamps[station.lampId] = paused ? want : current + (want - current) * Math.min(1, dt * 4);
  }
}
