import { useEffect, useRef, useState } from "react";
import type { BotSnapshot } from "../../engine/types";
import { backingSize } from "../../view/backing";
import { tierForCount, type RoomTier } from "./layout";
import { createSim, stepSim, type RoomSim } from "./sim";
import { fitStudio, loadStudioScene, paintStudio, scaleForBot, studioToScreen } from "./studioScene";

export interface AskAnchor {
  botId: string;
  name: string;
  question: string;
  choices: Array<{ id: string; label: string }>;
  x: number;
  y: number;
  /** Screen-space head used to keep the prompt beside its own bot. */
  headX?: number;
  headY?: number;
}

const ASK_W_NARROW = 280;
const ASK_H_NARROW = 148;

function overlaps(ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number): boolean {
  return ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah;
}

function askSize(width: number, height = 900): { w: number; h: number } {
  if (height <= 220) return { w: Math.min(128, Math.max(96, width - 16)), h: 58 };
  if (width <= 520) return { w: Math.min(ASK_W_NARROW, width - 16), h: ASK_H_NARROW };
  return { w: 176, h: 96 };
}

function clampAsk(ask: AskAnchor, width: number, height: number, size: { w: number; h: number }): AskAnchor {
  return {
    ...ask,
    x: Math.max(8, Math.min(width - size.w - 8, ask.x)),
    y: Math.max(8, Math.min(height - size.h - 8, ask.y)),
  };
}

function hitsAny(
  ask: AskAnchor,
  placed: AskAnchor[],
  faces: Array<{ x: number; y: number; w: number; h: number }>,
  size: { w: number; h: number },
): boolean {
  if (placed.some((other) => overlaps(ask.x, ask.y, size.w, size.h, other.x, other.y, size.w, size.h))) return true;
  return faces.some((face) => overlaps(ask.x, ask.y, size.w, size.h, face.x, face.y, face.w, face.h));
}

function nearOwnBot(
  ask: AskAnchor,
  size: { w: number; h: number },
  body?: { x: number; y: number; w: number; h: number },
): boolean {
  const headX = ask.headX ?? ask.x + size.w / 2;
  const headY = ask.headY ?? ask.y + size.h;
  const target = body ?? { x: headX - 8, y: headY - 8, w: 16, h: 16 };
  const dx = ask.x + size.w < target.x ? target.x - (ask.x + size.w) : target.x + target.w < ask.x ? ask.x - (target.x + target.w) : 0;
  const dy = ask.y + size.h < target.y ? target.y - (ask.y + size.h) : target.y + target.h < ask.y ? ask.y - (target.y + target.h) : 0;
  return Math.hypot(dx, dy) <= 28;
}

function separateAsks(
  asks: AskAnchor[],
  width: number,
  height: number,
  bodies: Array<{ id: string; x: number; y: number; w: number; h: number }>,
  desks: Array<{ x: number; y: number; w: number; h: number }> = [],
): AskAnchor[] {
  const size = askSize(width, height);
  const placed: AskAnchor[] = [];
  const ordered = [...asks].sort((a, b) => a.x - b.x || a.y - b.y);
  for (const source of ordered) {
    const headX = source.headX ?? source.x + size.w / 2;
    const headY = source.headY ?? source.y + size.h;
    const body = bodies.find((item) => item.id === source.botId);
    const faces = bodies.map((item) => ({
      ...item,
      h: Math.max(28, item.h * 0.42),
    }));
    const ownFace = faces.find((item) => item.id === source.botId);
    const otherFaces = faces.filter((item) => item.id !== source.botId);
    const preferRight = headX < width * 0.55;
    const side = preferRight ? 1 : -1;
    const bodyLeft = body ? body.x : headX - 28;
    const bodyRight = body ? body.x + body.w : headX + 28;
    const candidates = [
      { x: headX - size.w / 2, y: headY - size.h - 8 },
      { x: bodyRight + 10, y: headY - size.h * 0.15 },
      { x: bodyLeft - size.w - 10, y: headY - size.h * 0.15 },
      { x: headX - size.w / 2 + side * 22, y: headY - size.h - 8 },
      { x: headX - size.w / 2 - side * 22, y: headY - size.h - 8 },
      { x: bodyRight + 10, y: headY - size.h - 4 },
      { x: bodyLeft - size.w - 10, y: headY - size.h - 4 },
      { x: headX + (preferRight ? 8 : -size.w - 8), y: headY - size.h * 0.55 },
      { x: headX + (preferRight ? -size.w - 8 : 8), y: headY - size.h * 0.55 },
    ];
    const coversFace = (ask: AskAnchor) =>
      Boolean(ownFace && overlaps(ask.x, ask.y, size.w, size.h, ownFace.x, ownFace.y, ownFace.w, ownFace.h)) ||
      otherFaces.some((face) => overlaps(ask.x, ask.y, size.w, size.h, face.x, face.y, face.w, face.h));
    let chosen = clampAsk({ ...source, x: headX - size.w / 2, y: headY - size.h - 8 }, width, height, size);
    let found = false;
    for (const candidate of candidates) {
      const next = clampAsk({ ...source, ...candidate }, width, height, size);
      if (!nearOwnBot(next, size, body)) continue;
      if (coversFace(next)) continue;
      if (desks.some((desk) => overlaps(next.x, next.y, size.w, size.h, desk.x, desk.y, desk.w, desk.h))) continue;
      if (bodies.some((body) => overlaps(next.x, next.y, size.w, size.h, body.x, body.y, body.w, body.h))) continue;
      if (!hitsAny(next, placed, otherFaces, size)) {
        chosen = next;
        found = true;
        break;
      }
    }
    if (!found) {
      // Stay beside this bot. Prefer a free face, even if the prompt sits close to a neighbor.
      let bestScore = Infinity;
      for (const candidate of candidates) {
        const next = clampAsk({ ...source, ...candidate }, width, height, size);
        if (!nearOwnBot(next, size, body)) continue;
        const overlapPrompt = placed.some((other) => overlaps(next.x, next.y, size.w, size.h, other.x, other.y, size.w, size.h));
        const overlapFace = coversFace(next);
        const overlapDesk = desks.some((desk) => overlaps(next.x, next.y, size.w, size.h, desk.x, desk.y, desk.w, desk.h));
        const overlapBody = bodies.some((body) => overlaps(next.x, next.y, size.w, size.h, body.x, body.y, body.w, body.h));
        const dist = (next.x + size.w / 2 - headX) ** 2 + (next.y + size.h / 2 - headY) ** 2;
        const score = dist + (overlapPrompt ? 8000 : 0) + (overlapFace ? 40000 : 0) + (overlapDesk ? 30000 : 0) + (overlapBody ? 20000 : 0);
        if (score < bestScore) {
          bestScore = score;
          chosen = next;
        }
      }
    }
    placed.push(chosen);
  }
  return placed;
}

