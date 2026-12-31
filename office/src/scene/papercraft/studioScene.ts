import type { RoomLayout, Station } from "./layout";
import type { RoomSim, SimBot } from "./sim";

export const STUDIO_W = 1280;
export const STUDIO_H = 720;

const ROLES = ["coral", "mint", "plum", "steel", "rose", "sage", "apricot", "ochre", "lavender"] as const;
type Role = (typeof ROLES)[number];
type PoseName = "work" | "walk-right" | "walk-left" | "point" | "wait" | "sleep";

const LOOK_ROLE: Record<string, Role> = {
  coral: "coral",
  "blob-amber": "coral",
  mint: "mint",
  "blob-teal": "mint",
  plum: "plum",
  steel: "steel",
  "steel-blue": "steel",
  blue: "steel",
  rose: "rose",
  sage: "sage",
  apricot: "apricot",
  ochre: "ochre",
  lavender: "lavender",
};

interface Sprite {
  canvas: HTMLCanvasElement;
  /** Foot midpoint, so station anchors match the approved stills. */
  anchorX: number;
  anchorY: number;
}

interface Loaded {
  compact: HTMLCanvasElement;
  expanded: HTMLCanvasElement;
  deskCompact: HTMLCanvasElement;
  deskExpanded: HTMLCanvasElement;
  cushionCompact: HTMLCanvasElement;
  cushionExpanded: HTMLCanvasElement;
  sprites: Map<string, Sprite>;
  glow: HTMLCanvasElement;
}

function rasterize(image: HTMLImageElement): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth || image.width;
  canvas.height = image.naturalHeight || image.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx?.drawImage(image, 0, 0);
  return canvas;
}

function spriteFrom(image: HTMLImageElement): Sprite {
  const canvas = rasterize(image);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  let anchorX = canvas.width / 2;
  let anchorY = canvas.height - 1;
  if (ctx) {
    const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let feetY = 0;
    for (let y = height - 1; y >= 0; y--) {
      let hit = false;
      for (let x = 0; x < width; x++) {
        if (data[(y * width + x) * 4 + 3]! > 100) {
          hit = true;
          break;
        }
      }
      if (hit) {
        feetY = y;
        break;
      }
    }
    let minX = width;
    let maxX = 0;
    const band = Math.max(0, feetY - 16);
    for (let y = band; y <= feetY; y++) {
      for (let x = 0; x < width; x++) {
        if (data[(y * width + x) * 4 + 3]! <= 100) continue;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
    if (maxX >= minX) anchorX = (minX + maxX) / 2;
    anchorY = feetY;
  }
  return { canvas, anchorX, anchorY };
}

function makeGlow(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const glow = ctx.createRadialGradient(128, 128, 8, 128, 128, 128);
  glow.addColorStop(0, "rgba(255, 214, 140, 0.55)");
  glow.addColorStop(1, "rgba(255, 214, 140, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 256, 256);
  return canvas;
}

let loading: Promise<Loaded> | null = null;

function asset(name: string): string {
  return `${import.meta.env.BASE_URL}assets/studio/${name}`;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(src));
    image.src = src;
  });
}

export function loadStudioScene(): Promise<Loaded> {
  if (loading) return loading;
  const jobs: Array<Promise<void>> = [];
  const loaded: Loaded = {
    compact: document.createElement("canvas"),
    expanded: document.createElement("canvas"),
    deskCompact: document.createElement("canvas"),
    deskExpanded: document.createElement("canvas"),
    cushionCompact: document.createElement("canvas"),
    cushionExpanded: document.createElement("canvas"),
    sprites: new Map(),
    glow: makeGlow(),
  };
  const take = (key: "compact" | "expanded" | "deskCompact" | "deskExpanded" | "cushionCompact" | "cushionExpanded", file: string) => {
    jobs.push(
      loadImage(asset(file)).then((image) => {
        loaded[key] = rasterize(image);
      }),
    );
  };
  take("compact", "room-compact.webp");
  take("expanded", "room-expanded.webp");
  take("deskCompact", "desk-compact.webp");
  take("deskExpanded", "desk-expanded.webp");
  take("cushionCompact", "cushion-compact.webp");
  take("cushionExpanded", "cushion-expanded.webp");
  for (const role of ROLES) {
    for (const pose of ["work", "walk-right", "walk-left", "point", "wait", "sleep"] as PoseName[]) {
      const key = `${role}-${pose}`;
      jobs.push(
        loadImage(asset(`${key}.webp`)).then((image) => {
          loaded.sprites.set(key, spriteFrom(image));
        }),
      );
    }
  }
  loading = Promise.all(jobs).then(() => loaded);
  return loading;
}

export function roleFor(bot: SimBot): Role {
  const look = bot.look?.toLowerCase() ?? "";
  if (LOOK_ROLE[look]) return LOOK_ROLE[look];
  for (const [name, role] of Object.entries(LOOK_ROLE)) {
    if (look.includes(name)) return role;
  }
  const named = bot.name.toLowerCase();
  for (const role of ROLES) {
    if (named.includes(role)) return role;
  }
  return ROLES[bot.index % ROLES.length] ?? "coral";
}

