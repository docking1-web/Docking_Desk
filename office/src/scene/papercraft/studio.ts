import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { layoutForCount, type RoomLayout, type Station } from "./layout";
import { cloneModel, loadStudioModels, releaseStudioModels, tintCardstock, type StudioModels } from "./models";
import { botColor, PAPER } from "./palette";
import type { RoomSim, SimBot } from "./sim";
import { paperMaterial, studioTextures, woodMaterial } from "./textures";

export interface StudioAsk {
  botId: string;
  world: THREE.Vector3;
}

interface BotRig {
  root: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  antenna: THREE.Mesh;
  face: THREE.Mesh;
  carry: THREE.Group;
}

function pixelRatio(): number {
  return Math.max(1, Math.min(window.devicePixelRatio || 1, 1.5));
}

function shadowize(object: THREE.Object3D) {
  object.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

function box(w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function rounded(w: number, h: number, d: number, r: number, material: THREE.Material) {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function cloudMesh(color: string, scale: number) {
  const group = new THREE.Group();
  const mat = paperMaterial(color);
  const parts: Array<[number, number, number, number]> = [
    [0, 0, 0, 0.42],
    [0.38, 0.08, 0.02, 0.34],
    [-0.34, 0.04, 0.01, 0.3],
    [0.12, 0.18, -0.02, 0.28],
  ];
  for (const [x, y, z, r] of parts) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(r * scale, 14, 10), mat);
    puff.scale.set(1.25, 0.72, 0.28);
    puff.position.set(x * scale, y * scale, z);
    puff.castShadow = false;
    puff.receiveShadow = true;
    group.add(puff);
  }
  return group;
}

function plant(x: number, z: number) {
  const group = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.22, 12), paperMaterial(PAPER.pot));
  pot.position.y = 0.11;
  group.add(pot);
  const leafMat = paperMaterial(PAPER.hillSage);
  for (const [lx, ly, lz, rz] of [
    [-0.12, 0.38, 0, -0.5],
    [0.12, 0.4, 0.02, 0.5],
    [0, 0.5, 0, 0],
  ] as Array<[number, number, number, number]>) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), leafMat);
    leaf.scale.set(0.7, 1.3, 0.28);
    leaf.position.set(lx, ly, lz);
    leaf.rotation.z = rz;
    group.add(leaf);
  }
  group.position.set(x, 0, z);
  shadowize(group);
  return group;
}

function books(parent: THREE.Object3D, x: number, y: number, z: number, count: number) {
  const colors = [PAPER.hillClay, PAPER.hillSage, PAPER.hillLav, PAPER.wood, PAPER.hillCream, "#c9898d"];
  for (let i = 0; i < count; i++) {
    const book = box(0.08, 0.28 + (i % 3) * 0.04, 0.18, paperMaterial(colors[i % colors.length] ?? PAPER.wood), x + i * 0.1, y, z);
    parent.add(book);
  }
}

function makeLamp(kind: "pendant" | "desk" | "floor") {
  const group = new THREE.Group();
  const shade = new THREE.Mesh(new THREE.SphereGeometry(kind === "desk" ? 0.12 : 0.18, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), paperMaterial(PAPER.lamp));
  shade.rotation.x = Math.PI;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, kind === "pendant" ? 0.7 : 0.45, 8), woodMaterial(PAPER.woodDark));
  stem.position.y = kind === "pendant" ? 0.4 : -0.22;
  const light = new THREE.PointLight(PAPER.glow, 0.25, 4.2, 1.6);
  light.position.y = -0.05;
  group.add(shade, stem, light);
  group.userData.light = light;
  shadowize(group);
  return group;
}

