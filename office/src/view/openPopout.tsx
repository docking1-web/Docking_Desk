import { createRoot, type Root } from "react-dom/client";
import type { Engine } from "../engine/engine";
import type { ThemeId } from "../scene/themes";
import { PipApp } from "./PipApp";

let popup: Window | null = null;
let pipRoot: Root | null = null;

function copyStyles(target: Document) {
  for (const sheet of document.styleSheets) {
    try {
      const style = target.createElement("style");
      style.textContent = [...sheet.cssRules].map((rule) => rule.cssText).join("\n");
      target.head.appendChild(style);
    } catch {
      if (!sheet.href) continue;
      const link = target.createElement("link");
      link.rel = "stylesheet";
      link.href = sheet.href;
      target.head.appendChild(link);
    }
  }
}

function prepare(doc: Document): HTMLElement {
  doc.title = "Docking's Desk";
  const meta = doc.createElement("meta");
  meta.name = "viewport";
  meta.content = "width=device-width, initial-scale=1";
  doc.head.appendChild(meta);
  const base = doc.createElement("style");
  base.textContent = "html,body{margin:0;height:100%;background:#000;}#pip-root{height:100%;}";
  doc.head.appendChild(base);
  const host = doc.createElement("div");
  host.id = "pip-root";
  doc.body.appendChild(host);
  return host;
}

function openFallback(theme: ThemeId) {
  if (popup && !popup.closed) {
    popup.focus();
    return;
  }
  const url = `${import.meta.env.BASE_URL}?popout=1#${theme}@live`;
  popup = window.open(url, "docking-desk-scene", "popup=yes,width=520,height=380,resizable=yes");
}

/**
 * Document Picture-in-Picture when the browser has it (Chrome, Edge): a small,
 * resizable, always-on-top window. Otherwise a normal resizable popup.
 */
export async function openScenePopout(engine: Engine, theme: ThemeId) {
  const api = window.documentPictureInPicture;
  if (api?.requestWindow) {
    try {
      if (api.window && !api.window.closed) {
        api.window.focus();
        return;
      }
      const pip = await api.requestWindow({ width: 520, height: 380 });
      const host = prepare(pip.document);
      copyStyles(pip.document);
      engine.setFrameHost(pip);
      pipRoot?.unmount();
      const root = createRoot(host);
      pipRoot = root;
      root.render(<PipApp engine={engine} />);
      pip.addEventListener("pagehide", () => {
        engine.setFrameHost(null);
        root.unmount();
        if (pipRoot === root) pipRoot = null;
      });
      return;
    } catch {
      /* Dismissed, or the call was not allowed. A plain window still works. */
    }
  }
  openFallback(theme);
}
