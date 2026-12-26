import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export interface StudioModels {
  bot: THREE.Group;
  desk: THREE.Group;
  bookshelf: THREE.Group;
  pinboard: THREE.Group;
  plant: THREE.Group;
  lamp: THREE.Group;
  cushion: THREE.Group;
  clouds: THREE.Group;
  envelope: THREE.Group;
  scroll: THREE.Group;
}

let pending: Promise<StudioModels> | null = null;

function loadOne(loader: GLTFLoader, url: string): Promise<THREE.Group> {
  return new Promise((resolve, reject) => {
    loader.load(
      url,
      (gltf) => resolve(gltf.scene),
      undefined,
      (error) => reject(error),
    );
  });
}

export function loadStudioModels(): Promise<StudioModels> {
  if (pending) return pending;
  const loader = new GLTFLoader();
  const base = `${import.meta.env.BASE_URL}models/`;
  pending = Promise.all([
    loadOne(loader, `${base}bot.glb`),
    loadOne(loader, `${base}desk.glb`),
    loadOne(loader, `${base}bookshelf.glb`),
    loadOne(loader, `${base}pinboard.glb`),
    loadOne(loader, `${base}plant.glb`),
    loadOne(loader, `${base}lamp.glb`),
    loadOne(loader, `${base}cushion.glb`),
    loadOne(loader, `${base}wall-clouds.glb`),
    loadOne(loader, `${base}envelope.glb`),
    loadOne(loader, `${base}scroll.glb`),
  ]).then(([bot, desk, bookshelf, pinboard, plant, lamp, cushion, clouds, envelope, scroll]) => ({
    bot,
    desk,
    bookshelf,
    pinboard,
    plant,
    lamp,
    cushion,
    clouds,
    envelope,
    scroll,
  }));
  return pending;
}

export function cloneModel(source: THREE.Group): THREE.Group {
  return source.clone(true);
}

export function releaseStudioModels() {
  pending = null;
}

export function tintCardstock(root: THREE.Object3D, color: string) {
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const material = child.material;
    if (Array.isArray(material)) return;
    const tintable = material.name === "cardstock" || /^(head|torso|ear|arm|leg|antenna)$/i.test(child.name);
    if (material instanceof THREE.MeshStandardMaterial && tintable && child.name !== "antennaTip") {
      child.material = material.clone();
      (child.material as THREE.MeshStandardMaterial).color.set(color);
    }
  });
}