export function RoomCanvas({
  bots,
  paused,
  onAsks,
  cover = false,
}: {
  bots: BotSnapshot[];
  paused: boolean;
  onAsks?: (asks: AskAnchor[]) => void;
  cover?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const botsRef = useRef(bots);
  const pausedRef = useRef(paused);
  const asksRef = useRef(onAsks);
  const coverRef = useRef(cover);
  const kickRef = useRef<(() => void) | null>(null);
  botsRef.current = bots;
  pausedRef.current = paused;
  asksRef.current = onAsks;
  coverRef.current = cover;
  const simRef = useRef<RoomSim | null>(null);
  const tierRef = useRef<RoomTier>("small");
  const fpsRef = useRef({ last: 0, frames: 0, samples: [] as number[] });
  const blendRef = useRef(0);
  const [tier, setTier] = useState<RoomTier>(() => tierForCount(Math.max(1, bots.length)));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const host = canvas.parentElement ?? canvas;
    let raf = 0;
    let last = performance.now();
    let running = true;
    let assets: Awaited<ReturnType<typeof loadStudioScene>> | null = null;
    const ctx = canvas.getContext("2d", { alpha: false, desynchronized: true });
    void loadStudioScene().then((loaded) => {
      if (!running) return;
      assets = loaded;
      cancelAnimationFrame(raf);
      last = performance.now();
      loop(performance.now());
    });

    const publishAsks = (asks: AskAnchor[]) => {
      const stamp = asks.map((item) => `${item.botId}:${Math.round(item.x / 4)}:${Math.round(item.y / 4)}:${item.question}`).join("|");
      if (stamp !== canvas.dataset.asks) {
        canvas.dataset.asks = stamp;
        asksRef.current?.(asks);
      }
    };

    const loop = (now: number) => {
      if (!running) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const liveBots = botsRef.current;
      const livePaused = pausedRef.current;
      if (!simRef.current) simRef.current = createSim(liveBots);
      const sim = simRef.current;
      stepSim(sim, liveBots, dt, livePaused);
      const nextTier = tierForCount(Math.max(1, liveBots.length || 1));
      if (nextTier !== tierRef.current) {
        tierRef.current = nextTier;
        setTier(nextTier);
      }
      const width = host.clientWidth;
      const height = host.clientHeight;
      const size = backingSize(width, height, window.devicePixelRatio || 1);
      if (canvas.width !== size.w || canvas.height !== size.h) {
        canvas.width = size.w;
        canvas.height = size.h;
      }
      if (canvas.style.width !== `${width}px`) canvas.style.width = `${width}px`;
      if (canvas.style.height !== `${height}px`) canvas.style.height = `${height}px`;
      if (canvas.dataset.dpr !== size.dpr.toFixed(3)) canvas.dataset.dpr = size.dpr.toFixed(3);
      if (canvas.dataset.renderer !== "canvas2d") canvas.dataset.renderer = "canvas2d";
      if (ctx && width > 1 && height > 1) {
        ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
        ctx.fillStyle = "#f3ead9";
        ctx.fillRect(0, 0, width, height);
        const want = sim.layout.tier === "large" ? 1 : 0;
        blendRef.current += (want - blendRef.current) * (livePaused ? 1 : Math.min(1, dt * 4));
        const paintStart = performance.now();
        const fit = fitStudio(width, height, coverRef.current);
        if (assets) paintStudio(ctx, assets, sim, fit, sim.time, livePaused, blendRef.current, width, height, size.dpr);
        if (fpsRef.current.frames % 30 === 0) canvas.dataset.paintMs = (performance.now() - paintStart).toFixed(2);
        const asks: AskAnchor[] = [];
        const bodies: Array<{ id: string; x: number; y: number; w: number; h: number }> = [];
        for (const actor of sim.bots) {
          const scale = scaleForBot(sim.layout, actor);
          const tall = actor.pose === "sit" || actor.seated ? 298 : 312;
          const feet = studioToScreen(fit, actor.x, actor.y);
          const bw = 168 * scale * fit.scale;
          const bh = tall * scale * fit.scale;
          bodies.push({ id: actor.id, x: feet.x - bw / 2, y: feet.y - bh, w: bw, h: bh });
        }
        const prompt = askSize(width, height);
        const waiting = liveBots
          .filter((bot) => (bot.ask?.choices?.length ?? 0) > 0)
          .sort((a, b) => (a.ask?.askedAt ?? "").localeCompare(b.ask?.askedAt ?? ""));
        const oldest = waiting[0];
        for (const bot of oldest ? [oldest] : []) {
          if (!bot.ask?.choices?.length) continue;
          const actor = sim.bots.find((item) => item.id === bot.id);
          if (!actor) continue;
          const scale = scaleForBot(sim.layout, actor);
          const tall = actor.pose === "sit" || actor.seated ? 292 : 306;
          const head = studioToScreen(fit, actor.x, actor.y - tall * scale);
          asks.push({
            botId: bot.id,
            name: bot.name || bot.id,
            question: bot.ask.question,
            choices: bot.ask.choices,
            x: head.x - prompt.w / 2,
            y: head.y - prompt.h - 6,
            headX: head.x,
            headY: head.y,
          });
        }
        const desks = sim.layout.stations
          .filter((station) => station.kind === "desk")
          .map((station) => {
            const corner = studioToScreen(fit, station.x - 90, station.y - 70);
            const far = studioToScreen(fit, station.x + 110, station.y + 36);
            return { x: corner.x, y: corner.y, w: far.x - corner.x, h: far.y - corner.y };
          });
        publishAsks(separateAsks(asks, width, height, bodies, desks));
        if (fpsRef.current.frames % 15 === 0) {
          canvas.dataset.stations = sim.bots.map((bot) => bot.stationId ?? "").join(",");
          canvas.dataset.poses = sim.bots.map((bot) => `${bot.id}:${bot.x.toFixed(0)},${bot.y.toFixed(0)}`).join("|");
        }
      }

      const fps = fpsRef.current;
      if (fps.last) fps.samples.push(now - fps.last);
      fps.last = now;
      fps.frames += 1;
      if (fps.frames % 30 === 0) canvas.dataset.frames = String(fps.frames);
      if (fps.samples.length > 90) fps.samples.shift();
      if (fps.frames % 30 === 0 && fps.samples.length > 10) {
        const sorted = [...fps.samples].sort((a, b) => a - b);
        const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0;
        canvas.dataset.frameP95 = p95.toFixed(2);
        canvas.dataset.tier = sim.layout.tier;
        canvas.dataset.bots = String(liveBots.length);
      }

      if (livePaused || document.visibilityState === "hidden") return;
      raf = requestAnimationFrame(loop);
    };

    const onVis = () => {
      if (!running) return;
      cancelAnimationFrame(raf);
      if (document.visibilityState !== "visible" || pausedRef.current) {
        loop(performance.now());
        return;
      }
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };
    document.addEventListener("visibilitychange", onVis);
    kickRef.current = () => {
      if (!running) return;
      cancelAnimationFrame(raf);
      last = performance.now();
      if (pausedRef.current || document.visibilityState === "hidden") {
        loop(performance.now());
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    loop(performance.now());
    return () => {
      running = false;
      kickRef.current = null;
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  useEffect(() => {
    kickRef.current?.();
  }, [paused]);

  return (
    <canvas
      ref={canvasRef}
      className="paper-room"
      data-tier={tier}
      data-bots={bots.length}
      role="img"
      aria-label={`Papercraft studio, ${tier} room, ${bots.length} bots`}
    />
  );
}
