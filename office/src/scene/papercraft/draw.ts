import { PAPER, botColor, shade } from "./palette";
import { depthKey, isoProject, type Camera } from "./iso";
import type { RoomLayout, Station } from "./layout";
import type { RoomSim, SimBot } from "./sim";

export interface DrawItem {
  depth: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function fillRound(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string) {
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
}

function isoBox(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  x: number,
  y: number,
  w: number,
  d: number,
  h: number,
  top: string,
  left: string,
  right: string,
) {
  const a = isoProject(x, y, h, camera);
  const b = isoProject(x + w, y, h, camera);
  const c = isoProject(x + w, y + d, h, camera);
  const d0 = isoProject(x, y + d, h, camera);
  const b1 = isoProject(x + w, y, 0, camera);
  const c1 = isoProject(x + w, y + d, 0, camera);
  const d1 = isoProject(x, y + d, 0, camera);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.lineTo(d0.x, d0.y);
  ctx.closePath();
  ctx.fillStyle = top;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(d0.x, d0.y);
  ctx.lineTo(c.x, c.y);
  ctx.lineTo(c1.x, c1.y);
  ctx.lineTo(d1.x, d1.y);
  ctx.closePath();
  ctx.fillStyle = left;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.lineTo(c1.x, c1.y);
  ctx.lineTo(b1.x, b1.y);
  ctx.closePath();
  ctx.fillStyle = right;
  ctx.fill();
}

function shadowEllipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = PAPER.shadow;
  ctx.fill();
}

