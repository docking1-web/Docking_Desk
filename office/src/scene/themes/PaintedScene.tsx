import type { SceneProps } from "../present";
import type { Activity } from "../../feed/types";
import {
  STAGE_H,
  STAGE_SX,
  STAGE_SY,
  STAGE_W,
  botReady,
  layerReady,
  paintManifest,
  paintUrl,
  type BotName,
  type PartName,
} from "./paintedPack";

type Pose = "idle" | "work" | "wave" | "done";

function poseFor(activity: Activity, needsYou: boolean): Pose {
  if (needsYou) return "wave";
  if (activity === "sleeping" || activity === "idle") return "idle";
  if (activity === "grading") return "done";
  return "work";
}

function FaceMark({
  bot,
  pose,
}: {
  bot: BotName;
  pose: Pose;
}) {
  const spec = paintManifest.bots[bot];
  const head = spec.parts.head;
  const screen = head.faceScreenRect;
  if (!screen) return null;
  const scale = spec.suggestedStageScale;
  const originY = spec.suggestedPlacement.feetY - spec.feetBottomBelowOriginPx * scale;
  const anchorX = spec.suggestedPlacement.centreX + head.anchorFromBodyOrigin[0] * scale;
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
  if (bot === "coral") return { ...hang, armL: 52, armR: -52 };
  if (bot === "blue") return { ...hang, armL: -22, armR: 22, legL: -18, legR: 16 };
  if (view === "pop") return { ...hang, armL: 8, armR: 66 };
  return { ...hang, armL: -108, armR: 10 };
}

function PartSprite({
  bot,
  part,
  outline,
  angle,
  reduced,
  wobble,
}: {
  bot: BotName;
  part: PartName;
  outline: boolean;
  angle: number;
  reduced: boolean;
  wobble: "type" | "step" | "none";
}) {
  const spec = paintManifest.bots[bot];
  const info = spec.parts[part];
  const scale = spec.suggestedStageScale;
  const originY = spec.suggestedPlacement.feetY - spec.feetBottomBelowOriginPx * scale;
  const ax = spec.suggestedPlacement.centreX + info.anchorFromBodyOrigin[0] * scale;
  const ay = originY + info.anchorFromBodyOrigin[1] * scale;
  const file = outline ? info.outlineFile : info.file;
  const spin = wobble === "type" ? `${angle};${angle + 6};${angle}` : wobble === "step" ? `${angle - 8};${angle + 8};${angle - 8}` : "";
  return (
    <g transform={`translate(${ax} ${ay})`}>
      <g transform={`rotate(${angle})`}>
        {!reduced && spin && (
          <animateTransform attributeName="transform" type="rotate" values={spin} dur={wobble === "type" ? "0.7s" : "1.2s"} repeatCount="indefinite" />
        )}
        <image href={paintUrl(file)} x={-info.pivot[0] * scale} y={-info.pivot[1] * scale} width={info.width * scale} height={info.height * scale} />
      </g>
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
}: {
  bot: BotName;
  parts: PartName[];
  pose: Pose;
  view: SceneProps["view"];
  reduced: boolean;
  withOutline: boolean;
}) {
  const angles = armAngles(bot, pose, view);
  const walking = bot === "blue" && pose !== "idle" && pose !== "done";
  const ordered = [...parts].sort((a, b) => paintManifest.bots[bot].parts[a].z - paintManifest.bots[bot].parts[b].z);
  if (bot === "sage") {
    ordered.sort((a, b) => Number(a.startsWith("arm")) - Number(b.startsWith("arm")));
  }
  const skipOutline = (part: PartName) => bot === "coral" && part.startsWith("arm");
  const sprite = (part: PartName, outline: boolean) => {
    const wobble = outline
      ? "none"
      : part.startsWith("arm") && bot === "coral" && pose !== "idle" && pose !== "done"
        ? "type"
        : part.startsWith("leg") && walking
          ? "step"
          : "none";
    return <PartSprite key={`${bot}-${part}-${outline ? "o" : "c"}`} bot={bot} part={part} outline={outline} angle={angles[part]} reduced={reduced} wobble={wobble} />;
  };
  return (
    <g>
      {!reduced && walking && (
        <animateTransform attributeName="transform" type="translate" values="-14 0;14 0;-14 0" dur="2.6s" repeatCount="indefinite" />
      )}
      {withOutline && ordered.filter((part) => !skipOutline(part)).map((part) => sprite(part, true))}
      {ordered.map((part) => sprite(part, false))}
      {parts.includes("head") && <FaceMark bot={bot} pose={pose} />}
    </g>
  );
}

