import { useSyncExternalStore } from "react";
import type { Engine } from "../engine/engine";
import type { ThemeId } from "../scene/themes";
import { useEngineSnapshot, usePrefersReducedMotion } from "./hooks";
import { getStage, publishStage, subscribeStage } from "./stageBus";
import { StageFrame } from "./StageFrame";

function chooseTheme(theme: ThemeId) {
  publishStage({ theme });
}

/** Picture-in-picture root. Same engine as the opener, drawn at pop-out size. */
export function PipApp({ engine }: { engine: Engine }) {
  const snap = useEngineSnapshot(engine);
  const stage = useSyncExternalStore(subscribeStage, getStage, getStage);
  const reducedMotion = usePrefersReducedMotion();
  const paused = stage.reduced || reducedMotion;
  return (
    <StageFrame
      engine={engine}
      snap={snap}
      day={null}
      error={null}
      theme={stage.theme}
      onTheme={chooseTheme}
      reduced={paused}
      reducedMotion={reducedMotion}
      paused={paused}
      popout
    />
  );
}
