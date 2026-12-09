import { useEffect, type RefObject } from "react";
import { backingSize } from "./backing";

/** Point the stage at the capped raster scale. The SVG layer is scaled to match. */
export function useSceneBacking(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const view = el.ownerDocument.defaultView ?? window;
    const apply = () => {
      const width = el.clientWidth;
      const height = el.clientHeight;
      if (width < 2 || height < 2) return;
      const device = view.devicePixelRatio || 1;
      const size = backingSize(width, height, device);
      const raster = size.dpr / device;
      el.style.setProperty("--raster", raster.toFixed(4));
      el.dataset.dpr = size.dpr.toFixed(3);
      el.dataset.backingW = String(size.w);
      el.dataset.backingH = String(size.h);
      if (size.pixels > 2_000_000) el.dataset.heavy = "1";
      else delete el.dataset.heavy;
    };
    apply();
    const observer = new view.ResizeObserver(apply);
    observer.observe(el);
    view.addEventListener("resize", apply);
    return () => {
      observer.disconnect();
      view.removeEventListener("resize", apply);
    };
  }, [ref]);
}