function makeBot(bot: SimBot): BotRig {
  const color = botColor(bot.look, bot.index);
  const body = paperMaterial(color);
  const root = new THREE.Group();
  const torso = rounded(0.52, 0.4, 0.34, 0.1, body);
  torso.position.y = 0.42;
  const head = rounded(0.58, 0.5, 0.42, 0.14, body);
  head.position.y = 0.9;
  const visor = rounded(0.4, 0.26, 0.08, 0.06, paperMaterial(PAPER.visor));
  visor.position.set(0, 0.9, 0.2);
  const textures = studioTextures();
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(0.34, 0.2),
    new THREE.MeshBasicMaterial({ map: textures.faceAwake, transparent: true }),
  );
  face.position.set(0, 0.9, 0.25);
  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), body);
  const earR = earL.clone();
  earL.position.set(-0.32, 0.9, 0);
  earR.position.set(0.32, 0.9, 0);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 8), body);
  stem.position.y = 1.2;
  const antenna = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 10, 8),
    new THREE.MeshStandardMaterial({ color: PAPER.glow, emissive: PAPER.glow, emissiveIntensity: 0.7, roughness: 0.4, metalness: 0 }),
  );
  antenna.position.y = 1.32;
  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.22, 4, 8), body);
  const rightArm = leftArm.clone();
  leftArm.position.set(-0.34, 0.46, 0);
  rightArm.position.set(0.34, 0.46, 0);
  const leftLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.16, 4, 8), body);
  const rightLeg = leftLeg.clone();
  leftLeg.position.set(-0.12, 0.16, 0);
  rightLeg.position.set(0.12, 0.16, 0);
  const carry = new THREE.Group();
  const envelope = box(0.28, 0.18, 0.04, paperMaterial(PAPER.note), 0, 0.5, 0.22);
  const scroll = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 10), paperMaterial(PAPER.cream));
  scroll.rotation.z = Math.PI / 2;
  scroll.position.set(0, 0.5, 0.22);
  carry.add(envelope, scroll);
  carry.visible = false;
  root.add(torso, head, visor, face, earL, earR, stem, antenna, leftArm, rightArm, leftLeg, rightLeg, carry);
  root.scale.setScalar(1.85);
  shadowize(root);
  return { root, leftLeg, rightLeg, leftArm, rightArm, antenna, face, carry };
}

