import { createPortal } from "react-dom";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type Ref } from "react";
import type { SceneProps } from "../present";
import type { Activity } from "../../feed/types";
import { chooseDpr } from "../../view/backing";
import {
  STAGE_H,
  STAGE_W,
  botReady,
  layerReady,
  paintManifest,
  paintUrl,
  type BotName,
  type PartName,
} from "./paintedPack";

type Pose = "idle" | "work" | "wave" | "done";

const GAIN = 1.5;
const SINK = 36;

function metrics(bot: BotName, place?: { centreX: number; feetY: number }) {
  const spec = paintManifest.bots[bot];
  const scale = spec.suggestedStageScale * GAIN;
  const spot = place ?? spec.suggestedPlacement;
  const originX = spot.centreX;
  const originY = spot.feetY + SINK - spec.feetBottomBelowOriginPx * scale;
  return { spec, scale, originX, originY, feetY: spot.feetY + SINK };
}

function poseFor(activity: Activity, needsYou: boolean): Pose {
  if (needsYou) return "wave";
  if (activity === "sleeping" || activity === "idle") return "idle";
  if (activity === "grading") return "done";
  return "work";
}

function FaceMark({
  bot,
  pose,
  place,
}: {
  bot: BotName;
  pose: Pose;
  place?: { centreX: number; feetY: number };
}) {
  const { spec, scale, originX, originY } = metrics(bot, place);
  const head = spec.parts.head;
  const screen = head.faceScreenRect;
  if (!screen) return null;
  const anchorX = originX + head.anchorFromBodyOrigin[0] * scale;
  const anchorY = originY + head.anchorFromBodyOrigin[1] * scale;
  const x = anchorX + (screen.x - head.pivot[0]) * scale;
  const y = anchorY + (screen.y - head.pivot[1]) * scale;
  const w = screen.w * scale;
  const h = screen.h * scale;
  const guide = spec.faceGuide;
  const eyeY = y + h * guide.eyesCentreY;
  const eyeDx = w * guide.eyesOffsetX;
  const eyeR = h * guide.eyeRadiusH;
  const mouthY = y + h * guide.mouthCentreY;
  const mouthW = w * guide.mouthWidth;
  const cx = x + w / 2;
  const ink = "#F4E2C6";
  if (pose === "idle") {
    return (
      <g fill="none" stroke={ink} strokeWidth={Math.max(2, eyeR)} strokeLinecap="round">
        <path d={`M${cx - eyeDx - eyeR} ${eyeY} q${eyeR} ${eyeR} ${eyeR * 2} 0`} />
        <path d={`M${cx + eyeDx - eyeR} ${eyeY} q${eyeR} ${eyeR} ${eyeR * 2} 0`} />
        <path d={`M${cx - mouthW / 2} ${mouthY} q${mouthW / 2} ${eyeR} ${mouthW} 0`} />
      </g>
    );
  }
  if (pose === "done") {
    return (
      <g fill="none" stroke={ink} strokeWidth={Math.max(2, eyeR)} strokeLinecap="round">
        <path d={`M${cx - eyeDx - eyeR} ${eyeY + eyeR * 0.4} q${eyeR} ${-eyeR} ${eyeR * 2} 0`} />
        <path d={`M${cx + eyeDx - eyeR} ${eyeY + eyeR * 0.4} q${eyeR} ${-eyeR} ${eyeR * 2} 0`} />
        <path d={`M${cx - mouthW / 2} ${mouthY} q${mouthW / 2} ${eyeR * 1.4} ${mouthW} 0`} />
      </g>
    );
  }
  const ry = pose === "work" ? eyeR * 1.15 : eyeR;
  return (
    <g fill={ink}>
      <ellipse cx={cx - eyeDx} cy={eyeY} rx={eyeR * 0.85} ry={ry} />
      <ellipse cx={cx + eyeDx} cy={eyeY} rx={eyeR * 0.85} ry={ry} />
      <path d={`M${cx - mouthW / 2} ${mouthY} q${mouthW / 2} ${eyeR} ${mouthW} 0`} fill="none" stroke={ink} strokeWidth={Math.max(2, eyeR * 0.7)} strokeLinecap="round" />
    </g>
  );
}

