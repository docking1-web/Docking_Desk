import { useEffect, useState } from "react";
import manifest from "./papercraft.manifest.json";

export type BotName = "coral" | "blue" | "sage";
export type PartName = "head" | "body" | "armL" | "armR" | "legL" | "legR";

interface PartJson {
  file: string;
  outlineFile: string;
  width: number;
  height: number;
  pivot: [number, number];
  anchorFromBodyOrigin: [number, number];
  z: number;
  faceScreenRect?: { x: number; y: number; w: number; h: number };
}

interface BotJson {
  suggestedStageScale: number;
  feetBottomBelowOriginPx: number;
  suggestedPlacement: { centreX: number; feetY: number };
  orbCrop: { x: number; y: number; w: number; h: number };
  faceGuide: {
    eyesCentreY: number;
    eyesOffsetX: number;
    eyeRadiusH: number;
    mouthCentreY: number;
    mouthWidth: number;
  };
  parts: Record<PartName, PartJson>;
}

interface LayerJson {
  order: number;
  file: string;
  width: number;
  height: number;
  parallaxDepth: number;
  maxShiftStagePx: number;
}

interface Manifest {
  stage: { width: number; height: number };
  backgroundLayers: LayerJson[];
  bots: Record<BotName, BotJson>;
  props: { envelope: { file: string; width: number; height: number; pivot: [number, number]; suggestedStagePos: [number, number]; suggestedAngle: number } };
  files: { file: string }[];
}

const data = manifest as unknown as Manifest;

export const paintManifest = data;
export const STAGE_W = data.stage.width;
export const STAGE_H = data.stage.height;
/** Map the 1600×900 painted stage onto the office 1000×640 viewBox. */
export const STAGE_SX = 1000 / STAGE_W;
export const STAGE_SY = 640 / STAGE_H;

const BASE = `${import.meta.env.BASE_URL}papercraft/`;

export function paintUrl(file: string): string {
  return BASE + file;
}

export interface PaintPack {
  ok: ReadonlySet<string>;
}

let settled: PaintPack | null = null;
let started = false;
const listeners = new Set<(pack: PaintPack) => void>();

function notify(pack: PaintPack) {
  settled = pack;
  listeners.forEach((fn) => fn(pack));
}

/** Start image loads after the first paint. Missing files stay out of `ok`. */
export function usePaintedPack(): PaintPack | null {
  const [pack, setPack] = useState<PaintPack | null>(settled);
  useEffect(() => {
    listeners.add(setPack);
    if (!started) {
      started = true;
      const files = data.files.map((item) => item.file);
      void Promise.all(
        files.map(
          (file) =>
            new Promise<boolean>((resolve) => {
              const img = new Image();
              img.onload = () => resolve(true);
              img.onerror = () => resolve(false);
              img.src = paintUrl(file);
            }),
        ),
      ).then((results) => {
        const ok = new Set(files.filter((_, index) => results[index]));
        notify({ ok });
      });
    }
    return () => {
      listeners.delete(setPack);
    };
  }, []);
  return pack;
}

export function layerReady(pack: { ok: ReadonlySet<string> }, file: string): boolean {
  return pack.ok.has(file);
}

export function botReady(pack: { ok: ReadonlySet<string> }, name: BotName): boolean {
  const parts = data.bots[name].parts;
  return (Object.values(parts) as PartJson[]).every((part) => pack.ok.has(part.file) && pack.ok.has(part.outlineFile));
}
