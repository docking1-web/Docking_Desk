import { useSyncExternalStore } from "react";
import type { Engine } from "../engine/engine";
import type { ThemeId } from "../scene/themes";
import { SceneShell } from "./SceneShell";
import { getStage, publishStage, subscribeStage } from "./stageBus";

function chooseTheme(theme: ThemeId) {
  publishStage({ theme });
}

/** Second React root inside a Document Picture-in-Picture window. Same engine, same theme. */
export function PipApp({ engine }: { engine: Engine }) {
  const stage = useSyncExternalStore(subscribeStage, getStage, getStage);
  return <SceneShell engine={engine} theme={stage.theme} error={null} onTheme={chooseTheme} />;
}
