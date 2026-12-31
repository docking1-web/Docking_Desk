import type { ComponentType } from "react";
import { Cyberpunk } from "./themes/Cyberpunk";
import { MechanicalBrain } from "./themes/MechanicalBrain";
import { Starship } from "./themes/Starship";
import { Steampunk } from "./themes/Steampunk";
import { Treehouse } from "./themes/Treehouse";
import { Papercraft } from "./themes/Papercraft";
import { WallStreet } from "./themes/WallStreet";
import type { SceneProps } from "./present";

export type { SceneProps } from "./present";

/**
 * Original rooms only. No political, ideological, or religious iconography.
 * A feed can send text and ids, including a bot appearance id, and cannot send drawn art.
 */

export const THEMES = [
  {
    id: "wallstreet",
    name: "Studio Floor",
    blurb: "A studio desk. Screens, a board, and the morning notes.",
  },
  {
    id: "cyberpunk",
    name: "Cyberpunk",
    blurb: "Rain, glass towers, and a visor over the tape.",
  },
  {
    id: "steampunk",
    name: "Steampunk",
    blurb: "Brass, a pressure gauge, and a plotter for the notes.",
  },
  {
    id: "starship",
    name: "Starship Bridge",
    blurb: "A generic science-fiction bridge and a starfield.",
  },
  {
    id: "treehouse",
    name: "Treehouse",
    blurb: "A canopy desk for the evening and the quiet after.",
  },
  {
    id: "brain",
    name: "Inside a Mechanical Brain",
    blurb: "Gears, pistons, and the task moving as a signal.",
  },
  {
    id: "papercraft",
    name: "Papercraft",
    blurb: "A cut-paper workshop. Clouds, a desk, and bots at their tasks.",
  },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];

export function isThemeId(value: string): value is ThemeId {
  return THEMES.some((theme) => theme.id === value);
}

const SCENES: Record<ThemeId, ComponentType<SceneProps>> = {
  wallstreet: WallStreet,
  cyberpunk: Cyberpunk,
  steampunk: Steampunk,
  starship: Starship,
  treehouse: Treehouse,
  brain: MechanicalBrain,
  papercraft: Papercraft,
};

export function sceneFor(theme: ThemeId): ComponentType<SceneProps> {
  return SCENES[theme];
}
