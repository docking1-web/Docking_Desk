import { PAPER, botColor, shade } from "./palette";
import { WALL_H, depthKey, isoProject, type Camera } from "./iso";
import type { RoomLayout, Station } from "./layout";
import type { RoomSim, SimBot } from "./sim";

export interface DrawItem {
  depth: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
}

const BOT_SCALE = 2.15;
const spriteCache = new Map<string, HTMLCanvasElement>();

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

function wallQuad(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  a: [number, number],
  b: [number, number],
  fill: string,
) {
  const p0 = isoProject(a[0], a[1], 0, camera);
  const p1 = isoProject(b[0], b[1], 0, camera);
  const p2 = isoProject(b[0], b[1], WALL_H, camera);
  const p3 = isoProject(a[0], a[1], WALL_H, camera);
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.lineTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.lineTo(p3.x, p3.y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function wallCap(ctx: CanvasRenderingContext2D, camera: Camera, a: [number, number], b: [number, number], thick: number, axis: "x" | "y") {
  const ox = axis === "x" ? -thick : 0;
  const oy = axis === "y" ? -thick : 0;
  const p0 = isoProject(a[0], a[1], WALL_H, camera);
  const p1 = isoProject(b[0], b[1], WALL_H, camera);
  const p2 = isoProject(b[0] + ox, b[1] + oy, WALL_H, camera);
  const p3 = isoProject(a[0] + ox, a[1] + oy, WALL_H, camera);
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.lineTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.lineTo(p3.x, p3.y);
  ctx.closePath();
  ctx.fillStyle = PAPER.wallTop;
  ctx.fill();
}

function paperCloud(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string) {
  ctx.fillStyle = "rgba(90, 62, 42, 0.16)";
  ctx.beginPath();
  ctx.ellipse(x + 4, y + 6, w * 0.48, h * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, w * 0.34, h * 0.42, 0, 0, Math.PI * 2);
  ctx.ellipse(x + w * 0.28, y - h * 0.12, w * 0.3, h * 0.38, 0, 0, Math.PI * 2);
  ctx.ellipse(x + w * 0.52, y, w * 0.32, h * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
}

function plant(ctx: CanvasRenderingContext2D, camera: Camera, x: number, y: number) {
  const p = isoProject(x, y, 0, camera);
  const s = camera.zoom;
  shadowEllipse(ctx, p.x, p.y + 5 * s, 16 * s, 6 * s);
  fillRound(ctx, p.x - 10 * s, p.y - 12 * s, 20 * s, 14 * s, 4 * s, PAPER.pot);
  ctx.fillStyle = PAPER.hillSage;
  ctx.beginPath();
  ctx.ellipse(p.x - 8 * s, p.y - 22 * s, 8 * s, 12 * s, -0.45, 0, Math.PI * 2);
  ctx.ellipse(p.x + 8 * s, p.y - 22 * s, 8 * s, 12 * s, 0.45, 0, Math.PI * 2);
  ctx.ellipse(p.x, p.y - 30 * s, 7 * s, 13 * s, 0, 0, Math.PI * 2);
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
    ctx.ellipse(p.x, p.y + 18 * s, 40 * s * glow, 16 * s * glow, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 223, 158, ${0.16 + glow * 0.28})`;
    ctx.fill();
  }
  ctx.strokeStyle = PAPER.woodDark;
  ctx.lineWidth = 1.6 * s;
  ctx.beginPath();
  if (kind === "pendant") {
    ctx.moveTo(p.x, p.y - 42 * s);
    ctx.lineTo(p.x, p.y - 12 * s);
  } else if (kind === "floor") {
    ctx.moveTo(p.x, p.y + 18 * s);
    ctx.lineTo(p.x, p.y - 10 * s);
  } else {
    ctx.moveTo(p.x, p.y + 10 * s);
    ctx.lineTo(p.x, p.y - 8 * s);
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(p.x - 14 * s, p.y - 10 * s);
  ctx.quadraticCurveTo(p.x - 10 * s, p.y + 10 * s, p.x, p.y + 8 * s);
  ctx.quadraticCurveTo(p.x + 10 * s, p.y + 10 * s, p.x + 14 * s, p.y - 10 * s);
  ctx.quadraticCurveTo(p.x, p.y - 18 * s, p.x - 14 * s, p.y - 10 * s);
  ctx.fillStyle = glow > 0.45 ? PAPER.glow : PAPER.lamp;
  ctx.fill();
}

function books(ctx: CanvasRenderingContext2D, camera: Camera, x: number, y: number, n = 6) {
  const colors = [PAPER.hillClay, PAPER.hillSage, PAPER.hillLav, PAPER.wood, PAPER.hillCream, "#c9898d"];
  for (let i = 0; i < n; i++) {
    const fill = colors[i % colors.length] ?? PAPER.wood;
    isoBox(ctx, camera, x + i * 0.16, y, 0.14, 0.3, 0.48 + (i % 3) * 0.1, fill, shade(fill, -18), shade(fill, -28));
  }
}

function drawStation(ctx: CanvasRenderingContext2D, camera: Camera, station: Station, lamps: Record<string, number>) {
  const glow = station.lampId ? (lamps[station.lampId] ?? 0.18) : 0.18;
  if (station.kind === "desk") {
    shadowEllipse(ctx, isoProject(station.x, station.y, 0, camera).x, isoProject(station.x, station.y, 0, camera).y + 4, 28 * camera.zoom, 10 * camera.zoom);
    isoBox(ctx, camera, station.x - 1.15, station.y - 0.58, 2.35, 1.25, 0.58, PAPER.woodLite, PAPER.wood, PAPER.woodDark);
    isoBox(ctx, camera, station.x - 0.28, station.y - 0.32, 0.72, 0.1, 0.88, "#d9cbb8", "#c4b49e", "#b3a48e");
    isoBox(ctx, camera, station.x - 0.7, station.y + 0.1, 0.62, 0.28, 0.62, PAPER.cream, PAPER.trim, PAPER.woodLite);
    isoBox(ctx, camera, station.x + 0.32, station.y + 0.14, 0.26, 0.2, 0.68, PAPER.hillClay, shade(PAPER.hillClay, -16), shade(PAPER.hillClay, -26));
    lamp(ctx, camera, station.x + 0.62, station.y - 0.22, 0.78, glow, "desk");
  } else if (station.kind === "shelf") {
    const base = isoProject(station.x, station.y, 0, camera);
    shadowEllipse(ctx, base.x, base.y + 4, 26 * camera.zoom, 9 * camera.zoom);
    isoBox(ctx, camera, station.x - 0.95, station.y - 0.36, 1.9, 0.65, 1.95, PAPER.woodLite, PAPER.wood, PAPER.woodDark);
    const arch = isoProject(station.x, station.y, 1.72, camera);
    ctx.beginPath();
    ctx.arc(arch.x, arch.y + 8 * camera.zoom, 22 * camera.zoom, Math.PI, 0);
    ctx.strokeStyle = PAPER.woodDark;
    ctx.lineWidth = 3 * camera.zoom;
    ctx.stroke();
    books(ctx, camera, station.x - 0.58, station.y - 0.12, 7);
  } else if (station.kind === "pinboard") {
    isoBox(ctx, camera, station.x - 0.18, station.y - 0.05, 0.12, 0.12, 1.25, PAPER.wood, PAPER.woodDark, PAPER.woodDark);
    isoBox(ctx, camera, station.x + 0.62, station.y + 0.42, 0.12, 0.12, 1.25, PAPER.wood, PAPER.woodDark, PAPER.woodDark);
    isoBox(ctx, camera, station.x - 0.78, station.y - 0.22, 1.75, 0.14, 1.95, PAPER.cream, PAPER.trim, PAPER.woodLite);
    const note = isoProject(station.x, station.y, 1.15, camera);
    fillRound(ctx, note.x - 12 * camera.zoom, note.y - 10 * camera.zoom, 14 * camera.zoom, 12 * camera.zoom, 2, PAPER.sticky);
    fillRound(ctx, note.x + 4 * camera.zoom, note.y - 2 * camera.zoom, 13 * camera.zoom, 11 * camera.zoom, 2, PAPER.note);
    ctx.fillStyle = PAPER.hillClay;
    ctx.beginPath();
    ctx.arc(note.x - 6 * camera.zoom, note.y - 6 * camera.zoom, 2.2 * camera.zoom, 0, Math.PI * 2);
    ctx.fill();
    lamp(ctx, camera, station.x + 0.2, station.y, 1.95, glow, "pendant");
  } else if (station.kind === "rest") {
    const p = isoProject(station.x, station.y, 0, camera);
    shadowEllipse(ctx, p.x, p.y + 4 * camera.zoom, 20 * camera.zoom, 8 * camera.zoom);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 5 * camera.zoom, 20 * camera.zoom, 11 * camera.zoom, 0, 0, Math.PI * 2);
    ctx.fillStyle = PAPER.cushion;
    ctx.fill();
    ctx.strokeStyle = PAPER.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (station.kind === "wait") {
    const p = isoProject(station.x, station.y, 0, camera);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 16 * camera.zoom, 7 * camera.zoom, 0, 0, Math.PI * 2);
    ctx.fillStyle = PAPER.trim;
    ctx.fill();
  } else if (station.kind === "handoff") {
    isoBox(ctx, camera, station.x - 0.48, station.y - 0.48, 0.96, 0.96, 0.36, PAPER.woodLite, PAPER.wood, PAPER.woodDark);
    const p = isoProject(station.x, station.y, 0.38, camera);
    fillRound(ctx, p.x - 10 * camera.zoom, p.y - 7 * camera.zoom, 12 * camera.zoom, 9 * camera.zoom, 1.5, PAPER.note);
    fillRound(ctx, p.x - 4 * camera.zoom, p.y - 10 * camera.zoom, 12 * camera.zoom, 9 * camera.zoom, 1.5, PAPER.sticky);
  }
}

function makeGrain(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.clearRect(0, 0, width, height);
  for (let i = 0; i < Math.floor((width * height) / 180); i++) {
    const x = (i * 47) % width;
    const y = (i * 91) % height;
    ctx.fillStyle = i % 3 === 0 ? "rgba(90, 62, 42, 0.035)" : "rgba(255, 248, 236, 0.04)";
    ctx.fillRect(x, y, 1.4, 1.4);
  }
  return canvas;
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

  wallQuad(ctx, camera, [0, 0], [0, layout.rows], PAPER.wallInner);
  wallQuad(ctx, camera, [0, 0], [layout.cols, 0], PAPER.wallEdge);
  wallCap(ctx, camera, [0, 0], [0, layout.rows], 0.18, "x");
  wallCap(ctx, camera, [0, 0], [layout.cols, 0], 0.18, "y");

  const leftWall = isoProject(0, layout.rows * 0.42, 1.35, camera);
  const rightWall = isoProject(layout.cols * 0.48, 0, 1.45, camera);
  paperCloud(ctx, leftWall.x + 18 * camera.zoom, leftWall.y, 54 * camera.zoom, 28 * camera.zoom, PAPER.hillClay);
  paperCloud(ctx, leftWall.x + 70 * camera.zoom, leftWall.y + 18 * camera.zoom, 48 * camera.zoom, 24 * camera.zoom, PAPER.hillCream);
  paperCloud(ctx, rightWall.x, rightWall.y, 62 * camera.zoom, 30 * camera.zoom, PAPER.hillLav);
  paperCloud(ctx, rightWall.x + 68 * camera.zoom, rightWall.y + 16 * camera.zoom, 50 * camera.zoom, 26 * camera.zoom, PAPER.hillSage);

  const floor = [
    isoProject(0, 0, 0, camera),
    isoProject(layout.cols, 0, 0, camera),
    isoProject(layout.cols, layout.rows, 0, camera),
    isoProject(0, layout.rows, 0, camera),
  ];
  const slab = 0.16;
  const frontL = isoProject(0, layout.rows, -slab, camera);
  const frontR = isoProject(layout.cols, layout.rows, -slab, camera);
  const sideR = isoProject(layout.cols, 0, -slab, camera);
  ctx.beginPath();
  ctx.moveTo(floor[3]!.x, floor[3]!.y);
  ctx.lineTo(floor[2]!.x, floor[2]!.y);
  ctx.lineTo(frontR.x, frontR.y);
  ctx.lineTo(frontL.x, frontL.y);
  ctx.closePath();
  ctx.fillStyle = PAPER.floorSide;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(floor[1]!.x, floor[1]!.y);
  ctx.lineTo(floor[2]!.x, floor[2]!.y);
  ctx.lineTo(frontR.x, frontR.y);
  ctx.lineTo(sideR.x, sideR.y);
  ctx.closePath();
  ctx.fillStyle = shade(PAPER.floorSide, -12);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(floor[0]!.x, floor[0]!.y);
  for (let i = 1; i < floor.length; i++) ctx.lineTo(floor[i]!.x, floor[i]!.y);
  ctx.closePath();
  ctx.fillStyle = PAPER.floor;
  ctx.fill();

  ctx.fillStyle = "rgba(90, 62, 42, 0.1)";
  ctx.beginPath();
  ctx.moveTo(floor[0]!.x, floor[0]!.y);
  ctx.lineTo(isoProject(0.55, 0, 0, camera).x, isoProject(0.55, 0, 0, camera).y);
  ctx.lineTo(isoProject(0.55, layout.rows, 0, camera).x, isoProject(0.55, layout.rows, 0, camera).y);
  ctx.lineTo(floor[3]!.x, floor[3]!.y);
  ctx.closePath();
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

  const rug = isoProject(layout.cols * 0.5, layout.rows * 0.52, 0.01, camera);
  ctx.beginPath();
  ctx.ellipse(rug.x, rug.y, 62 * camera.zoom, 28 * camera.zoom, 0, 0, Math.PI * 2);
  ctx.fillStyle = PAPER.rug;
  ctx.fill();

  if (layout.tier !== "small") {
    const seamA = isoProject(layout.cols * 0.5, 0.15, 0, camera);
    const seamB = isoProject(layout.cols * 0.5, layout.rows, 0, camera);
    ctx.strokeStyle = PAPER.seam;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(seamA.x, seamA.y);
    ctx.lineTo(seamB.x, seamB.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (layout.tier === "large") {
    isoBox(ctx, camera, 0.15, 7.3, 3.3, 0.16, 0.72, PAPER.wallTop, PAPER.wallInner, PAPER.wallEdge);
    isoBox(ctx, camera, 8.5, 7.3, 3.3, 0.16, 0.72, PAPER.wallTop, PAPER.wallInner, PAPER.wallEdge);
    isoBox(ctx, camera, 4.7, 0.15, 2.6, 0.42, 1.55, PAPER.woodLite, PAPER.wood, PAPER.woodDark);
    books(ctx, camera, 4.85, 0.22, 8);
    isoBox(ctx, camera, 7.15, 0.15, 0.42, 2.2, 1.55, PAPER.woodLite, PAPER.wood, PAPER.woodDark);
    books(ctx, camera, 7.22, 0.35, 5);
  }

  plant(ctx, camera, 0.7, layout.rows - 0.8);
  plant(ctx, camera, layout.cols - 0.8, 1.1);
  if (layout.tier === "large") {
    plant(ctx, camera, 0.8, 1.0);
    plant(ctx, camera, layout.cols - 1.1, layout.rows - 0.9);
    plant(ctx, camera, 1.1, 8.8);
    lamp(ctx, camera, layout.cols * 0.5, 1.2, 2.25, 0.35, "pendant");
  }
  if (layout.tier !== "small") {
    lamp(ctx, camera, 2.2, 2.2, 2.15, 0.3, "pendant");
    lamp(ctx, camera, layout.cols - 2.2, 2.0, 2.15, 0.3, "pendant");
  }

  const grain = makeGrain(width, height);
  ctx.drawImage(grain, 0, 0);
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

function paintBotBody(ctx: CanvasRenderingContext2D, bot: SimBot, s: number, time: number, paused: boolean) {
  const body = botColor(bot.look, bot.index);
  const dark = shade(body, -22);
  const lite = shade(body, 18);
  const sleeping = bot.pose === "sit";
  const walk = bot.pose === "walk" || bot.pose === "carry";
  const step = walk && !paused ? Math.sin(time * 10 + bot.index) : 0;

  fillRound(ctx, -7 * s, -8 * s + step * 2 * s, 6.4 * s, 9.2 * s, 2.6 * s, dark);
  fillRound(ctx, 1 * s, -8 * s - step * 2 * s, 6.4 * s, 9.2 * s, 2.6 * s, dark);
  fillRound(ctx, -12 * s, -24 * s, 24 * s, 17 * s, 7 * s, body);
  fillRound(ctx, -10 * s, -23 * s, 8 * s, 14 * s, 4 * s, lite);
  fillRound(ctx, -8.5 * s, -19 * s, 17 * s, 8.5 * s, 3.2 * s, dark);

  const armRaise = bot.pose === "wait" ? -12 * s : bot.pose === "work" && !paused ? Math.sin(time * 8 + bot.index) * 2 * s : 0;
  fillRound(ctx, -17.5 * s, -21 * s, 6.6 * s, 12 * s, 3.2 * s, body);
  fillRound(ctx, 11 * s, -21 * s + armRaise, 6.6 * s, 12 * s, 3.2 * s, body);

  fillRound(ctx, -13.5 * s, -43 * s, 27 * s, 22 * s, 9 * s, body);
  fillRound(ctx, -12 * s, -42 * s, 8 * s, 18 * s, 5 * s, lite);
  ctx.beginPath();
  ctx.arc(-14.5 * s, -32 * s, 4.6 * s, 0, Math.PI * 2);
  ctx.arc(14.5 * s, -32 * s, 4.6 * s, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  fillRound(ctx, -9 * s, -38.5 * s, 18 * s, 12 * s, 4.4 * s, PAPER.visor);

  ctx.fillStyle = PAPER.eye;
  if (sleeping) {
    ctx.strokeStyle = PAPER.eye;
    ctx.lineWidth = 1.5 * s;
    ctx.beginPath();
    ctx.arc(-3.6 * s, -33 * s, 2.4 * s, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(3.6 * s, -33 * s, 2.4 * s, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(-3.6 * s, -33.2 * s, 1.7 * s, 0, Math.PI * 2);
    ctx.arc(3.6 * s, -33.2 * s, 1.7 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PAPER.eye;
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath();
    ctx.arc(0, -29.2 * s, 2.6 * s, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  ctx.strokeStyle = sleeping ? shade(body, -10) : body;
  ctx.lineWidth = 1.8 * s;
  ctx.beginPath();
  ctx.moveTo(0, -43 * s);
  ctx.lineTo(0, -50 * s);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -52.2 * s, 2.6 * s, 0, Math.PI * 2);
  ctx.fillStyle = sleeping ? shade(PAPER.glow, -50) : PAPER.glow;
  ctx.fill();
  if (bot.carry) drawCarry(ctx, bot, 0, -17 * s, s);
}

function botSprite(bot: SimBot, s: number, time: number, paused: boolean): HTMLCanvasElement {
  const walkFrame = bot.pose === "walk" || bot.pose === "carry" ? Math.round(Math.sin(time * 10 + bot.index) * 2) : 0;
  const workFrame = bot.pose === "work" && !paused ? Math.round(Math.sin(time * 8 + bot.index) * 2) : 0;
  const key = `${bot.look ?? bot.index}:${bot.pose}:${bot.facing}:${bot.carry ?? ""}:${walkFrame}:${workFrame}:${s.toFixed(2)}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  const size = Math.ceil(78 * s);
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.translate(size / 2, size * 0.78);
    ctx.scale(bot.facing, 1);
    paintBotBody(ctx, bot, s, time, paused);
  }
  if (spriteCache.size > 240) spriteCache.clear();
  spriteCache.set(key, canvas);
  return canvas;
}

export function drawBot(ctx: CanvasRenderingContext2D, camera: Camera, bot: SimBot, time: number, paused: boolean) {
  const p = isoProject(bot.x, bot.y, 0, camera);
  const s = camera.zoom * BOT_SCALE * (bot.seated ? 0.92 : 1);
  const bounce = paused ? 0 : bot.bounce * 18 * camera.zoom;
  shadowEllipse(ctx, p.x, p.y + 4 * camera.zoom, 22 * s * 0.42, 8 * s * 0.42);
  const sprite = botSprite(bot, s, time, paused);
  ctx.drawImage(sprite, p.x - sprite.width / 2, p.y - bounce - sprite.height * 0.78);
}

export function collectDynamic(camera: Camera, sim: RoomSim, paused: boolean): DrawItem[] {
  const items: DrawItem[] = [];
  for (const station of sim.layout.stations) {
    if (station.kind === "walk") continue;
    items.push({
      depth: depthKey(station.x, station.y, station.kind === "shelf" || station.kind === "pinboard" ? -0.25 : 0),
      draw: (c) => drawStation(c, camera, station, sim.lamps),
    });
  }
  if (sim.layout.tier === "large") {
    items.push({
      depth: depthKey(9.8, 8.8, 0.4),
      draw: (c) => lamp(c, camera, 10.2, 8.8, 1.5, sim.lamps["lamp-rest"] ?? 0.18, "floor"),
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
  clear = true,
) {
  if (clear) {
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(staticLayer, 0, 0);
  }
  const items = collectDynamic(camera, sim, paused);
  for (const item of items) item.draw(ctx);
}

export function makeLayer(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  return canvas;
}
