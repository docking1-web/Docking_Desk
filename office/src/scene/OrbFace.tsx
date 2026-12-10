import type { ThemeId } from "./themes";

/** Theme light only. The face is original: two eyes and a short mouth. */
const ACCENT: Record<ThemeId, string> = {
  wallstreet: "#F0B35A",
  cyberpunk: "#FF4FA3",
  steampunk: "#C98A4B",
  starship: "#5FB4E8",
  treehouse: "#A9D17A",
  brain: "#D9A441",
  papercraft: "#E18F69",
};

export function OrbFace({ theme, needsYou }: { theme: ThemeId; needsYou: boolean }) {
  return (
    <svg className="orb-face" viewBox="0 0 120 120" role="img" aria-label={needsYou ? "Needs you" : "Bot"}>
      <circle cx="60" cy="60" r="46" fill={ACCENT[theme]} />
      <circle cx="60" cy="64" r="28" fill="#fff6e8" opacity="0.92" />
      <circle cx="50" cy="60" r="3.5" fill="#1A1208" />
      <circle cx="70" cy="60" r="3.5" fill="#1A1208" />
      <path d="M50 74 Q60 80 70 74" fill="none" stroke="#1A1208" strokeWidth="2" strokeLinecap="round" />
      {needsYou && (
        <circle className="orb-ring" cx="60" cy="60" r="54" fill="none" stroke="#FFC56A" strokeWidth="4" />
      )}
    </svg>
  );
}
