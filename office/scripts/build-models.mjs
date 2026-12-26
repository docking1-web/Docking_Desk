#!/usr/bin/env node
/**
 * Deterministic sculpted papercraft models. Original geometry only.
 * Writes compact GLBs into office/public/models/.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

if (typeof globalThis.FileReader === "undefined") {
  globalThis.FileReader = class {
    result = null;
    onloadend = null;
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((buffer) => {
        this.result = buffer;
        this.onloadend?.();
      });
    }
  };
}

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "public/models");
mkdirSync(outDir, { recursive: true });

function mat(color, extras = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.88, metalness: 0, ...extras });
}

function mesh(geometry, material, name, position = [0, 0, 0], rotation = [0, 0, 0]) {
  const item = new THREE.Mesh(geometry, material);
  item.name = name;
  item.position.set(...position);
  item.rotation.set(...rotation);
  item.castShadow = true;
  item.receiveShadow = true;
  return item;
}

function rounded(w, h, d, r = 0.08) {
  return new RoundedBoxGeometry(w, h, d, 3, r);
}

async function writeGlb(name, object) {
  const exporter = new GLTFExporter();
  const result = await exporter.parseAsync(object, { binary: true });
  const bytes = result instanceof ArrayBuffer ? Buffer.from(result) : Buffer.from(JSON.stringify(result));
  writeFileSync(join(outDir, name), bytes);
  console.log(`wrote ${name} (${bytes.length} bytes)`);
}

function botModel() {
  const root = new THREE.Group();
  root.name = "bot";
  const body = mat("#d88c72");
  body.name = "cardstock";
  root.add(mesh(rounded(0.56, 0.42, 0.36, 0.12), body, "torso", [0, 0.42, 0]));
  root.add(mesh(rounded(0.62, 0.52, 0.44, 0.16), body, "head", [0, 0.92, 0]));
  root.add(mesh(rounded(0.42, 0.26, 0.08, 0.06), mat("#2d3744"), "visor", [0, 0.92, 0.2]));
  root.add(mesh(new THREE.SphereGeometry(0.09, 12, 10), body, "earL", [-0.34, 0.92, 0]));
  root.add(mesh(new THREE.SphereGeometry(0.09, 12, 10), body, "earR", [0.34, 0.92, 0]));
  root.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 8), body, "antenna", [0, 1.24, 0]));
  root.add(mesh(new THREE.SphereGeometry(0.055, 12, 10), mat("#ffdf9e", { emissive: "#ffdf9e", emissiveIntensity: 0.6, roughness: 0.4 }), "antennaTip", [0, 1.36, 0]));
  root.add(mesh(new THREE.CapsuleGeometry(0.07, 0.24, 4, 10), body, "armL", [-0.36, 0.46, 0]));
  root.add(mesh(new THREE.CapsuleGeometry(0.07, 0.24, 4, 10), body, "armR", [0.36, 0.46, 0]));
  root.add(mesh(new THREE.CapsuleGeometry(0.075, 0.16, 4, 10), body, "legL", [-0.13, 0.16, 0]));
  root.add(mesh(new THREE.CapsuleGeometry(0.075, 0.16, 4, 10), body, "legR", [0.13, 0.16, 0]));
  return root;
}

function deskModel() {
  const root = new THREE.Group();
  root.name = "desk";
  const wood = mat("#c4a07a");
  root.add(mesh(rounded(1.9, 0.1, 1.0, 0.04), wood, "top", [0, 0.58, 0]));
  for (const [x, z] of [[-0.78, -0.36], [0.78, -0.36], [-0.78, 0.36], [0.78, 0.36]]) {
    root.add(mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.54, 8), mat("#a78460"), `leg${x}${z}`, [x, 0.27, z]));
  }
  root.add(mesh(rounded(0.62, 0.42, 0.06, 0.03), mat("#d9cbb8"), "monitor", [-0.12, 0.86, -0.28]));
  root.add(mesh(new THREE.PlaneGeometry(0.5, 0.3), mat("#9fd0c4", { emissive: "#7da69e", emissiveIntensity: 0.25 }), "screen", [-0.12, 0.86, -0.24]));
  root.add(mesh(rounded(0.5, 0.03, 0.18, 0.01), mat("#f3ead9"), "keyboard", [-0.1, 0.65, 0.12]));
  root.add(mesh(rounded(0.28, 0.03, 0.2, 0.01), mat("#f6edd4"), "notes", [0.52, 0.65, 0.16]));
  root.add(mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.14, 10), mat("#b78667"), "cup", [0.62, 0.68, -0.22]));
  root.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 6), mat("#cf9578"), "pencilA", [0.6, 0.8, -0.22]));
  root.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 6), mat("#7d9eb8"), "pencilB", [0.64, 0.8, -0.2]));
  const lamp = new THREE.Group();
  lamp.name = "deskLamp";
  lamp.add(mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.38, 8), mat("#a78460"), "stem", [0, 0.2, 0]));
  lamp.add(mesh(new THREE.SphereGeometry(0.12, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), mat("#e6cba8"), "shade", [0, 0.4, 0], [Math.PI, 0, 0]));
  lamp.position.set(0.7, 0.64, -0.22);
  root.add(lamp);
  return root;
}

function bookshelfModel() {
  const root = new THREE.Group();
  root.name = "bookshelf";
  const wood = mat("#c4a07a");
  root.add(mesh(new THREE.BoxGeometry(1.5, 1.9, 0.05), wood, "back", [0, 0.95, -0.24]));
  root.add(mesh(new THREE.BoxGeometry(0.06, 1.9, 0.5), wood, "sideL", [-0.74, 0.95, 0]));
  root.add(mesh(new THREE.BoxGeometry(0.06, 1.9, 0.5), wood, "sideR", [0.74, 0.95, 0]));
  root.add(mesh(new THREE.BoxGeometry(1.54, 0.06, 0.52), wood, "top", [0, 1.9, 0]));
  root.add(mesh(new THREE.BoxGeometry(1.54, 0.06, 0.52), wood, "base", [0, 0.03, 0]));
  const colors = ["#cf9578", "#9fa889", "#a8a2ac", "#7d9eb8", "#c9898d", "#d6a962", "#e7d9c4"];
  for (let shelf = 0; shelf < 4; shelf++) {
    const y = 0.16 + shelf * 0.42;
    root.add(mesh(new THREE.BoxGeometry(1.42, 0.045, 0.46), wood, `shelf${shelf}`, [0, y, 0.01]));
    for (let i = 0; i < 6; i++) {
      const h = 0.24 + ((i + shelf) % 3) * 0.05;
      const book = mesh(new THREE.BoxGeometry(0.09, h, 0.2), mat(colors[(i + shelf) % colors.length]), `book${shelf}-${i}`, [-0.5 + i * 0.18, y + 0.03 + h / 2, -0.04]);
      if (i === 4) book.rotation.z = 0.22;
      root.add(book);
    }
  }
  return root;
}

function pinboardModel() {
  const root = new THREE.Group();
  root.name = "pinboard";
  const wood = mat("#c4a07a");
  root.add(mesh(new THREE.BoxGeometry(0.07, 1.35, 0.07), wood, "legL", [-0.42, 0.68, 0.16], [0.18, 0, 0]));
  root.add(mesh(new THREE.BoxGeometry(0.07, 1.35, 0.07), wood, "legR", [0.42, 0.68, 0.16], [0.18, 0, 0]));
  root.add(mesh(new THREE.BoxGeometry(0.06, 1.28, 0.06), wood, "legBack", [0, 0.64, -0.28], [-0.28, 0, 0]));
  root.add(mesh(rounded(1.45, 1.15, 0.08, 0.03), mat("#efe5d5"), "frame", [0, 1.2, 0]));
  root.add(mesh(new THREE.BoxGeometry(1.28, 0.98, 0.04), mat("#e7d9c4"), "cork", [0, 1.2, 0.04]));
  const notes = [
    [-0.38, 1.42, "#e8c98a", 0.12],
    [0.28, 1.38, "#f6edd4", -0.1],
    [-0.22, 1.12, "#cf9578", 0.08],
    [0.34, 1.08, "#9fa889", -0.14],
    [-0.4, 0.9, "#a8a2ac", 0.06],
    [0.08, 0.92, "#e8c98a", -0.05],
    [0.36, 1.48, "#f3ead9", 0.1],
  ];
  notes.forEach(([x, y, color, tilt], i) => {
    const note = mesh(new THREE.BoxGeometry(0.26, 0.2, 0.015), mat(color), `note${i}`, [x, y, 0.07], [0, 0, tilt]);
    root.add(note);
    root.add(mesh(new THREE.SphereGeometry(0.025, 8, 6), mat("#b07875"), `pin${i}`, [x, y + 0.07, 0.09]));
  });
  return root;
}

function plantModel() {
  const root = new THREE.Group();
  root.name = "plant";
  const pot = new THREE.LatheGeometry(
    [new THREE.Vector2(0.08, 0), new THREE.Vector2(0.16, 0.02), new THREE.Vector2(0.18, 0.2), new THREE.Vector2(0.2, 0.24), new THREE.Vector2(0.17, 0.26)],
    16,
  );
  root.add(mesh(pot, mat("#b78667"), "pot"));
  root.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 12), mat("#6b4a33"), "soil", [0, 0.24, 0]));
  const leafMat = mat("#9fa889");
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2;
    const leaf = mesh(new THREE.SphereGeometry(0.16, 10, 8), leafMat, `leaf${i}`, [Math.cos(angle) * 0.12, 0.46, Math.sin(angle) * 0.12]);
    leaf.scale.set(0.45, 1.35, 0.18);
    leaf.rotation.set(0.35, angle, Math.cos(angle) * 0.4);
    root.add(leaf);
  }
  return root;
}

function lampModel() {
  const root = new THREE.Group();
  root.name = "lamp";
  root.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.7, 8), mat("#a78460"), "cord", [0, 0.55, 0]));
  const shade = new THREE.LatheGeometry(
    [new THREE.Vector2(0.04, 0.18), new THREE.Vector2(0.16, 0.12), new THREE.Vector2(0.28, 0.02), new THREE.Vector2(0.3, -0.04), new THREE.Vector2(0.26, -0.08)],
    20,
  );
  root.add(mesh(shade, mat("#e6cba8"), "shade", [0, 0.12, 0]));
  root.add(mesh(new THREE.SphereGeometry(0.06, 10, 8), mat("#ffdf9e", { emissive: "#ffdf9e", emissiveIntensity: 0.8, roughness: 0.35 }), "bulb", [0, 0.08, 0]));
  return root;
}

function cushionModel() {
  const root = new THREE.Group();
  root.name = "cushion";
  const pillow = mesh(new THREE.SphereGeometry(0.42, 18, 12), mat("#efe5d5"), "pillow", [0, 0.16, 0]);
  pillow.scale.set(1.2, 0.42, 1.05);
  root.add(pillow);
  const dimple = mesh(new THREE.SphereGeometry(0.08, 10, 8), mat("#e7d9c4"), "dimple", [0, 0.28, 0]);
  dimple.scale.set(1, 0.35, 1);
  root.add(dimple);
  root.add(mesh(new THREE.TorusGeometry(0.4, 0.015, 6, 24), mat("#e7d9c4"), "seam", [0, 0.16, 0], [Math.PI / 2, 0, 0]));
  return root;
}

function wallCloudsModel() {
  const root = new THREE.Group();
  root.name = "wall-clouds";
  const layers = [
    ["#e7d9c4", 0, 0, 1.85],
    ["#9fa889", 2.15, 0.18, 1.55],
    ["#7d9eb8", 4.2, -0.04, 1.7],
    ["#cf9578", 6.25, 0.12, 1.5],
  ];
  layers.forEach(([color, x, y, scale], index) => {
    const group = new THREE.Group();
    group.name = `cloud${index}`;
    const material = mat(color);
    for (const [px, py, r] of [[0, 0, 0.55], [0.5, 0.08, 0.42], [-0.48, 0.04, 0.4], [0.18, 0.28, 0.36]]) {
      const puff = mesh(new THREE.SphereGeometry(r * scale, 14, 10), material, `puff${index}`, [px * scale, py * scale, 0]);
      puff.scale.set(1.35, 0.7, 0.22);
      group.add(puff);
    }
    group.position.set(x, y, 0);
    root.add(group);
  });
  return root;
}

function envelopeModel() {
  const root = new THREE.Group();
  root.name = "envelope";
  root.add(mesh(rounded(0.32, 0.22, 0.03, 0.02), mat("#f6edd4"), "body"));
  root.add(mesh(new THREE.BoxGeometry(0.3, 0.02, 0.02), mat("#e7d9c4"), "flap", [0, 0.04, 0.02], [0.5, 0, 0]));
  return root;
}

function scrollModel() {
  const root = new THREE.Group();
  root.name = "scroll";
  root.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.34, 12), mat("#f3ead9"), "roll", [0, 0, 0], [0, 0, Math.PI / 2]));
  return root;
}

const models = {
  "bot.glb": botModel(),
  "desk.glb": deskModel(),
  "bookshelf.glb": bookshelfModel(),
  "pinboard.glb": pinboardModel(),
  "plant.glb": plantModel(),
  "lamp.glb": lampModel(),
  "cushion.glb": cushionModel(),
  "wall-clouds.glb": wallCloudsModel(),
  "envelope.glb": envelopeModel(),
  "scroll.glb": scrollModel(),
};

for (const [name, object] of Object.entries(models)) {
  await writeGlb(name, object);
}
