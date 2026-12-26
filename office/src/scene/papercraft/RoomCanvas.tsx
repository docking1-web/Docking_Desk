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
}

const ASK_W = 196;
const ASK_H = 96;
const ASK_W_NARROW = 280;
const ASK_H_NARROW = 148;

function overlaps(ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number): boolean {
  return ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah;
}

function askSize(width: number): { w: number; h: number } {
  if (width <= 520) return { w: Math.min(ASK_W_NARROW, width - 16), h: ASK_H_NARROW };
  return { w: ASK_W, h: ASK_H };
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

function separateAsks(
  asks: AskAnchor[],
  width: number,
  height: number,
  faces: Array<{ x: number; y: number; w: number; h: number }>,
): AskAnchor[] {
  const size = askSize(width);
  const placed: AskAnchor[] = [];
  const ordered = [...asks].sort((a, b) => a.x - b.x || a.y - b.y);
  for (const source of ordered) {
    const candidates = [
      { x: source.x, y: source.y },
      { x: source.x, y: source.y - size.h - 12 },
      { x: source.x - size.w - 16, y: source.y },
      { x: source.x + size.w + 16, y: source.y },
      { x: source.x - size.w / 2, y: source.y - size.h - 18 },
      { x: source.x + 18, y: source.y - size.h - 12 },
      { x: source.x - size.w - 18, y: source.y - size.h - 12 },
      { x: source.x, y: source.y - size.h * 2 - 16 },
      { x: 8, y: 8 },
      { x: width - size.w - 8, y: 8 },
      { x: 8, y: Math.max(8, height * 0.42) },
      { x: width - size.w - 8, y: Math.max(8, height * 0.42) },
    ];
    let chosen = clampAsk({ ...source }, width, height, size);
    let found = false;
    for (const candidate of candidates) {
      const next = clampAsk({ ...source, ...candidate }, width, height, size);
      if (!hitsAny(next, placed, faces, size)) {
        chosen = next;
        found = true;
        break;
      }
    }
    if (!found) {
      for (let y = 8; y <= height - size.h - 8 && !found; y += 18) {
        for (let x = 8; x <= width - size.w - 8; x += 18) {
          const next = clampAsk({ ...source, x, y }, width, height, size);
          if (!hitsAny(next, placed, faces, size)) {
            chosen = next;
            found = true;
            break;
          }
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
}: {
  bots: BotSnapshot[];
  paused: boolean;
  onAsks?: (asks: AskAnchor[]) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const botsRef = useRef(bots);
  const pausedRef = useRef(paused);
  const asksRef = useRef(onAsks);
  const kickRef = useRef<(() => void) | null>(null);
  botsRef.current = bots;
  pausedRef.current = paused;
  asksRef.current = onAsks;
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
        if (assets) paintStudio(ctx, assets, sim, fitStudio(width, height), sim.time, livePaused, blendRef.current, width, height, size.dpr);
        if (fpsRef.current.frames % 30 === 0) canvas.dataset.paintMs = (performance.now() - paintStart).toFixed(2);
        const fit = fitStudio(width, height);
        const asks: AskAnchor[] = [];
        const faces: Array<{ x: number; y: number; w: number; h: number }> = [];
        for (const actor of sim.bots) {
          const scale = scaleForBot(sim.layout, actor);
          const face = studioToScreen(fit, actor.x, actor.y - 214 * scale);
          const fw = 108 * scale * fit.scale;
          const fh = 92 * scale * fit.scale;
          faces.push({ x: face.x - fw / 2, y: face.y - fh / 2, w: fw, h: fh });
        }
        const prompt = askSize(width);
        for (const bot of liveBots) {
          if (!bot.ask?.choices?.length) continue;
          const actor = sim.bots.find((item) => item.id === bot.id);
          if (!actor) continue;
          const scale = scaleForBot(sim.layout, actor);
          const head = studioToScreen(fit, actor.x, actor.y - 268 * scale);
          const side = 78 * scale * fit.scale;
          const preferRight = actor.x < sim.layout.cols * 0.55;
          asks.push({
            botId: bot.id,
            name: bot.name || bot.id,
            question: bot.ask.question,
            choices: bot.ask.choices,
            x: preferRight ? head.x + side : head.x - side - prompt.w,
            y: head.y - prompt.h - 10,
          });
        }
        publishAsks(separateAsks(asks, width, height, faces));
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