function armAngles(bot: BotName, pose: Pose, view: SceneProps["view"]): Record<PartName, number> {
  const hang = { head: 0, body: 0, armL: 0, armR: 0, legL: 0, legR: 0 };
  if (pose === "idle") return hang;
  if (pose === "done") return { ...hang, armL: -58, armR: 58 };
  if (bot === "coral") return { ...hang, armL: 20, armR: 8 };
  if (bot === "blue") return { ...hang, armL: 26, armR: -26, legL: -18, legR: 16 };
  if (view === "pop") return { ...hang, armL: 8, armR: -78 };
  return { ...hang, armL: 58, armR: 8 };
}

function PartSprite({
  bot,
  part,
  outline,
  angle,
  place,
  motion,
  nudge,
}: {
  bot: BotName;
  part: PartName;
  outline: boolean;
  angle: number;
  place?: { centreX: number; feetY: number };
  motion?: string;
  nudge?: { x: number; y: number };
}) {
  const { spec, scale, originX, originY } = metrics(bot, place);
  const info = spec.parts[part];
  const ax = originX + info.anchorFromBodyOrigin[0] * scale + (nudge?.x ?? 0);
  const ay = originY + info.anchorFromBodyOrigin[1] * scale + (nudge?.y ?? 0);
  const file = outline ? info.outlineFile : info.file;
  return (
    <g transform={`translate(${ax} ${ay}) rotate(${angle})`}>
      <g className={motion}>
        <image href={paintUrl(file)} x={-info.pivot[0] * scale} y={-info.pivot[1] * scale} width={info.width * scale} height={info.height * scale} />
      </g>
    </g>
  );
}

function BentPoint({ bot, place, reduced }: { bot: BotName; place?: { centreX: number; feetY: number }; reduced: boolean }) {
  const { spec, scale, originX, originY } = metrics(bot, place);
  const info = spec.parts.armL;
  const ax = originX + info.anchorFromBodyOrigin[0] * scale;
  const ay = originY + info.anchorFromBodyOrigin[1] * scale;
  const shoulder = 105;
  const bend = 30;
  const split = info.height * 0.5;
  const along = (split - info.pivot[1]) * scale;
  const rad = (shoulder * Math.PI) / 180;
  const ex = ax - along * Math.sin(rad);
  const ey = ay + along * Math.cos(rad);
  const draw = (file: string, clip: "u" | "l", x: number, y: number, spin: number) => (
    <g transform={`translate(${x} ${y}) rotate(${spin})`}>
      <g className={reduced ? undefined : "paint-type"}>
        <image
          href={paintUrl(file)}
          x={-info.pivot[0] * scale}
          y={clip === "u" ? -info.pivot[1] * scale : -(split - 12) * scale}
          width={info.width * scale}
          height={info.height * scale}
          clipPath={`url(#sage-arm-${clip})`}
        />
      </g>
    </g>
  );
  return (
    <g>
      <clipPath id="sage-arm-u">
        <rect x={-info.pivot[0] * scale} y={-info.pivot[1] * scale} width={info.width * scale} height={split * scale} />
      </clipPath>
      <clipPath id="sage-arm-l">
        <rect x={-info.pivot[0] * scale} y={(split - info.pivot[1] - 16) * scale} width={info.width * scale} height={(info.height - split + 20) * scale} />
      </clipPath>
      {draw(info.outlineFile, "u", ax, ay, shoulder)}
      {draw(info.file, "u", ax, ay, shoulder)}
      {draw(info.outlineFile, "l", ex, ey, shoulder + bend)}
      {draw(info.file, "l", ex, ey, shoulder + bend)}
    </g>
  );
}

function SoftShadow({ cx, cy, rx, ry }: { cx: number; cy: number; rx: number; ry: number }) {
  return (
    <g pointerEvents="none">
      <ellipse cx={cx} cy={cy + 8} rx={rx * 1.45} ry={ry * 2.1} fill="url(#paint-ambient)" />
      <ellipse cx={cx + 1.5} cy={cy + 2} rx={rx * 0.7} ry={ry * 0.65} fill="url(#paint-contact)" />
    </g>
  );
}