function Layer({ file, depth, shift, reduced }: { file: string; depth: number; shift: number; reduced: boolean }) {
  const layer = paintManifest.backgroundLayers.find((item) => item.file === file);
  if (!layer) return null;
  const x = (STAGE_W - layer.width) / 2;
  const y = (STAGE_H - layer.height) / 2;
  const drift = depth < 0.2 ? shift * 0.35 : shift;
  const cloud = file.includes("cloud");
  return (
    <g>
      {layer.order > 1 && (
        <image href={paintUrl(file)} x={x + 8} y={y + 12} width={layer.width} height={layer.height} opacity={0.18} />
      )}
      <g>
        {!reduced && (
          <animateTransform
            attributeName="transform"
            type="translate"
            values={`0 0; ${cloud ? drift * 1.4 : drift * 0.35} ${-drift * 0.25}; 0 0`}
            dur={`${16 + depth * 10}s`}
            repeatCount="indefinite"
          />
        )}
        <image href={paintUrl(file)} x={x} y={y} width={layer.width} height={layer.height} />
      </g>
    </g>
  );
}

function QuestionBubble() {
  return (
    <g>
      <path d="M210 150 h168 a14 14 0 0 1 14 14 v32 a14 14 0 0 1 -14 14 h-78 l-16 16 v-16 h-74 a14 14 0 0 1 -14 -14 v-32 a14 14 0 0 1 14 -14 z" fill="#EFE0CE" stroke="#EBD9C4" />
      <rect x="228" y="162" width="56" height="26" rx="13" fill="#EEAF87" />
      <rect x="292" y="162" width="56" height="26" rx="13" fill="#D8CBD0" />
      <text x="256" y="180" textAnchor="middle" fill="#3A2A22" fontSize="15" fontFamily="Outfit, sans-serif">
        Yes
      </text>
      <text x="320" y="180" textAnchor="middle" fill="#3A2A22" fontSize="15" fontFamily="Outfit, sans-serif">
        No
      </text>
    </g>
  );
}

