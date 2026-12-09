/** SVG text is authored in a 1000×640 viewBox. Below a 1:1 scale it draws under 12px. */
export function svgLabelScale(stageWidth: number, stageHeight: number): number {
  const drawn = Math.min(stageHeight, (stageWidth * 640) / 1000);
  return drawn / 640;
}

export function hideSvgLabels(stageWidth: number, stageHeight: number): boolean {
  return svgLabelScale(stageWidth, stageHeight) < 1;
}

/**
 * Pop-out opens with the dock already hidden so it cannot cover Yes/No.
 * Orb does too: a 120px window is the whole orb, and the dock would sit on top of the tap.
 */
export function dockStartsHidden(view: "full" | "pop" | "orb", popout: boolean): boolean {
  return popout || view === "pop" || view === "orb";
}