function GroundShadow({ bot, place }: { bot: BotName; place?: { centreX: number; feetY: number } }) {
  const { scale, originX, feetY } = metrics(bot, place);
  return <SoftShadow cx={originX} cy={feetY - 4} rx={70 * scale} ry={14 * scale} />;
}

function Rim({ bot, place }: { bot: BotName; place?: { centreX: number; feetY: number } }) {
  const { scale, originX, originY } = metrics(bot, place);
  return <ellipse cx={originX + 34 * scale} cy={originY + 48 * scale} rx={16 * scale} ry={64 * scale} fill="#F6C08A" opacity={0.16} pointerEvents="none" />;
}

function SceneGrade() {
  return (
    <g pointerEvents="none">
      <rect x={-160} y={-90} width={1920} height={1080} fill="#C4895A" opacity={0.06} />
      <rect x={-160} y={-90} width={1920} height={1080} fill="url(#paint-vignette)" />
    </g>
  );
}

function PropShadows() {
  return (
    <g pointerEvents="none">
      <SoftShadow cx={400} cy={768} rx={200} ry={16} />
      <SoftShadow cx={1140} cy={800} rx={110} ry={16} />
      <SoftShadow cx={1480} cy={820} rx={80} ry={16} />
    </g>
  );
}

function PaintedBot({
  bot,
  parts,
  pose,
  view,
  reduced,
  withOutline,
  place,
  point,
  still,
}: {
  bot: BotName;
  parts: PartName[];
  pose: Pose;
  view: SceneProps["view"];
  reduced: boolean;
  withOutline: boolean;
  place?: { centreX: number; feetY: number };
  point?: boolean;
  still?: boolean;
}) {
  const angles = armAngles(bot, pose, view);
  const ordered = [...parts].sort((a, b) => paintManifest.bots[bot].parts[a].z - paintManifest.bots[bot].parts[b].z);
  if (bot === "sage") ordered.sort((a, b) => Number(a.startsWith("arm")) - Number(b.startsWith("arm")));
  const skipOutline = (part: PartName) => bot === "coral" && part.startsWith("arm");
  const bend = point && parts.includes("armL");
  const shown = bend ? ordered.filter((part) => part !== "armL") : ordered;
  const motionFor = (part: PartName) => {
    if (reduced) return undefined;
    if (bot === "coral" && part.startsWith("arm")) return "paint-type";
    if (bot === "blue" && part === "legL") return "paint-step";
    if (bot === "blue" && part === "legR") return "paint-step paint-step-back";
    return undefined;
  };
  const nudgeFor = (part: PartName) => {
    if (!part.startsWith("arm")) return undefined;
    if (bot === "coral") return part === "armL" ? { x: 16, y: 12 } : { x: -12, y: 4 };
    if (bot === "blue") return part === "armL" ? { x: -16, y: 12 } : { x: 16, y: 12 };
    return undefined;
  };
  const sprite = (part: PartName, outline: boolean) => (
    <PartSprite
      key={`${bot}-${part}-${outline ? "o" : "c"}`}
      bot={bot}
      part={part}
      outline={outline}
      angle={angles[part]}
      place={place}
      motion={outline ? undefined : motionFor(part)}
      nudge={nudgeFor(part)}
    />
  );
  return (
    <g className={!still && !reduced && bot === "blue" && pose !== "idle" && pose !== "done" ? "paint-bob" : undefined}>
      {withOutline && shown.filter((part) => !skipOutline(part)).map((part) => sprite(part, true))}
      {shown.map((part) => sprite(part, false))}
      {bend && <BentPoint bot={bot} place={place} reduced={reduced} />}
      {parts.includes("head") && <FaceMark bot={bot} pose={pose} place={place} />}
    </g>
  );
}