export function PaintedScene({ activity, needsYou, reduced, view, packOk }: SceneProps & { packOk: ReadonlySet<string> }) {
  const pose = poseFor(activity, needsYou);
  const pack = { ok: packOk };
  const layers = paintManifest.backgroundLayers;
  const show = (file: string) => layerReady(pack, file);
  const coral = botReady(pack, "coral");
  const blue = botReady(pack, "blue");
  const sage = botReady(pack, "sage");
  const envelope = paintManifest.props.envelope;
  return (
    <g>
      <rect width="1000" height="640" fill="#E0CDB9" />
      <g transform={`scale(${STAGE_SX} ${STAGE_SY})`}>
        <defs>
          <pattern id="paint-fiber" width="28" height="28" patternUnits="userSpaceOnUse">
            <path d="M2 6 h8 M14 4 h6 M6 16 h9 M18 20 h5" stroke="#6B4A33" strokeWidth="1.1" />
          </pattern>
          <radialGradient id="paint-lamp" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#F6C08A" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#F6C08A" stopOpacity="0" />
          </radialGradient>
        </defs>
        {layers.filter((layer) => layer.order < 4 && show(layer.file)).map((layer) => (
          <Layer key={layer.file} file={layer.file} depth={layer.parallaxDepth} shift={layer.maxShiftStagePx} reduced={reduced} />
        ))}
        {coral && <PaintedBot bot="coral" parts={["legL", "legR", "body", "head"]} pose={pose} view={view} reduced={reduced} withOutline />}
        {layers.filter((layer) => layer.order === 4 && show(layer.file)).map((layer) => (
          <Layer key={layer.file} file={layer.file} depth={layer.parallaxDepth} shift={layer.maxShiftStagePx} reduced={reduced} />
        ))}
        {coral && <PaintedBot bot="coral" parts={["armL", "armR"]} pose={pose} view={view} reduced={reduced} withOutline={false} />}
        {blue && <PaintedBot bot="blue" parts={["legL", "legR", "body", "armL", "armR", "head"]} pose={pose} view={view} reduced={reduced} withOutline />}
        {blue && pack.ok.has(envelope.file) && pose !== "idle" && pose !== "done" && (
          <image
            href={paintUrl(envelope.file)}
            x={envelope.suggestedStagePos[0] - envelope.pivot[0] * 0.62}
            y={envelope.suggestedStagePos[1] - envelope.pivot[1] * 0.62}
            width={envelope.width * 0.62}
            height={envelope.height * 0.62}
            transform={`rotate(${envelope.suggestedAngle} ${envelope.suggestedStagePos[0]} ${envelope.suggestedStagePos[1]})`}
          />
        )}
        {sage && (
          <PaintedBot
            bot="sage"
            parts={["legL", "legR", "body", "armL", "armR", "head"]}
            pose={pose === "wave" && view !== "pop" ? "work" : pose}
            view={view}
            reduced={reduced}
            withOutline
          />
        )}
        <ellipse cx="1360" cy="210" rx="180" ry="80" fill="url(#paint-lamp)" />
        {layers.filter((layer) => layer.order === 5 && show(layer.file)).map((layer) => (
          <Layer key={layer.file} file={layer.file} depth={layer.parallaxDepth} shift={layer.maxShiftStagePx} reduced={reduced} />
        ))}
        <rect width={STAGE_W} height={STAGE_H} fill="url(#paint-fiber)" opacity="0.06" pointerEvents="none" />
      </g>
      {needsYou && <QuestionBubble />}
    </g>
  );
}

export function paintedOrbReady(ok: ReadonlySet<string>): boolean {
  return botReady({ ok }, "coral");
}

export function PaintedOrb({ needsYou }: { needsYou: boolean }) {
  const spec = paintManifest.bots.coral;
  const scale = spec.suggestedStageScale;
  const originX = spec.suggestedPlacement.centreX;
  const originY = spec.suggestedPlacement.feetY - spec.feetBottomBelowOriginPx * scale;
  const crop = spec.orbCrop;
  const vx = originX + crop.x * scale;
  const vy = originY + crop.y * scale;
  const vw = crop.w * scale;
  const vh = crop.h * scale;
  return (
    <svg className="orb-face" viewBox="0 0 120 120" role="img" aria-label={needsYou ? "Needs you" : "Bot"}>
      <circle cx="60" cy="60" r="64" fill="#F7E7D5" />
      <clipPath id="paint-orb-clip">
        <circle cx="60" cy="60" r="52" />
      </clipPath>
      <g clipPath="url(#paint-orb-clip)">
        <svg x="6" y="6" width="108" height="108" viewBox={`${vx} ${vy} ${vw} ${vh}`} preserveAspectRatio="xMidYMid slice">
          <PaintedBot bot="coral" parts={["body", "head"]} pose={needsYou ? "wave" : "work"} view="full" reduced withOutline />
        </svg>
      </g>
      {needsYou && <circle className="orb-ring" cx="60" cy="60" r="55" fill="none" stroke="#FFC56A" strokeWidth="2.6" />}
    </svg>
  );
}
