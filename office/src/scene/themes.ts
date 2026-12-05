import type { ComponentType } from "react";
import type { Activity } from "../feed/types";
import { Cyberpunk } from "./themes/Cyberpunk";
import { MechanicalBrain } from "./themes/MechanicalBrain";
import { Starship } from "./themes/Starship";
import { Steampunk } from "./themes/Steampunk";
import { Treehouse } from "./themes/Treehouse";
import { WallStreet } from "./themes/WallStreet";

export interface SceneProps {
  activity: Activity;
  title: string;
  reduced: boolean;
}

export const THEMES = [
  {
    id: "wallstreet",
    name: "Trading Floor",
    blurb: "A cash-session desk. Screens, a board, and the open.",
  },
  {
    id: "cyberpunk",
    name: "Cyberpunk",
    blurb: "Rain, glass towers, and a visor over the tape.",
  },
  {
    id: "steampunk",
    name: "Steampunk",
    blurb: "Brass, a pressure gauge, and a plotter for the levels.",
  },
  {
    id: "starship",
    name: "Starship Bridge",
    blurb: "A generic science-fiction bridge and a starfield.",
  },
  {
    id: "treehouse",
    name: "Treehouse",
    blurb: "A canopy desk for the close and the quiet after.",
  },
  {
    id: "brain",
    name: "Inside a Mechanical Brain",
    blurb: "Gears, pistons, and the task moving as a signal.",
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
};

export function sceneFor(theme: ThemeId): ComponentType<SceneProps> {
  return SCENES[theme];
}
