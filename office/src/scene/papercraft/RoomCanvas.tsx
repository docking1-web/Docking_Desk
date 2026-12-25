import { useEffect, useRef, useState } from "react";
import type { BotSnapshot } from "../../engine/types";
import { backingSize } from "../../view/backing";
import { makeLayer, paintFrame, paintStaticRoom } from "./draw";
import { fitCamera, isoProject, lerpCamera, type Camera } from "./iso";
import { easeOut, layoutForCount, tierForCount, type RoomTier } from "./layout";
import { createSim, stepSim, type RoomSim } from "./sim";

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
  const tierRef = useRef<RoomTier>("small");
  const blendRef = useRef(1);
  const fpsRef = useRef({ last: 0, frames: 0, samples: [] as number[] });
  const [tier, setTier] = useState<RoomTier>(() => tierForCount(Math.max(1, bots.length)));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const host = canvas.parentElement ?? canvas;
    let raf = 0;
    let last = performance.now();
    let running = true;

    const resize = () => {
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

    const loop = (now: number) => {
      if (!running) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const size = resize();
      const ctx = canvas.getContext("2d");
      if (!size || !ctx) {
        raf = requestAnimationFrame(loop);
        return;
      }
      if (!simRef.current) simRef.current = createSim(bots);
      const sim = simRef.current;
      stepSim(sim, bots, dt, paused);
      const nextTier = tierForCount(Math.max(1, bots.length || 1));
      if (nextTier !== tierRef.current) {
        tierRef.current = nextTier;
        blendRef.current = paused ? 1 : 0;
        cacheRef.current = null;
        setTier(nextTier);
      }
      if (blendRef.current < 1) blendRef.current = Math.min(1, blendRef.current + dt / 0.45);
      const layout = layoutForCount(Math.max(1, bots.length || 1));
      const target = fitCamera(layout.cols, layout.rows, size.w, size.h, layout.cameraPad);
      if (!cameraRef.current) cameraRef.current = target;
      cameraRef.current = paused ? target : lerpCamera(cameraRef.current, target, easeOut(Math.min(1, dt * 4)));
      const camera = cameraRef.current;
      const settled =
        Math.abs(camera.zoom - target.zoom) < 0.012 &&
        Math.abs(camera.originX - target.originX) < 1.2 &&
        Math.abs(camera.originY - target.originY) < 1.2;
      const cacheKey = `${layout.tier}:${size.w}x${size.h}:${target.zoom.toFixed(3)}:${target.originX.toFixed(1)}`;
      if (settled && (!cacheRef.current || cacheRef.current.key !== cacheKey)) {
        const layer = makeLayer(size.w, size.h);
        const layerCtx = layer.getContext("2d");
        if (layerCtx) paintStaticRoom(layerCtx, size.w, size.h, layout, target);
        cacheRef.current = { key: cacheKey, canvas: layer };
      }
      if (settled && cacheRef.current) {
        paintFrame(ctx, cacheRef.current.canvas, camera, sim, paused, size.w, size.h);
      } else {
        paintStaticRoom(ctx, size.w, size.h, layout, camera);
        paintFrame(ctx, ctx.canvas, camera, sim, paused, size.w, size.h, false);
      }

      const asks: AskAnchor[] = [];
      for (const bot of bots) {
        if (!bot.ask?.choices?.length) continue;
        const actor = sim.bots.find((item) => item.id === bot.id);
        if (!actor) continue;
        const screen = isoProject(actor.x, actor.y, 1.4, camera);
        asks.push({
          botId: bot.id,
          name: bot.name || bot.id,
          question: bot.ask.question,
          choices: bot.ask.choices,
          x: (screen.x / size.w) * host.clientWidth,
          y: (screen.y / size.h) * host.clientHeight,
        });
      }
      const stamp = asks.map((item) => `${item.botId}:${Math.round(item.x)}:${Math.round(item.y)}:${item.question}`).join("|");
      if (stamp !== canvas.dataset.asks) {
        canvas.dataset.asks = stamp;
        onAsks?.(asks);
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
    };
  }, [bots, onAsks, paused]);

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
