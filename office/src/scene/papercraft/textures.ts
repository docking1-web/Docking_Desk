import * as THREE from "three";
import { PAPER } from "./palette";

function canvasTexture(draw: (ctx: CanvasRenderingContext2D, size: number) => void, size = 256): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

export interface StudioTextures {
  paper: THREE.CanvasTexture;
  paperBump: THREE.CanvasTexture;
  wood: THREE.CanvasTexture;
  faceAwake: THREE.CanvasTexture;
  faceSleep: THREE.CanvasTexture;
}

let cached: StudioTextures | null = null;

export function studioTextures(): StudioTextures {
  if (cached) return cached;
  const paper = canvasTexture((ctx, size) => {
    ctx.fillStyle = "#f3ead9";
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 900; i++) {
      const x = (i * 47) % size;
      const y = (i * 91) % size;
      ctx.fillStyle = i % 2 === 0 ? "rgba(90,62,42,0.045)" : "rgba(255,250,240,0.08)";
      ctx.fillRect(x, y, 1.6, 1.6);
    }
  });
  const paperBump = canvasTexture((ctx, size) => {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = i % 2 === 0 ? "#6e6e6e" : "#949494";
      ctx.fillRect((i * 37) % size, (i * 73) % size, 2, 2);
    }
  });
  paperBump.colorSpace = THREE.NoColorSpace;
  const wood = canvasTexture((ctx, size) => {
    ctx.fillStyle = PAPER.floor;
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 28) {
      ctx.fillStyle = y % 56 === 0 ? "#dcb892" : "#e6cba8";
      ctx.fillRect(0, y, size, 26);
      ctx.fillStyle = PAPER.floorSeam;
      ctx.fillRect(0, y + 26, size, 2);
      for (let x = 0; x < size; x += 64) {
        ctx.fillStyle = "rgba(140,100,64,0.12)";
        ctx.fillRect(x + ((y / 28) % 2) * 18, y + 4, 22, 3);
      }
    }
  });
  wood.repeat.set(3, 3);
  const faceAwake = canvasTexture((ctx, size) => {
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = PAPER.eye;
    ctx.beginPath();
    ctx.arc(size * 0.36, size * 0.42, size * 0.07, 0, Math.PI * 2);
    ctx.arc(size * 0.64, size * 0.42, size * 0.07, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PAPER.eye;
    ctx.lineWidth = size * 0.045;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.58, size * 0.12, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }, 128);
  const faceSleep = canvasTexture((ctx, size) => {
    ctx.clearRect(0, 0, size, size);
    ctx.strokeStyle = PAPER.eye;
    ctx.lineWidth = size * 0.05;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(size * 0.36, size * 0.46, size * 0.09, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(size * 0.64, size * 0.46, size * 0.09, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }, 128);
  cached = { paper, paperBump, wood, faceAwake, faceSleep };
  return cached;
}

export function paperMaterial(color: string, textures = studioTextures()): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    map: textures.paper,
    bumpMap: textures.paperBump,
    bumpScale: 0.035,
    roughness: 0.88,
    metalness: 0,
  });
}

export function woodMaterial(color: string, textures = studioTextures()): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    map: textures.wood,
    roughness: 0.82,
    metalness: 0,
  });
}
