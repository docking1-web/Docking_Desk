/** Never rasterize sharper than this, even on a DPR 2 or 3 screen. */
export const MAX_DPR = 1.5;

/**
 * Backing-store budget for a full 1440×900 stage at {@link MAX_DPR}.
 * 1440 × 900 × 1.5 × 1.5 = 2,916,000 pixels.
 */
export const PIXEL_BUDGET = 1440 * 900 * MAX_DPR * MAX_DPR;

/**
 * Raster scale for a stage of `cssWidth` × `cssHeight`.
 * Never below 1 (one backing pixel per CSS pixel) and never above
 * min(device pixel ratio, 1.5, the budget).
 */
export function chooseDpr(cssWidth: number, cssHeight: number, deviceDpr: number): number {
  const device = Number.isFinite(deviceDpr) && deviceDpr > 0 ? deviceDpr : 1;
  const area = Math.max(1, cssWidth * cssHeight);
  const budgetDpr = Math.sqrt(PIXEL_BUDGET / area);
  const cap = Math.min(MAX_DPR, Math.max(budgetDpr, 1));
  const used = Math.min(device, cap);
  return used < 1 ? 1 : used;
}

export function backingSize(cssWidth: number, cssHeight: number, deviceDpr: number): {
  dpr: number;
  w: number;
  h: number;
  pixels: number;
} {
  const dpr = chooseDpr(cssWidth, cssHeight, deviceDpr);
  const w = Math.max(1, Math.round(cssWidth * dpr));
  const h = Math.max(1, Math.round(cssHeight * dpr));
  return { dpr, w, h, pixels: w * h };
}

/** Layer scale so the browser rasters at {@link chooseDpr} instead of the raw device ratio. */
export function rasterRatio(cssWidth: number, cssHeight: number, deviceDpr: number): number {
  const device = Number.isFinite(deviceDpr) && deviceDpr > 0 ? deviceDpr : 1;
  return chooseDpr(cssWidth, cssHeight, device) / device;
}