function Layer({ file, reduced, solid, driftRef }: { file: string; reduced: boolean; solid?: boolean; driftRef?: Ref<SVGGElement> }) {
  const layer = paintManifest.backgroundLayers.find((item) => item.file === file);
  if (!layer) return null;
  const x = (STAGE_W - layer.width) / 2;
  const y = (STAGE_H - layer.height) / 2;
  const cloud = file.includes("cloud");
  const image = <image href={paintUrl(file)} x={x} y={y} width={layer.width} height={layer.height} filter={solid ? "url(#paint-solid)" : undefined} />;
  if (cloud && driftRef) {
    return (
      <g ref={driftRef}>
        <g className={reduced ? undefined : "paint-drift"}>{image}</g>
      </g>
    );
  }
  return <g className={!reduced && cloud ? "paint-drift" : undefined}>{image}</g>;
}

function DeskPiece({ file, crop }: { file: string; crop?: { x: number; y: number; w: number; h: number } }) {
  const ox = (STAGE_W - 1920) / 2;
  const oy = (STAGE_H - 1080) / 2;
  if (!crop) return <image href={paintUrl(file)} x={ox} y={oy} width={1920} height={1080} />;
  return <image href={paintUrl(file)} x={ox + crop.x} y={oy + crop.y} width={crop.w} height={crop.h} />;
}

const ENVELOPE_HELD = 0.62 * 1.15;
const ENVELOPE_LIFT = 150;
const ENVELOPE_SHIFT = 18;
const ENVELOPE_TILT = -10;

function bakeEnvelope(img: HTMLImageElement, pxPerUnit: number): Promise<{ url: string; uw: number; uh: number } | null> {
  const envelope = paintManifest.props.envelope;
  const w = envelope.width * ENVELOPE_HELD * GAIN * pxPerUnit;
  const h = envelope.height * ENVELOPE_HELD * GAIN * pxPerUnit;
  if (w < 2 || h < 2) return Promise.resolve(null);
  const tilt = (ENVELOPE_TILT * Math.PI) / 180;
  const cos = Math.abs(Math.cos(tilt));
  const sin = Math.abs(Math.sin(tilt));
  const rw = Math.max(1, Math.ceil(w * cos + h * sin));
  const rh = Math.max(1, Math.ceil(w * sin + h * cos));
  const canvas = document.createElement("canvas");
  canvas.width = rw;
  canvas.height = rh;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.resolve(null);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.translate(rw / 2, rh / 2);
  ctx.rotate(tilt);
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        resolve(null);
        return;
      }
      resolve({ url: URL.createObjectURL(blob), uw: rw / pxPerUnit, uh: rh / pxPerUnit });
    }, "image/png");
  });
}