function hill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string) {
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.quadraticCurveTo(x + w * 0.25, y, x + w * 0.5, y + h * 0.35);
  ctx.quadraticCurveTo(x + w * 0.75, y - h * 0.1, x + w, y + h);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function plant(ctx: CanvasRenderingContext2D, camera: Camera, x: number, y: number) {
  const p = isoProject(x, y, 0, camera);
  const s = camera.zoom;
  shadowEllipse(ctx, p.x, p.y + 4 * s, 12 * s, 5 * s);
  fillRound(ctx, p.x - 8 * s, p.y - 10 * s, 16 * s, 12 * s, 3 * s, PAPER.pot);
  ctx.fillStyle = PAPER.hillSage;
  ctx.beginPath();
  ctx.ellipse(p.x - 6 * s, p.y - 18 * s, 7 * s, 10 * s, -0.4, 0, Math.PI * 2);
  ctx.ellipse(p.x + 6 * s, p.y - 18 * s, 7 * s, 10 * s, 0.4, 0, Math.PI * 2);
  ctx.ellipse(p.x, p.y - 24 * s, 6 * s, 11 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

function lamp(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  x: number,
  y: number,
  z: number,
  glow: number,
  kind: "pendant" | "desk" | "floor",
) {
  const p = isoProject(x, y, z, camera);
  const s = camera.zoom;
  if (glow > 0.2) {
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 18 * s, 28 * s * glow, 12 * s * glow, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 223, 158, ${0.18 + glow * 0.28})`;
    ctx.fill();
  }
  ctx.strokeStyle = PAPER.woodDark;
  ctx.lineWidth = 1.4 * s;
  ctx.beginPath();
  if (kind === "pendant") {
    ctx.moveTo(p.x, p.y - 36 * s);
    ctx.lineTo(p.x, p.y - 10 * s);
  } else if (kind === "floor") {
    ctx.moveTo(p.x, p.y + 16 * s);
    ctx.lineTo(p.x, p.y - 8 * s);
  } else {
    ctx.moveTo(p.x, p.y + 8 * s);
    ctx.lineTo(p.x, p.y - 6 * s);
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(p.x - 12 * s, p.y - 8 * s);
  ctx.quadraticCurveTo(p.x, p.y + 8 * s, p.x + 12 * s, p.y - 8 * s);
  ctx.quadraticCurveTo(p.x, p.y - 16 * s, p.x - 12 * s, p.y - 8 * s);
  ctx.fillStyle = glow > 0.45 ? PAPER.glow : PAPER.lamp;
  ctx.fill();
}

function books(ctx: CanvasRenderingContext2D, camera: Camera, x: number, y: number) {
  const colors = [PAPER.hillClay, PAPER.hillSage, PAPER.hillLav, PAPER.wood, PAPER.hillCream];
  for (let i = 0; i < 5; i++) {
    isoBox(ctx, camera, x + i * 0.18, y, 0.16, 0.28, 0.55 + (i % 3) * 0.08, colors[i] ?? PAPER.wood, shade(colors[i] ?? PAPER.wood, -18), shade(colors[i] ?? PAPER.wood, -28));
  }
}

function drawStation(ctx: CanvasRenderingContext2D, camera: Camera, station: Station, lamps: Record<string, number>) {
  const glow = station.lampId ? (lamps[station.lampId] ?? 0.18) : 0.18;
  if (station.kind === "desk") {
    isoBox(ctx, camera, station.x - 0.85, station.y - 0.42, 1.8, 0.95, 0.5, PAPER.woodLite, PAPER.wood, PAPER.woodDark);
    isoBox(ctx, camera, station.x - 0.15, station.y - 0.22, 0.55, 0.08, 0.72, "#d9cbb8", "#c4b49e", "#b3a48e");
    isoBox(ctx, camera, station.x - 0.45, station.y + 0.05, 0.5, 0.22, 0.46, PAPER.cream, PAPER.trim, PAPER.woodLite);
    lamp(ctx, camera, station.x + 0.55, station.y - 0.2, 0.7, glow, "desk");
  } else if (station.kind === "shelf") {
    isoBox(ctx, camera, station.x - 0.7, station.y - 0.28, 1.4, 0.5, 1.55, PAPER.woodLite, PAPER.wood, PAPER.woodDark);
    books(ctx, camera, station.x - 0.45, station.y - 0.08);
  } else if (station.kind === "pinboard") {
    isoBox(ctx, camera, station.x - 0.15, station.y - 0.08, 0.12, 0.12, 1.15, PAPER.wood, PAPER.woodDark, PAPER.woodDark);
    isoBox(ctx, camera, station.x + 0.55, station.y + 0.35, 0.12, 0.12, 1.15, PAPER.wood, PAPER.woodDark, PAPER.woodDark);
    isoBox(ctx, camera, station.x - 0.55, station.y - 0.15, 1.3, 0.12, 1.55, PAPER.cream, PAPER.trim, PAPER.woodLite);
    const note = isoProject(station.x, station.y, 1.1, camera);
    fillRound(ctx, note.x - 10 * camera.zoom, note.y - 8 * camera.zoom, 12 * camera.zoom, 10 * camera.zoom, 2, PAPER.sticky);
    fillRound(ctx, note.x + 4 * camera.zoom, note.y - 2 * camera.zoom, 11 * camera.zoom, 9 * camera.zoom, 2, PAPER.note);
    lamp(ctx, camera, station.x + 0.2, station.y, 1.8, glow, "pendant");
  } else if (station.kind === "rest") {
    const p = isoProject(station.x, station.y, 0, camera);
    shadowEllipse(ctx, p.x, p.y + 3 * camera.zoom, 16 * camera.zoom, 7 * camera.zoom);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 4 * camera.zoom, 16 * camera.zoom, 9 * camera.zoom, 0, 0, Math.PI * 2);
    ctx.fillStyle = PAPER.cushion;
    ctx.fill();
    ctx.strokeStyle = PAPER.trim;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else if (station.kind === "wait") {
    const p = isoProject(station.x, station.y, 0, camera);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 14 * camera.zoom, 6 * camera.zoom, 0, 0, Math.PI * 2);
    ctx.fillStyle = PAPER.trim;
    ctx.fill();
  } else if (station.kind === "handoff") {
    isoBox(ctx, camera, station.x - 0.4, station.y - 0.4, 0.8, 0.8, 0.32, PAPER.woodLite, PAPER.wood, PAPER.woodDark);
    const p = isoProject(station.x, station.y, 0.34, camera);
    fillRound(ctx, p.x - 8 * camera.zoom, p.y - 6 * camera.zoom, 10 * camera.zoom, 8 * camera.zoom, 1.5, PAPER.note);
  }
}

export function paintStaticRoom(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  layout: RoomLayout,
  camera: Camera,
) {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = PAPER.wall;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = PAPER.wallHi;
  ctx.fillRect(0, 0, width, height * 0.42);

  hill(ctx, width * 0.02, height * 0.18, width * 0.28, height * 0.16, PAPER.hillClay);
  hill(ctx, width * 0.28, height * 0.14, width * 0.32, height * 0.18, PAPER.hillLav);
  hill(ctx, width * 0.58, height * 0.17, width * 0.3, height * 0.15, PAPER.hillSage);
  hill(ctx, width * 0.12, height * 0.26, width * 0.34, height * 0.12, PAPER.hillCream);

  const floor: Array<{ x: number; y: number }> = [
    isoProject(0, 0, 0, camera),
    isoProject(layout.cols, 0, 0, camera),
    isoProject(layout.cols, layout.rows, 0, camera),
    isoProject(0, layout.rows, 0, camera),
  ];
  ctx.beginPath();
  ctx.moveTo(floor[0]!.x, floor[0]!.y);
  for (let i = 1; i < floor.length; i++) ctx.lineTo(floor[i]!.x, floor[i]!.y);
  ctx.closePath();
  ctx.fillStyle = PAPER.floor;
  ctx.fill();

  ctx.strokeStyle = PAPER.floorSeam;
  ctx.lineWidth = 1;
  for (let i = 1; i < layout.rows; i++) {
    const a = isoProject(0, i, 0, camera);
    const b = isoProject(layout.cols, i, 0, camera);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  const trimA = isoProject(0, 0, 0.08, camera);
  const trimB = isoProject(layout.cols, 0, 0.08, camera);
  const trimC = isoProject(0, layout.rows, 0.08, camera);
  ctx.strokeStyle = PAPER.trim;
  ctx.lineWidth = 6 * camera.zoom;
  ctx.beginPath();
  ctx.moveTo(trimC.x, trimC.y);
  ctx.lineTo(trimA.x, trimA.y);
  ctx.lineTo(trimB.x, trimB.y);
  ctx.stroke();

  const rug = isoProject(layout.cols * 0.5, layout.rows * 0.52, 0.01, camera);
  ctx.beginPath();
  ctx.ellipse(rug.x, rug.y, 52 * camera.zoom, 24 * camera.zoom, 0, 0, Math.PI * 2);
  ctx.fillStyle = PAPER.rug;
  ctx.fill();

  if (layout.tier !== "small") {
    const seam = isoProject(layout.cols * 0.5, 0.2, 0, camera);
    ctx.strokeStyle = PAPER.seam;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(seam.x, seam.y);
    ctx.lineTo(isoProject(layout.cols * 0.5, layout.rows, 0, camera).x, isoProject(layout.cols * 0.5, layout.rows, 0, camera).y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  plant(ctx, camera, 0.7, layout.rows - 0.8);
  plant(ctx, camera, layout.cols - 0.8, 1.1);
  if (layout.tier === "large") {
    plant(ctx, camera, 0.8, 1.0);
    plant(ctx, camera, layout.cols - 1.1, layout.rows - 0.9);
    lamp(ctx, camera, layout.cols * 0.5, 1.2, 2.1, 0.35, "pendant");
  }
  if (layout.tier !== "small") {
    lamp(ctx, camera, 2.2, 2.2, 2.0, 0.3, "pendant");
    lamp(ctx, camera, layout.cols - 2.2, 2.0, 2.0, 0.3, "pendant");
  }
}

function drawCarry(ctx: CanvasRenderingContext2D, bot: SimBot, x: number, y: number, s: number) {
  if (bot.carry === "envelope") {
    fillRound(ctx, x - 8 * s, y - 6 * s, 16 * s, 11 * s, 2, PAPER.note);
    ctx.strokeStyle = PAPER.woodDark;
    ctx.beginPath();
    ctx.moveTo(x - 8 * s, y - 6 * s);
    ctx.lineTo(x, y);
    ctx.lineTo(x + 8 * s, y - 6 * s);
    ctx.stroke();
  } else if (bot.carry === "scroll") {
    fillRound(ctx, x - 9 * s, y - 4 * s, 18 * s, 7 * s, 3, PAPER.cream);
    ctx.strokeStyle = PAPER.wood;
    ctx.stroke();
  }
}

export function drawBot(ctx: CanvasRenderingContext2D, camera: Camera, bot: SimBot, time: number, paused: boolean) {
  const body = botColor(bot.look, bot.index);
  const dark = shade(body, -22);
  const p = isoProject(bot.x, bot.y, 0, camera);
  const s = camera.zoom * 1.18 * (bot.seated ? 0.92 : 1);
  const bounce = paused ? 0 : bot.bounce * 18 * camera.zoom;
  const x = p.x;
  const y = p.y - bounce;
  shadowEllipse(ctx, p.x, p.y + 3 * s, 14 * s, 5.5 * s);

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(bot.facing, 1);

  const sleeping = bot.pose === "sit";
  const walk = bot.pose === "walk" || bot.pose === "carry";
  const step = walk && !paused ? Math.sin(time * 10 + bot.index) : 0;

  fillRound(ctx, -7 * s, -8 * s + step * 2 * s, 6 * s, 9 * s, 2.4 * s, dark);
  fillRound(ctx, 1 * s, -8 * s - step * 2 * s, 6 * s, 9 * s, 2.4 * s, dark);
  fillRound(ctx, -11 * s, -22 * s, 22 * s, 16 * s, 6 * s, body);
  fillRound(ctx, -8 * s, -18 * s, 16 * s, 8 * s, 3 * s, dark);

  const armRaise = bot.pose === "wait" ? -10 * s : bot.pose === "work" && !paused ? Math.sin(time * 8 + bot.index) * 2 * s : 0;
  fillRound(ctx, -16 * s, -20 * s, 6 * s, 11 * s, 3 * s, body);
  fillRound(ctx, 10 * s, -20 * s + armRaise, 6 * s, 11 * s, 3 * s, body);

  fillRound(ctx, -12 * s, -40 * s, 24 * s, 20 * s, 8 * s, body);
  ctx.beginPath();
  ctx.arc(-13 * s, -30 * s, 4.2 * s, 0, Math.PI * 2);
  ctx.arc(13 * s, -30 * s, 4.2 * s, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  fillRound(ctx, -8 * s, -36 * s, 16 * s, 11 * s, 4 * s, PAPER.visor);

  ctx.fillStyle = PAPER.eye;
  if (sleeping) {
    ctx.strokeStyle = PAPER.eye;
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath();
    ctx.arc(-3.4 * s, -31 * s, 2.2 * s, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(3.4 * s, -31 * s, 2.2 * s, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(-3.4 * s, -31.2 * s, 1.5 * s, 0, Math.PI * 2);
    ctx.arc(3.4 * s, -31.2 * s, 1.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PAPER.eye;
    ctx.lineWidth = 1.3 * s;
    ctx.beginPath();
    ctx.arc(0, -27.4 * s, 2.4 * s, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  ctx.strokeStyle = sleeping ? shade(body, -10) : body;
  ctx.lineWidth = 1.6 * s;
  ctx.beginPath();
  ctx.moveTo(0, -40 * s);
  ctx.lineTo(0, -46 * s);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -48 * s, 2.3 * s, 0, Math.PI * 2);
  ctx.fillStyle = sleeping ? shade(PAPER.glow, -40) : PAPER.glow;
  ctx.fill();

  if (bot.carry) drawCarry(ctx, bot, 0, -16 * s, s);
  ctx.restore();
}

export function collectDynamic(camera: Camera, sim: RoomSim, paused: boolean): DrawItem[] {
  const items: DrawItem[] = [];
  for (const station of sim.layout.stations) {
    items.push({
      depth: depthKey(station.x, station.y, station.kind === "shelf" || station.kind === "pinboard" ? -0.2 : 0),
      draw: (c) => drawStation(c, camera, station, sim.lamps),
    });
  }
  if (sim.layout.tier === "large") {
    items.push({
      depth: depthKey(9.8, 8.8, 0.4),
      draw: (c) => lamp(c, camera, 10.2, 8.8, 1.4, sim.lamps["lamp-rest"] ?? 0.18, "floor"),
    });
  }
  for (const bot of sim.bots) {
    items.push({
      depth: depthKey(bot.x, bot.y, 0.35),
      draw: (c) => drawBot(c, camera, bot, sim.time, paused),
    });
  }
  return items.sort((a, b) => a.depth - b.depth);
}

export function paintFrame(
  ctx: CanvasRenderingContext2D,
  staticLayer: CanvasImageSource,
  camera: Camera,
  sim: RoomSim,
  paused: boolean,
  width: number,
  height: number,
) {
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(staticLayer, 0, 0);
  const items = collectDynamic(camera, sim, paused);
  for (const item of items) item.draw(ctx);
}

export function makeLayer(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  return canvas;
}