function poseFor(bot: SimBot, station: Station | undefined): PoseName {
  if (bot.pose === "sit" || bot.seated) return "sleep";
  if (bot.pose === "wait" || bot.pose === "stand") return "wait";
  if (bot.pose === "walk" || bot.pose === "carry") return bot.facing >= 0 ? "walk-right" : "walk-left";
  if (station?.kind === "pinboard" || station?.kind === "shelf" || station?.kind === "handoff" || station?.kind === "walk") {
    return "point";
  }
  return "work";
}

export interface ViewFit {
  x: number;
  y: number;
  scale: number;
}

export function fitStudio(width: number, height: number, cover = false): ViewFit {
  const scale = cover ? Math.max(width / STUDIO_W, height / STUDIO_H) : Math.min(width / STUDIO_W, height / STUDIO_H);
  return {
    scale,
    x: (width - STUDIO_W * scale) / 2,
    y: (height - STUDIO_H * scale) / 2,
  };
}

export function studioToScreen(fit: ViewFit, x: number, y: number): { x: number; y: number } {
  return { x: fit.x + x * fit.scale, y: fit.y + y * fit.scale };
}

export function botScale(layout: RoomLayout, feetY: number): number {
  const depth = Math.max(0, Math.min(1, (feetY - 220) / 460));
  if (layout.tier === "large") return 0.52 + depth * 0.16;
  return 0.7 + depth * 0.22;
}

export function scaleForBot(layout: RoomLayout, bot: SimBot): number {
  const walking = bot.pose === "walk" || bot.pose === "carry";
  const station = layout.stations.find((item) => item.id === bot.stationId);
  if (!walking && station?.scale) return station.scale;
  return botScale(layout, bot.y);
}

export function deskFrontY(layout: RoomLayout): number {
  return layout.tier === "large" ? 348 : 372;
}