function EnvelopePiece({ file }: { file: string; reduced: boolean }) {
  const anchor = useRef<SVGGElement>(null);
  const [baked, setBaked] = useState<{ url: string; uw: number; uh: number } | null>(null);
  const [slot, setSlot] = useState<{ host: HTMLElement; par: string } | null>(null);
  const envelope = paintManifest.props.envelope;
  const { originX, originY } = metrics("blue");
  const cx = originX + ENVELOPE_SHIFT;
  const cy = originY + ENVELOPE_LIFT;
  useEffect(() => {
    const node = anchor.current;
    const view = node?.ownerDocument.defaultView ?? window;
    const svg = node?.ownerSVGElement;
    const stage = svg?.closest(".stage") as HTMLElement | null;
    const host = svg?.parentElement;
    if (!stage) return;
    if (svg && host && !svg.classList.contains("envelope-layer")) {
      setSlot({ host, par: svg.getAttribute("preserveAspectRatio") || "xMidYMid meet" });
    }
    let dead = false;
    let gen = 0;
    let px = 0;
    let current = "";
    const img = new Image();
    const rebuild = () => {
      if (!img.complete || img.naturalWidth < 1 || dead) return;
      const dpr = chooseDpr(stage.clientWidth, stage.clientHeight, view.devicePixelRatio || 1);
      const fit = Math.min(stage.clientWidth / 1920, stage.clientHeight / 1080);
      const next = fit * dpr;
      if (next < 0.05 || Math.abs(next - px) < 0.01) return;
      px = next;
      const token = ++gen;
      void bakeEnvelope(img, next).then((nextBake) => {
        if (dead || token !== gen) {
          if (nextBake) URL.revokeObjectURL(nextBake.url);
          return;
        }
        if (current) URL.revokeObjectURL(current);
        current = nextBake?.url ?? "";
        if (nextBake) setBaked(nextBake);
      });
    };
    img.onload = () => {
      px = 0;
      rebuild();
    };
    img.src = paintUrl(file);
    const observer = new view.ResizeObserver(rebuild);
    observer.observe(stage);
    return () => {
      dead = true;
      observer.disconnect();
      if (current) URL.revokeObjectURL(current);
    };
  }, [file]);
  if (!baked) {
    return (
      <g ref={anchor}>
        <image
          href={paintUrl(file)}
          x={cx - envelope.pivot[0] * ENVELOPE_HELD * GAIN}
          y={cy - envelope.pivot[1] * ENVELOPE_HELD * GAIN}
          width={envelope.width * ENVELOPE_HELD * GAIN}
          height={envelope.height * ENVELOPE_HELD * GAIN}
          transform={`rotate(${ENVELOPE_TILT} ${cx} ${cy})`}
        />
      </g>
    );
  }
  const still = <image href={baked.url} x={cx - baked.uw / 2} y={cy - baked.uh / 2} width={baked.uw} height={baked.uh} />;
  if (slot) {
    return createPortal(
      <svg className="envelope-layer" viewBox="-160 -90 1920 1080" preserveAspectRatio={slot.par} aria-hidden="true">
        <g ref={anchor}>{still}</g>
      </svg>,
      slot.host,
    );
  }
  return <g ref={anchor}>{still}</g>;
}

function QuestionBubble({ big }: { big?: boolean }) {
  const s = big ? 3 : 1;
  return (
    <g transform={`translate(430 250) scale(${s}) translate(-90 -150)`}>
      <path d="M0 36 h150 a18 18 0 0 1 18 18 v48 a18 18 0 0 1 -18 18 h-40 l-22 24 v-24 h-88 a18 18 0 0 1 -18 -18 v-48 a18 18 0 0 1 18 -18 z" fill="#EFE0CE" stroke="#EBD9C4" strokeWidth="2" />
      <rect x="16" y="50" width="62" height="36" rx="18" fill="#EEAF87" />
      <rect x="86" y="50" width="62" height="36" rx="18" fill="#D8CBD0" />
      <text x="47" y="74" textAnchor="middle" fill="#3A2A22" fontSize="20" fontFamily="Outfit, sans-serif">
        Yes
      </text>
      <text x="117" y="74" textAnchor="middle" fill="#3A2A22" fontSize="20" fontFamily="Outfit, sans-serif">
        No
      </text>
    </g>
  );
}

function SolidHills() {
  return (
    <g>
      <path d="M-160 688 C-30 705 80 750 160 820 C280 880 400 900 460 930 L460 990 L-160 990 Z" fill="#B3959E" />
      <path d="M1180 820 C1400 700 1620 740 1760 830 L1760 990 L1080 990 Z" fill="#A5A383" />
    </g>
  );
}

function PaperFrame() {
  const x = -160;
  const y = -90;
  const w = 1920;
  const h = 1080;
  const t = Math.round(w * 0.045);
  const ix = x + t;
  const iy = y + t;
  const iw = w - t * 2;
  const ih = h - t * 2;
  return (
    <g pointerEvents="none">
      <path fill="#F7E7D5" fillRule="evenodd" d={`M${x} ${y} h${w} v${h} h${-w} Z M${ix} ${iy} h${iw} v${ih} h${-iw} Z`} />
      <rect x={ix} y={iy} width={iw} height={14} fill="#FFF6EA" opacity="0.75" />
      <rect x={ix} y={iy} width={14} height={ih} fill="#FFF6EA" opacity="0.4" />
      <rect x={ix} y={iy + ih - 16} width={iw} height={16} fill="#C9B39A" opacity="0.55" />
      <rect x={ix + iw - 16} y={iy} width={16} height={ih} fill="#C9B39A" opacity="0.4" />
      <rect x={ix} y={iy} width={iw} height={22} fill="#6B4A33" opacity="0.14" />
      <rect x={ix} y={iy} width={18} height={ih} fill="#6B4A33" opacity="0.08" />
    </g>
  );
}

