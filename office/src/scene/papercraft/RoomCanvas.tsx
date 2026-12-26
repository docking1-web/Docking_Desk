import { useEffect, useRef, useState } from "react";
import type { BotSnapshot } from "../../engine/types";
import { backingSize } from "../../view/backing";
import { makeLayer, paintFrame, paintStaticRoom } from "./draw";
import { fitCamera, isoProject, lerpCamera, type Camera } from "./iso";
import { easeOut, layoutForCount, tierForCount, type RoomTier } from "./layout";
import { createSim, stepSim, type RoomSim } from "./sim";
import { PaperStudio } from "./studio";

export interface AskAnchor {
  botId: string;
  name: string;
  question: string;
  choices: Array<{ id: string; label: string }>;
  x: number;
  y: number;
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
  const simRef = useRef<RoomSim | null>(null);
  const cameraRef = useRef<Camera | null>(null);
  const cacheRef = useRef<{ key: string; canvas: HTMLCanvasElement } | null>(null);
  const studioRef = useRef<PaperStudio | null>(null);
  const tierRef = useRef<RoomTier>("small");
  const fpsRef = useRef({ last: 0, frames: 0, samples: [] as number[] });
  const [tier, setTier] = useState<RoomTier>(() => tierForCount(Math.max(1, bots.length)));
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const host = canvas.parentElement ?? canvas;
    let raf = 0;
    let last = performance.now();
    let running = true;
    let studio: PaperStudio | null = null;
    try {
      studio = new PaperStudio(canvas);
      studioRef.current = studio;
      setFallback(false);
    } catch {
      studio = null;
      setFallback(true);
    }

    const resize2d = () => {
      const width = host.clientWidth;
      const height = host.clientHeight;
      if (width < 2 || height < 2) return null;
      const size = backingSize(width, height, window.devicePixelRatio || 1);
      if (canvas.width !== size.w || canvas.height !== size.h) {
        canvas.width = size.w;
        canvas.height = size.h;
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        cacheRef.current = null;
      }
      canvas.dataset.dpr = size.dpr.toFixed(3);
      return size;
    };

    const publishAsks = (asks: AskAnchor[]) => {
      const stamp = asks.map((item) => `${item.botId}:${Math.round(item.x)}:${Math.round(item.y)}:${item.question}`).join("|");
      if (stamp !== canvas.dataset.asks) {
        canvas.dataset.asks = stamp;
        onAsks?.(asks);
      }
    };

    const loop = (now: number) => {
      if (!running) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!simRef.current) simRef.current = createSim(bots);
      const sim = simRef.current;
      stepSim(sim, bots, dt, paused);
      const nextTier = tierForCount(Math.max(1, bots.length || 1));
      if (nextTier !== tierRef.current) {
        tierRef.current = nextTier;
        cacheRef.current = null;
        setTier(nextTier);
      }
      const layout = layoutForCount(Math.max(1, bots.length || 1));
      const width = host.clientWidth;
      const height = host.clientHeight;

      if (studio) {
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        if (width > 1 && height > 1) studio.resize(width, height);
        studio.sync(sim, paused, dt);
        studio.render();
        canvas.dataset.dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 1.5)).toFixed(3);
        canvas.dataset.renderer = "webgl";
        const asks: AskAnchor[] = [];
        for (const bot of bots) {
          if (!bot.ask?.choices?.length) continue;
          const projected = studio.asks(sim, [{ id: bot.id }])[0];
          if (!projected) continue;
          const screen = studio.project(projected.world, width, height);
          asks.push({
            botId: bot.id,
            name: bot.name || bot.id,
            question: bot.ask.question,
            choices: bot.ask.choices,
            x: screen.x,
            y: screen.y,
          });
        }
        publishAsks(asks);
      } else {
        const size = resize2d();
        const ctx = canvas.getContext("2d");
        if (!size || !ctx) {
          raf = requestAnimationFrame(loop);
          return;
        }
        const target = fitCamera(layout.cols, layout.rows, size.w, size.h, layout.cameraPad);
        if (!cameraRef.current) cameraRef.current = target;
        cameraRef.current = paused ? target : lerpCamera(cameraRef.current, target, easeOut(Math.min(1, dt * 4)));
        const camera = cameraRef.current;
        const cacheKey = `${layout.tier}:${size.w}x${size.h}:${target.zoom.toFixed(3)}`;
        if (!cacheRef.current || cacheRef.current.key !== cacheKey) {
          const layer = makeLayer(size.w, size.h);
          const layerCtx = layer.getContext("2d");
          if (layerCtx) paintStaticRoom(layerCtx, size.w, size.h, layout, target);
          cacheRef.current = { key: cacheKey, canvas: layer };
        }
        paintFrame(ctx, cacheRef.current.canvas, camera, sim, paused, size.w, size.h);
        canvas.dataset.renderer = "canvas2d";
        const asks: AskAnchor[] = [];
        for (const bot of bots) {
          if (!bot.ask?.choices?.length) continue;
          const actor = sim.bots.find((item) => item.id === bot.id);
          if (!actor) continue;
          const screen = isoProject(actor.x, actor.y, 1.8, camera);
          asks.push({
            botId: bot.id,
            name: bot.name || bot.id,
            question: bot.ask.question,
            choices: bot.ask.choices,
            x: (screen.x / size.w) * width,
            y: (screen.y / size.h) * height,
          });
        }
        publishAsks(asks);
      }

      const fps = fpsRef.current;
      if (fps.last) fps.samples.push(now - fps.last);
      fps.last = now;
      fps.frames += 1;
      if (fps.samples.length > 90) fps.samples.shift();
      if (fps.frames % 30 === 0 && fps.samples.length > 10) {
        const sorted = [...fps.samples].sort((a, b) => a - b);
        const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0;
        canvas.dataset.frameP95 = p95.toFixed(2);
        canvas.dataset.tier = layout.tier;
        canvas.dataset.bots = String(bots.length);
        canvas.dataset.stations = sim.bots.map((bot) => bot.stationId ?? "").join(",");
      }

      if (document.hidden) return;
      raf = requestAnimationFrame(loop);
    };

    const onVis = () => {
      if (document.visibilityState === "visible" && running) {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    raf = requestAnimationFrame(loop);
    return () => {
      running = false;
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVis);
      studio?.dispose();
      studioRef.current = null;
    };
  }, [bots, onAsks, paused]);

  return (
    <>
      <canvas
        ref={canvasRef}
        className="paper-room"
        data-tier={tier}
        data-bots={bots.length}
        role="img"
        aria-label={`Papercraft studio, ${tier} room, ${bots.length} bots`}
      />
      {fallback && <p className="paper-fallback">3D studio unavailable. Showing the 2D papercraft room.</p>}
    </>
  );
}
