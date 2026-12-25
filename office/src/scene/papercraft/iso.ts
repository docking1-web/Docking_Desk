export const TILE = 34;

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

export function fitCamera(
  cols: number,
  rows: number,
  viewW: number,
  viewH: number,
  pad: number,
): Camera {
  const spanX = (cols + rows) * TILE;
  const spanY = (cols + rows) * TILE * 0.5 + 110;
  const zoom = Math.max(0.7, Math.min(2.8, Math.min((viewW * 0.9) / (spanX + pad * 18), (viewH * 0.82) / (spanY + pad * 16))));
  const originX = viewW * 0.5 + (rows - cols) * TILE * zoom * 0.12;
  const originY = viewH * 0.2;
  return { originX, originY, zoom };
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