function drawShadow(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, seated: boolean) {
  ctx.save();
  ctx.fillStyle = "rgba(92, 62, 38, 0.22)";
  ctx.beginPath();
  ctx.ellipse(x, y + 2, (seated ? 46 : 34) * scale, (seated ? 14 : 10) * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGlow(ctx: CanvasRenderingContext2D, glow: HTMLCanvasElement, x: number, y: number, radius: number, amount: number) {
  ctx.save();
  ctx.globalAlpha = 0.18 + amount * 0.55;
  ctx.drawImage(glow, x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();
}

const COMPACT_LAMPS: Array<[string, number, number, number]> = [
  ["lamp-pendant", 498, 92, 120],
  ["lamp-desk", 456, 214, 88],
  ["lamp-pin", 1048, 168, 96],
  ["lamp-rest", 1012, 560, 78],
];

const EXPANDED_LAMPS: Array<[string, number, number, number]> = [
  ["lamp-pendant", 292, 118, 96],
  ["lamp-desk", 268, 236, 72],
  ["lamp-desk-b", 430, 214, 72],
  ["lamp-pin", 1124, 176, 92],
  ["lamp-floor", 1116, 548, 84],
  ["lamp-rest", 1010, 560, 80],
];

interface Backdrop {
  key: string;
  room: HTMLCanvasElement;
  desk: HTMLCanvasElement;
  deskBox: { x: number; y: number; w: number; h: number };
}

function opaqueBox(canvas: HTMLCanvasElement): { x: number; y: number; w: number; h: number } {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { x: 0, y: 0, w: canvas.width, h: canvas.height };
  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      if (data[(y * width + x) * 4 + 3]! < 8) continue;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < minX) return { x: 0, y: 0, w: 1, h: 1 };
  const pad = 4;
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(width - 1, maxX + pad);
  maxY = Math.min(height - 1, maxY + pad);
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

let backdrop: Backdrop | null = null;

function paintLayer(
  target: HTMLCanvasElement,
  fit: ViewFit,
  dpr: number,
  compact: HTMLCanvasElement,
  expanded: HTMLCanvasElement,
  blend: number,
  fill: string | null,
) {
  const ctx = target.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, target.width, target.height);
  } else {
    ctx.clearRect(0, 0, target.width, target.height);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.translate(fit.x, fit.y);
  ctx.scale(fit.scale, fit.scale);
  ctx.drawImage(compact, 0, 0, STUDIO_W, STUDIO_H);
  if (blend > 0.01) {
    ctx.globalAlpha = blend;
    ctx.drawImage(expanded, 0, 0, STUDIO_W, STUDIO_H);
    ctx.globalAlpha = 1;
  }
}

function ensureBackdrop(assets: Loaded, fit: ViewFit, dpr: number, cssW: number, cssH: number, blend: number): Backdrop {
  const step = Math.round(blend * 20) / 20;
  const key = `${cssW}x${cssH}@${dpr}:${step}`;
  if (backdrop && backdrop.key === key) return backdrop;
  const room = backdrop?.room ?? document.createElement("canvas");
  const desk = backdrop?.desk ?? document.createElement("canvas");
  const bw = Math.max(1, Math.round(cssW * dpr));
  const bh = Math.max(1, Math.round(cssH * dpr));
  if (room.width !== bw || room.height !== bh) {
    room.width = bw;
    room.height = bh;
  }
  if (desk.width !== bw || desk.height !== bh) {
    desk.width = bw;
    desk.height = bh;
  }
  paintLayer(room, fit, dpr, assets.compact, assets.expanded, step, "#f3ead9");
  paintLayer(desk, fit, dpr, assets.deskCompact, assets.deskExpanded, step, null);
  // Compact and expanded desk cutouts occupy different bounds. Recompute whenever
  // the cached layer key changes so the expanded desks are not clipped to the compact box.
  backdrop = { key, room, desk, deskBox: opaqueBox(desk) };
  return backdrop;
}

export function paintStudio(
  ctx: CanvasRenderingContext2D,
  assets: Loaded,
  sim: RoomSim,
  fit: ViewFit,
  time: number,
  paused: boolean,
  blend: number,
  cssW = STUDIO_W,
  cssH = STUDIO_H,
  dpr = 1,
) {
  const cached = ensureBackdrop(assets, fit, dpr, cssW, cssH, blend);
  const lamps = sim.layout.tier === "large" ? EXPANDED_LAMPS : COMPACT_LAMPS;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(cached.room, 0, 0);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.translate(fit.x, fit.y);
  ctx.scale(fit.scale, fit.scale);

  const occupied = sim.bots.some((bot) => bot.pose !== "walk" && bot.pose !== "carry");
  for (const [id, x, y, radius] of lamps) {
    const fallback = id === "lamp-pendant" ? (occupied ? 0.72 : 0.28) : 0.18;
    drawGlow(ctx, assets.glow, x, y, radius, sim.lamps[id] ?? fallback);
  }

  const cushion = sim.layout.tier === "large" ? assets.cushionExpanded : assets.cushionCompact;
  for (const bot of sim.bots) {
    const station = sim.layout.stations.find((item) => item.id === bot.stationId);
    const extra = station?.id === "rest-d" || (sim.layout.tier !== "large" && station?.id === "rest-b");
    if (!extra || !cushion.width) continue;
    const cw = sim.layout.tier === "large" ? 108 : 132;
    const ch = sim.layout.tier === "large" ? 78 : 96;
    ctx.drawImage(cushion, station.x - cw / 2, station.y - ch + 18, cw, ch);
  }

  const ordered = [...sim.bots].sort((a, b) => a.y - b.y);
  const front = deskFrontY(sim.layout);
  const deskBot = (bot: (typeof ordered)[number]) => {
    const station = sim.layout.stations.find((item) => item.id === bot.stationId);
    return station?.kind === "desk" && bot.pose !== "walk" && bot.pose !== "carry";
  };
  const behindDesk = (bot: (typeof ordered)[number]) => {
    if (deskBot(bot)) return true;
    if (bot.pose === "walk" || bot.pose === "carry") return bot.y < front;
    return bot.y < front;
  };
  const drawDesk = () => {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const box = cached.deskBox;
    ctx.drawImage(cached.desk, box.x, box.y, box.w, box.h, box.x, box.y, box.w, box.h);
    ctx.restore();
  };

  const paintBot = (bot: (typeof ordered)[number], shadow: boolean) => {
    const station = sim.layout.stations.find((item) => item.id === bot.stationId);
    const scale = scaleForBot(sim.layout, bot);
    const pose = poseFor(bot, station);
    const sprite = assets.sprites.get(`${roleFor(bot)}-${pose}`);
    if (!sprite) return;
    const working = bot.pose === "work";
    const bob = paused
      ? 0
      : bot.pose === "walk" || bot.pose === "carry"
        ? bot.bounce
        : Math.sin(time * (working ? 6.4 : 2.2) + bot.index) * (bot.pose === "sit" ? 1.6 : working ? 1.8 : 1.1);
    const tilt = !paused && (bot.pose === "walk" || bot.pose === "carry") ? Math.sin(time * 10 + bot.index) * 0.04 : 0;
    if (shadow) drawShadow(ctx, bot.x, bot.y, scale, bot.pose === "sit");
    ctx.save();
    ctx.translate(bot.x, bot.y - bob);
    ctx.rotate(tilt);
    const flip = pose === "point" && bot.facing < 0 ? -1 : 1;
    if (flip < 0) ctx.scale(-1, 1);
    const dw = sprite.canvas.width * scale;
    const dh = sprite.canvas.height * scale;
    const anchorX = flip < 0 ? sprite.canvas.width - sprite.anchorX : sprite.anchorX;
    ctx.drawImage(sprite.canvas, -anchorX * scale, -sprite.anchorY * scale, dw, dh);
    ctx.restore();
  };

  for (const bot of ordered) {
    if (!behindDesk(bot)) continue;
    paintBot(bot, !deskBot(bot));
  }
  drawDesk();
  for (const bot of ordered) {
    if (behindDesk(bot)) continue;
    paintBot(bot, true);
  }
  ctx.restore();
}

