export const TILE = 34;
export const WALL_H = 2.55;

export interface Camera {
  originX: number;
  originY: number;
  zoom: number;
}

export function isoProject(x: number, y: number, z: number, camera: Camera): { x: number; y: number } {
  const tile = TILE * camera.zoom;
  return {
    x: camera.originX + (x - y) * tile,
    y: camera.originY + (x + y) * tile * 0.5 - z * tile * 0.9,
  };
}

function projectBounds(cols: number, rows: number, camera: Camera) {
  const points = [
    isoProject(0, 0, 0, camera),
    isoProject(cols, 0, 0, camera),
    isoProject(cols, rows, 0, camera),
    isoProject(0, rows, 0, camera),
    isoProject(0, 0, WALL_H, camera),
    isoProject(cols, 0, WALL_H, camera),
    isoProject(0, rows, WALL_H, camera),
  ];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const point of points) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}

/** Fit the cutaway room (floor + back walls) into ~88% of the stage. */
export function fitCamera(cols: number, rows: number, viewW: number, viewH: number, pad: number): Camera {
  const unit: Camera = { originX: 0, originY: 0, zoom: 1 };
  const raw = projectBounds(cols, rows, unit);
  const fill = 0.93;
  const zoom = Math.max(0.55, Math.min(3.6, Math.min((viewW * fill) / (raw.w + pad * 4), (viewH * fill) / (raw.h + pad * 4))));
  const fitted = projectBounds(cols, rows, { originX: 0, originY: 0, zoom });
  const tall = viewH > viewW * 1.15;
  return {
    originX: (viewW - fitted.w) / 2 - fitted.minX,
    originY: (viewH - fitted.h) / 2 - fitted.minY - (tall ? viewH * 0.06 : 0),
    zoom,
  };
}

export function lerpCamera(a: Camera, b: Camera, t: number): Camera {
  return {
    originX: a.originX + (b.originX - a.originX) * t,
    originY: a.originY + (b.originY - a.originY) * t,
    zoom: a.zoom + (b.zoom - a.zoom) * t,
  };
}

export function depthKey(x: number, y: number, bias = 0): number {
  return x + y + bias;
}