export function PaintedScene({ activity, needsYou, reduced, view, packOk }: SceneProps & { packOk: ReadonlySet<string> }) {
  const pose = poseFor(activity, needsYou);
  const pack = { ok: packOk };
  const layers = paintManifest.backgroundLayers;
  const show = (file: string) => layerReady(pack, file);
  const coral = botReady(pack, "coral");
  const blue = botReady(pack, "blue") && view !== "pop";
  const sage = botReady(pack, "sage");
  const envelope = paintManifest.props.envelope;
  const sagePlace = view === "pop" ? { centreX: 1120, feetY: 720 } : { centreX: 1160, feetY: 760 };
  const sagePose: Pose = view === "pop" ? "wave" : pose === "wave" ? "work" : pose;
  const cloudRef = useRef<SVGGElement>(null);
  const frameRef = useRef<SVGGElement>(null);
  const tilt = (event: ReactPointerEvent<SVGGElement>) => {
    const allow = !reduced && event.pointerType !== "touch" && view !== "pop";
    const rect = event.currentTarget.getBoundingClientRect();
    const nx = allow ? (event.clientX - rect.left) / rect.width - 0.5 : 0;
    const ny = allow ? (event.clientY - rect.top) / rect.height - 0.5 : 0;
    cloudRef.current?.setAttribute("transform", allow ? `translate(${(nx * 5).toFixed(2)} ${(ny * 2).toFixed(2)})` : "");
    frameRef.current?.setAttribute("transform", allow ? `translate(${(nx * 2).toFixed(2)} ${(ny * 1).toFixed(2)})` : "");
  };
  const untilt = () => {
    cloudRef.current?.removeAttribute("transform");
    frameRef.current?.removeAttribute("transform");
  };
  return (
    <g onPointerMove={tilt} onPointerLeave={untilt}>
      <rect x={-160} y={-90} width={1920} height={1080} fill="#E0CDB9" />
      <g transform={view === "pop" ? "translate(-280 -100) scale(1.38)" : undefined}>
        <defs>
          <pattern id="paint-fiber" width="28" height="28" patternUnits="userSpaceOnUse">
            <path d="M2 6 h8 M14 4 h6 M6 16 h9 M18 20 h5" stroke="#6B4A33" strokeWidth="1.1" />
          </pattern>
          <filter id="paint-solid" x="-5%" y="-5%" width="110%" height="110%">
            <feComponentTransfer>
              <feFuncA type="linear" slope="4" intercept="0" />
            </feComponentTransfer>
          </filter>
          <radialGradient id="paint-lamp" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#F6C08A" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#F6C08A" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="paint-contact" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#3A2A22" stopOpacity="0.12" />
            <stop offset="65%" stopColor="#3A2A22" stopOpacity="0.04" />
            <stop offset="100%" stopColor="#3A2A22" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="paint-ambient" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#3A2A22" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#3A2A22" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="paint-vignette" cx="50%" cy="45%" r="68%">
            <stop offset="58%" stopColor="#5A3A28" stopOpacity="0" />
            <stop offset="100%" stopColor="#5A3A28" stopOpacity="0.2" />
          </radialGradient>
        </defs>
        {layers.filter((layer) => layer.order < 4 && show(layer.file)).map((layer) => (
          <Layer key={layer.file} file={layer.file} reduced={reduced} driftRef={cloudRef} />
        ))}
        <PropShadows />
        {coral && <GroundShadow bot="coral" />}
        {coral && <PaintedBot bot="coral" parts={["legL", "legR", "body", "head"]} pose={pose} view={view} reduced={reduced} withOutline />}
        {coral && <Rim bot="coral" />}
        <DeskPiece file="bg-4-desk-back.webp" />
        {coral && <PaintedBot bot="coral" parts={["armL", "armR"]} pose={pose} view={view} reduced={reduced} withOutline={false} />}
        {blue && <GroundShadow bot="blue" />}
        {blue && <PaintedBot bot="blue" parts={["legL", "legR"]} pose={pose} view={view} reduced={reduced} withOutline />}
        <DeskPiece file="bg-4-desk-front.webp" crop={{ x: 0, y: 818, w: 1920, h: 48 }} />
        {blue && <PaintedBot bot="blue" parts={["body", "head"]} pose={pose} view={view} reduced={reduced} withOutline />}
        {blue && <PaintedBot bot="blue" parts={["armL", "armR"]} pose={pose} view={view} reduced={reduced} withOutline />}
        {blue && pack.ok.has(envelope.file) && pose !== "idle" && pose !== "done" && <EnvelopePiece file={envelope.file} reduced={reduced} />}
        {blue && <Rim bot="blue" />}
        {sage && <GroundShadow bot="sage" place={sagePlace} />}
        {sage && (
          <PaintedBot
            bot="sage"
            parts={["legL", "legR", "body", "armL", "armR", "head"]}
            pose={sagePose}
            view={view}
            reduced={reduced}
            withOutline
            place={sagePlace}
            point={view !== "pop" && sagePose !== "idle" && sagePose !== "done"}
          />
        )}
        {sage && <Rim bot="sage" place={sagePlace} />}
        <ellipse cx="1360" cy="210" rx="180" ry="80" fill="url(#paint-lamp)" />
        {layers.filter((layer) => layer.order === 5 && show(layer.file)).map((layer) => (
          <Layer key={layer.file} file={layer.file} reduced={reduced} />
        ))}
        <SolidHills />
        <rect x={-160} y={-90} width={1920} height={1080} fill="url(#paint-fiber)" opacity="0.06" pointerEvents="none" />
        <SceneGrade />
      </g>
      <g ref={frameRef}>
        <PaperFrame />
      </g>
      {/* Kept hidden. Deleting this group drops the animated plates to about 12fps. */}
      <g opacity="0" pointerEvents="none" aria-hidden="true">
        <QuestionBubble big />
      </g>
    </g>
  );
}