export class PaperStudio {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.OrthographicCamera;
  private room = new THREE.Group();
  private bots = new Map<string, BotRig>();
  private lamps = new Map<string, THREE.PointLight>();
  private layout: RoomLayout = layoutForCount(1);
  private targetZoom = 1;
  private zoom = 1;
  private look = new THREE.Vector3();
  private targetLook = new THREE.Vector3();
  private viewW = 0;
  private viewH = 0;
  private models: StudioModels | null = null;
  private envTarget: THREE.WebGLRenderTarget | null = null;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.setPixelRatio(pixelRatio());
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.camera = new THREE.OrthographicCamera(-4, 4, 4, -4, 0.1, 80);
    this.scene.background = new THREE.Color("#efe4d3");
    this.scene.add(this.room);
    this.addLights();
    this.addEnvironment();
    this.rebuild(this.layout);
  }

  async load() {
    const models = await loadStudioModels();
    if (this.disposed) {
      for (const model of Object.values(models) as THREE.Group[]) {
        model.traverse((child: THREE.Object3D) => {
          if (!(child instanceof THREE.Mesh)) return;
          child.geometry?.dispose();
          const material = child.material;
          if (Array.isArray(material)) material.forEach((item) => item.dispose());
          else material?.dispose();
        });
      }
      return;
    }
    this.models = models;
    this.rebuild(this.layout);
  }

  private addEnvironment() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const env = new RoomEnvironment();
    this.envTarget = pmrem.fromScene(env, 0.04);
    this.scene.environment = this.envTarget.texture;
    env.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        const material = child.material;
        if (Array.isArray(material)) material.forEach((item) => item.dispose());
        else material.dispose();
      }
    });
    pmrem.dispose();
  }

  private addLights() {
    const hemi = new THREE.HemisphereLight("#fff8ee", "#d8c3a5", 0.85);
    const key = new THREE.DirectionalLight("#fff1d6", 1.35);
    key.position.set(6, 10, 4);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.00025;
    key.shadow.normalBias = 0.03;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 30;
    key.shadow.camera.left = -12;
    key.shadow.camera.right = 12;
    key.shadow.camera.top = 12;
    key.shadow.camera.bottom = -12;
    const rim = new THREE.DirectionalLight("#d7e4f2", 0.28);
    rim.position.set(-5, 4, -6);
    this.scene.add(hemi, key, rim);
  }

  resize(width: number, height: number) {
    if (width === this.viewW && height === this.viewH) return;
    this.viewW = width;
    this.viewH = height;
    this.renderer.setPixelRatio(pixelRatio());
    this.renderer.setSize(width, height, false);
    this.fitCamera(width, height);
  }

  private fitCamera(width: number, height: number) {
    const span = Math.max(this.layout.cols, this.layout.rows) + 1.2;
    const aspect = width / Math.max(1, height);
    const fill = 0.84;
    const view = span / fill;
    this.camera.left = (-view * aspect) / 2;
    this.camera.right = (view * aspect) / 2;
    this.camera.top = view / 2;
    this.camera.bottom = -view / 2;
    this.camera.updateProjectionMatrix();
    this.targetLook.set(this.layout.cols * 0.5, 0.55, this.layout.rows * 0.48);
    this.camera.zoom = 1;
    this.camera.position.set(this.targetLook.x + 8.5, 8.2, this.targetLook.z + 8.5);
    this.camera.lookAt(this.targetLook);
    this.camera.updateMatrixWorld();
    const corners = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(this.layout.cols, 0, 0),
      new THREE.Vector3(this.layout.cols, 0, this.layout.rows),
      new THREE.Vector3(0, 0, this.layout.rows),
      new THREE.Vector3(0, 2.5, 0),
      new THREE.Vector3(this.layout.cols, 2.5, 0),
      new THREE.Vector3(0, 2.5, this.layout.rows),
    ];
    let minX = 1;
    let maxX = -1;
    let minY = 1;
    let maxY = -1;
    for (const corner of corners) {
      const p = corner.project(this.camera);
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    }
    const used = Math.max(maxX - minX, maxY - minY) / 2;
    this.targetZoom = Math.max(0.8, Math.min(2.15, fill / Math.max(0.2, used)));
    if (height < 280) this.targetZoom *= 1.72;
    this.zoom = this.targetZoom;
    this.camera.zoom = this.zoom;
    this.camera.updateProjectionMatrix();
  }

  rebuild(layout: RoomLayout) {
    this.layout = layout;
    this.scene.remove(this.room);
    this.disposeOwned(this.room);
    this.room = new THREE.Group();
    this.lamps.clear();
    this.scene.add(this.room);
    const wall = paperMaterial(PAPER.wallHi);
    const wallInner = paperMaterial(PAPER.wallInner);
    const floor = woodMaterial(PAPER.floor);
    const slab = box(layout.cols, 0.18, layout.rows, floor, layout.cols / 2, -0.09, layout.rows / 2);
    this.room.add(slab);
    const backLeft = box(0.22, 2.5, layout.rows, wallInner, 0.05, 1.25, layout.rows / 2);
    const backRight = box(layout.cols, 2.5, 0.22, wall, layout.cols / 2, 1.25, 0.05);
    this.room.add(backLeft, backRight);
    if (this.models) {
      const backClouds = cloneModel(this.models.clouds);
      backClouds.position.set(0.4, 1.62, 0.22);
      backClouds.scale.set(layout.cols / 8.6, 0.82, 1);
      this.room.add(backClouds);
      const sideClouds = cloneModel(this.models.clouds);
      sideClouds.position.set(0.22, 1.58, 0.45);
      sideClouds.rotation.y = -Math.PI / 2;
      sideClouds.scale.set(layout.rows / 8.8, 0.82, 1);
      this.room.add(sideClouds);
    } else {
      const clouds: Array<[number, number, number, string, number]> = [
        [0.2, 1.55, layout.rows * 0.38, PAPER.hillClay, 1],
        [0.22, 1.35, layout.rows * 0.62, PAPER.hillCream, 0.85],
        [layout.cols * 0.38, 1.6, 0.22, PAPER.hillLav, 1.05],
        [layout.cols * 0.68, 1.4, 0.22, PAPER.hillSage, 0.9],
      ];
      for (const [x, y, z, color, scale] of clouds) {
        const cloud = cloudMesh(color, scale);
        cloud.position.set(x, y, z);
        if (z < 0.4) cloud.rotation.y = Math.PI / 2;
        this.room.add(cloud);
      }
    }
    const rug = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.04, 28), paperMaterial(PAPER.rug));
    rug.position.set(layout.cols * 0.5, 0.02, layout.rows * 0.52);
    rug.receiveShadow = true;
    this.room.add(rug);
    this.room.add(this.placePlant(0.7, layout.rows - 0.7), this.placePlant(layout.cols - 0.7, 0.8));
    if (layout.tier !== "small") {
      const seam = box(0.04, 0.01, layout.rows - 0.3, paperMaterial(PAPER.seam), layout.cols * 0.5, 0.01, layout.rows / 2);
      this.room.add(seam);
    }
    if (layout.tier === "large") {
      this.room.add(box(3.2, 0.7, 0.16, wall, 1.8, 0.35, 7.35));
      this.room.add(box(3.2, 0.7, 0.16, wall, layout.cols - 1.8, 0.35, 7.35));
      this.room.add(this.placePlant(1.1, 8.7), this.placePlant(layout.cols - 1.1, layout.rows - 0.8));
      if (this.models) {
        const archiveA = cloneModel(this.models.bookshelf);
        archiveA.position.set(5.9, 0, 0.55);
        const archiveB = cloneModel(this.models.bookshelf);
        archiveB.position.set(8.4, 0, 0.55);
        shadowize(archiveA);
        shadowize(archiveB);
        this.room.add(archiveA, archiveB);
      } else {
        const archive = new THREE.Group();
        archive.add(box(2.4, 1.6, 0.42, woodMaterial(PAPER.wood), 5.9, 0.8, 0.45));
        books(archive, 4.9, 0.7, 0.45, 8);
        archive.add(box(0.42, 1.6, 2.1, woodMaterial(PAPER.wood), 7.2, 0.8, 1.3));
        books(archive, 7.2, 0.7, 0.7, 5);
        this.room.add(archive);
      }
    }
    for (const station of layout.stations) this.addStation(station);
    const pendantA = this.models ? cloneModel(this.models.lamp) : makeLamp("pendant");
    pendantA.position.set(layout.cols * 0.32, 1.55, 1.4);
    const pendantB = this.models ? cloneModel(this.models.lamp) : makeLamp("pendant");
    pendantB.position.set(layout.cols * 0.72, 1.55, 1.5);
    this.room.add(pendantA, pendantB);
    if (this.models) {
      const glowA = new THREE.PointLight(PAPER.glow, 0.35, 4.6, 1.6);
      glowA.position.set(layout.cols * 0.32, 1.55, 1.4);
      const glowB = new THREE.PointLight(PAPER.glow, 0.28, 4.6, 1.6);
      glowB.position.set(layout.cols * 0.72, 1.55, 1.5);
      this.room.add(glowA, glowB);
    }
    if (this.viewW > 1 && this.viewH > 1) this.fitCamera(this.viewW, this.viewH);
  }

  private placePlant(x: number, z: number) {
    if (this.models) {
      const item = cloneModel(this.models.plant);
      item.position.set(x, 0, z);
      shadowize(item);
      return item;
    }
    return plant(x, z);
  }

  private addStation(station: Station) {
    if (station.kind === "walk") return;
    if (this.models && (station.kind === "desk" || station.kind === "shelf" || station.kind === "pinboard" || station.kind === "rest")) {
      const source =
        station.kind === "desk" ? this.models.desk : station.kind === "shelf" ? this.models.bookshelf : station.kind === "pinboard" ? this.models.pinboard : this.models.cushion;
      const item = cloneModel(source);
      item.position.set(station.x, 0, station.y);
      shadowize(item);
      this.room.add(item);
      if (station.kind === "desk" || station.kind === "pinboard") {
        const light = new THREE.PointLight(PAPER.glow, 0.25, 4.2, 1.6);
        light.position.set(station.x + 0.55, station.kind === "desk" ? 0.85 : 1.9, station.y);
        this.room.add(light);
        if (station.lampId) this.lamps.set(station.lampId, light);
      }
      return;
    }
    const group = new THREE.Group();
    group.position.set(station.x, 0, station.y);
    if (station.kind === "desk") {
      group.add(box(2.05, 0.12, 1.1, woodMaterial(PAPER.woodLite), 0, 0.58, 0));
      group.add(box(0.1, 0.56, 0.1, woodMaterial(PAPER.woodDark), -0.85, 0.28, -0.4));
      group.add(box(0.1, 0.56, 0.1, woodMaterial(PAPER.woodDark), 0.85, 0.28, 0.4));
      group.add(box(0.62, 0.42, 0.07, paperMaterial("#d9cbb8"), -0.12, 0.86, -0.26));
      group.add(box(0.5, 0.04, 0.18, paperMaterial(PAPER.cream), -0.12, 0.66, 0.14));
      group.add(box(0.26, 0.03, 0.18, paperMaterial(PAPER.note), 0.48, 0.66, 0.12));
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.12, 10), paperMaterial(PAPER.hillClay));
      cup.position.set(0.55, 0.64, -0.18);
      group.add(cup);
      const lamp = makeLamp("desk");
      lamp.position.set(0.62, 0.7, -0.2);
      group.add(lamp);
      if (station.lampId) this.lamps.set(station.lampId, lamp.userData.light as THREE.PointLight);
    } else if (station.kind === "shelf") {
      group.add(box(1.55, 1.95, 0.48, woodMaterial(PAPER.wood), 0, 0.98, 0));
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 8, 16, Math.PI), woodMaterial(PAPER.woodDark));
      arch.position.set(0, 1.7, 0.05);
      group.add(arch);
      books(group, -0.45, 0.7, 0.05, 6);
      books(group, -0.45, 1.15, 0.05, 6);
    } else if (station.kind === "pinboard") {
      const board = box(1.55, 1.35, 0.08, paperMaterial(PAPER.cream), 0, 1.28, 0);
      group.add(board);
      group.add(box(0.08, 1.3, 0.08, woodMaterial(PAPER.wood), -0.45, 0.65, 0.18));
      group.add(box(0.08, 1.3, 0.08, woodMaterial(PAPER.wood), 0.45, 0.65, 0.18));
      group.add(box(0.22, 0.18, 0.02, paperMaterial(PAPER.sticky), -0.25, 1.25, 0.06));
      group.add(box(0.2, 0.16, 0.02, paperMaterial(PAPER.note), 0.22, 1.1, 0.06));
      const lamp = makeLamp("pendant");
      lamp.position.set(0.1, 2.2, 0.1);
      group.add(lamp);
      if (station.lampId) this.lamps.set(station.lampId, lamp.userData.light as THREE.PointLight);
    } else if (station.kind === "rest") {
      const cushion = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 12), paperMaterial(PAPER.cushion));
      cushion.scale.set(1.15, 0.42, 1);
      cushion.position.y = 0.16;
      group.add(cushion);
    } else if (station.kind === "wait") {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.03, 18), paperMaterial(PAPER.trim));
      pad.position.y = 0.02;
      group.add(pad);
    } else if (station.kind === "handoff") {
      group.add(box(0.8, 0.08, 0.8, woodMaterial(PAPER.woodLite), 0, 0.4, 0));
      group.add(box(0.08, 0.38, 0.08, woodMaterial(PAPER.woodDark), -0.28, 0.19, -0.28));
      group.add(box(0.08, 0.38, 0.08, woodMaterial(PAPER.woodDark), 0.28, 0.19, 0.28));
      group.add(box(0.22, 0.03, 0.16, paperMaterial(PAPER.note), 0, 0.46, 0));
    }
    shadowize(group);
    this.room.add(group);
    if (station.kind === "rest" && station.lampId === "lamp-rest" && this.layout.tier === "large" && station.id === "rest-a") {
      const floorLamp = makeLamp("floor");
      floorLamp.position.set(station.x + 0.7, 0.7, station.y);
      this.room.add(floorLamp);
      this.lamps.set("lamp-rest", floorLamp.userData.light as THREE.PointLight);
    }
  }

  sync(sim: RoomSim, paused: boolean, dt: number) {
    if (sim.layout.tier !== this.layout.tier || sim.layout.cols !== this.layout.cols) this.rebuild(sim.layout);
    const seen = new Set<string>();
    for (const bot of sim.bots) {
      seen.add(bot.id);
      let rig = this.bots.get(bot.id);
      if (!rig) {
        rig = this.models ? this.makeLoadedBot(bot) : makeBot(bot);
        this.bots.set(bot.id, rig);
        this.scene.add(rig.root);
      }
      this.poseBot(rig, bot, sim.time, paused);
    }
    for (const [id, rig] of this.bots) {
      if (seen.has(id)) continue;
      this.scene.remove(rig.root);
      this.disposeOwned(rig.root);
      this.bots.delete(id);
    }
    for (const [id, light] of this.lamps) {
      const want = (sim.lamps[id] ?? 0.18) * 1.6;
      light.intensity += (want - light.intensity) * Math.min(1, dt * 4);
    }
    this.look.lerp(this.targetLook, paused ? 1 : Math.min(1, dt * 3));
    this.zoom += (this.targetZoom - this.zoom) * (paused ? 1 : Math.min(1, dt * 3));
    this.camera.zoom = this.zoom;
    this.camera.position.set(this.look.x + 8.5, 8.2, this.look.z + 8.5);
    this.camera.lookAt(this.look);
    this.camera.updateProjectionMatrix();
  }

  private makeLoadedBot(bot: SimBot): BotRig {
    const root = cloneModel(this.models!.bot);
    tintCardstock(root, botColor(bot.look, bot.index));
    root.scale.setScalar(1.85);
    shadowize(root);
    const carry = new THREE.Group();
    const envelope = cloneModel(this.models!.envelope);
    const scroll = cloneModel(this.models!.scroll);
    envelope.position.set(0, 0.5, 0.22);
    scroll.position.set(0, 0.5, 0.22);
    carry.add(envelope, scroll);
    carry.visible = false;
    root.add(carry);
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(0.34, 0.2),
      new THREE.MeshBasicMaterial({ map: studioTextures().faceAwake, transparent: true }),
    );
    face.position.set(0, 0.92, 0.25);
    root.add(face);
    return {
      root,
      leftLeg: root.getObjectByName("legL") ?? root,
      rightLeg: root.getObjectByName("legR") ?? root,
      leftArm: root.getObjectByName("armL") ?? root,
      rightArm: root.getObjectByName("armR") ?? root,
      antenna: (root.getObjectByName("antennaTip") as THREE.Mesh) ?? face,
      face,
      carry,
    };
  }

  private poseBot(rig: BotRig, bot: SimBot, time: number, paused: boolean) {
    const sit = bot.pose === "sit" ? 0.18 : 0;
    const bounce = paused ? 0 : bot.bounce;
    rig.root.position.set(bot.x, sit + bounce, bot.y);
    const targetYaw = bot.yaw;
    let delta = targetYaw - rig.root.rotation.y;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    rig.root.rotation.y += paused ? delta : delta * 0.18;
    const swing = !paused && (bot.pose === "walk" || bot.pose === "carry") ? Math.sin(time * 10 + bot.index) * 0.45 : 0;
    rig.leftLeg.rotation.x = swing;
    rig.rightLeg.rotation.x = -swing;
    rig.leftArm.rotation.x = bot.pose === "work" && !paused ? Math.sin(time * 8 + bot.index) * 0.35 : 0.1;
    rig.rightArm.rotation.x = bot.pose === "wait" ? -2.2 : bot.pose === "work" && !paused ? -Math.sin(time * 8 + bot.index) * 0.35 : 0.1;
    const sleeping = bot.pose === "sit";
    const textures = studioTextures();
    const faceMat = rig.face.material as THREE.MeshBasicMaterial;
    faceMat.map = sleeping ? textures.faceSleep : textures.faceAwake;
    const antennaMat = rig.antenna.material as THREE.MeshStandardMaterial;
    antennaMat.emissiveIntensity = sleeping ? 0.12 : 0.85;
    rig.carry.visible = Boolean(bot.carry);
    const envelope = rig.carry.children[0];
    const scroll = rig.carry.children[1];
    if (envelope) envelope.visible = bot.carry === "envelope";
    if (scroll) scroll.visible = bot.carry === "scroll";
    if (bot.seated) {
      rig.leftLeg.rotation.x = -1.1;
      rig.rightLeg.rotation.x = -1.1;
    }
  }

  asks(sim: RoomSim, waiting: Array<{ id: string }>): StudioAsk[] {
    return waiting
      .map((bot) => {
        const actor = sim.bots.find((item) => item.id === bot.id);
        if (!actor) return null;
        return { botId: bot.id, world: new THREE.Vector3(actor.x, 2.55, actor.y) };
      })
      .filter((item): item is StudioAsk => Boolean(item));
  }

  project(world: THREE.Vector3, width: number, height: number) {
    const projected = world.clone().project(this.camera);
    return {
      x: (projected.x * 0.5 + 0.5) * width,
      y: (-projected.y * 0.5 + 0.5) * height,
    };
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  stats() {
    return {
      calls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
    };
  }

  private disposeOwned(object: THREE.Object3D) {
    const sharedGeo = new Set<THREE.BufferGeometry>();
    const sharedMat = new Set<THREE.Material>();
    if (this.models) {
      for (const model of Object.values(this.models) as THREE.Group[]) {
        model.traverse((child: THREE.Object3D) => {
          if (!(child instanceof THREE.Mesh)) return;
          sharedGeo.add(child.geometry);
          const material = child.material;
          if (Array.isArray(material)) material.forEach((item: THREE.Material) => sharedMat.add(item));
          else if (material) sharedMat.add(material);
        });
      }
    }
    object.traverse((child: THREE.Object3D) => {
      if (!(child instanceof THREE.Mesh)) return;
      if (child.geometry && !sharedGeo.has(child.geometry)) child.geometry.dispose();
      const material = child.material;
      const list = Array.isArray(material) ? material : material ? [material] : [];
      for (const item of list) {
        if (!sharedMat.has(item)) item.dispose();
      }
    });
  }

  dispose() {
    this.disposed = true;
    this.disposeOwned(this.scene);
    if (this.models) {
      for (const model of Object.values(this.models) as THREE.Group[]) {
        model.traverse((child: THREE.Object3D) => {
          if (!(child instanceof THREE.Mesh)) return;
          child.geometry?.dispose();
          const material = child.material;
          if (Array.isArray(material)) material.forEach((item) => item.dispose());
          else material?.dispose();
        });
      }
    }
    this.models = null;
    releaseStudioModels();
    this.envTarget?.dispose();
    this.scene.environment = null;
    this.renderer.dispose();
  }
}

