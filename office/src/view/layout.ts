/** SVG text is authored in a 1000×640 viewBox. Below a 1:1 scale it draws under 12px. */
export function svgLabelScale(stageWidth: number, stageHeight: number): number {
  const drawn = Math.min(stageHeight, (stageWidth * 640) / 1000);
  return drawn / 640;
}

export function hideSvgLabels(stageWidth: number, stageHeight: number): boolean {
  return svgLabelScale(stageWidth, stageHeight) < 1;
}

/**
 * The dock starts hidden in every view so it does not cover the scene.
 * Hover, tap, and keyboard focus bring it back. Reduced motion keeps it
 * visible; that choice is made by the frame, not here.
 */
export function dockStartsHidden(view: "full" | "pop" | "orb", popout: boolean): boolean {
  return popout || view === "full" || view === "pop" || view === "orb";
}