export function paintedOrbReady(ok: ReadonlySet<string>): boolean {
  return botReady({ ok }, "coral");
}

export function PaintedOrb({ needsYou }: { needsYou: boolean }) {
  const spec = paintManifest.bots.coral;
  const { scale, originX, originY } = metrics("coral");
  const head = spec.parts.head;
  const headTop = originY + (head.anchorFromBodyOrigin[1] - head.pivot[1]) * scale;
  const top = headTop - 96;
  const bottom = originY + spec.parts.body.height * 0.55 * scale + 70;
  const vh = bottom - top;
  const vw = vh;
  const vx = originX - vw / 2;
  return (
    <svg className="orb-face" viewBox="0 0 120 120" role="img" aria-label={needsYou ? "Needs you" : "Bot"}>
      <circle cx="60" cy="60" r="64" fill="#F7E7D5" />
      <clipPath id="paint-orb-clip">
        <circle cx="60" cy="60" r="52" />
      </clipPath>
      <g clipPath="url(#paint-orb-clip)">
        <svg x="6" y="6" width="108" height="108" viewBox={`${vx} ${top} ${vw} ${vh}`} preserveAspectRatio="xMidYMid meet">
          <PaintedBot bot="coral" parts={["body", "head"]} pose={needsYou ? "wave" : "work"} view="full" reduced withOutline />
        </svg>
      </g>
      <circle cx="60" cy="60" r="56" fill="none" stroke="#FFD48A" strokeWidth="7" opacity="0.45" />
      <circle className="orb-ring" cx="60" cy="60" r="52" fill="none" stroke="#FFC56A" strokeWidth="2.4" />
      <circle cx="60" cy="60" r="47" fill="none" stroke="#FFE3A8" strokeWidth="1.15" opacity="0.95" />
    </svg>
  );
}
