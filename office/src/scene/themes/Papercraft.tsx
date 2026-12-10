import type { SceneProps } from "../present";

/**
 * Cut-paper workshop. One soft shadow per layer, one shared fibre tile.
 * Original shapes only: no marks, emblems, or lettering on the props.
 */
const SHADOW = "url(#paper-shadow)";

function Fibres() {
  return (
    <rect width="1000" height="640" fill="url(#paper-fiber)" opacity="0.08" pointerEvents="none" />
  );
}

export function Papercraft(_props: SceneProps) {
  return (
    <g>
      <defs>
        <filter id="paper-shadow" x="-15%" y="-15%" width="140%" height="150%">
          <feDropShadow dx="3" dy="5" stdDeviation="4" floodColor="#6B4A33" floodOpacity="0.22" />
        </filter>
        <pattern id="paper-fiber" width="32" height="32" patternUnits="userSpaceOnUse">
          <path d="M3 7 h9 M16 20 h11 M8 27 h7" stroke="#6B4A33" strokeWidth="0.7" opacity="0.45" />
        </pattern>
      </defs>

      <rect width="1000" height="640" fill="#F7E7D5" />
      <rect x="28" y="24" width="944" height="592" rx="8" fill="#E0CDB9" />

      <g filter={SHADOW}>
        <ellipse cx="180" cy="150" rx="120" ry="36" fill="#F1E2D0" stroke="#EBD9C4" />
        <ellipse cx="430" cy="120" rx="150" ry="40" fill="#F1E2D0" stroke="#EBD9C4" />
        <ellipse cx="700" cy="146" rx="130" ry="34" fill="#F1E2D0" stroke="#EBD9C4" />
        <path d="M40 300 C160 230 240 250 320 300 C220 280 120 310 40 340 Z" fill="#E2B591" stroke="#EBD9C4" />
        <path d="M280 280 C420 210 560 230 680 290 C560 250 420 270 300 320 Z" fill="#BCAEB0" stroke="#EBD9C4" />
        <path d="M640 250 C780 190 900 220 980 280 C900 240 780 250 680 310 Z" fill="#A5A383" stroke="#EBD9C4" />
      </g>

      <g filter={SHADOW}>
        <path d="M70 210 C70 150 250 140 260 230 V420 H70 Z" fill="#E2B591" stroke="#EBD9C4" />
        <rect x="92" y="230" width="150" height="170" rx="4" fill="#F1E2D0" stroke="#C9A894" />
        <rect x="104" y="246" width="54" height="10" fill="#C9A894" />
        <rect x="166" y="246" width="60" height="10" fill="#BCAEB0" />
        <rect x="104" y="270" width="40" height="28" fill="#E18F69" />
        <rect x="150" y="270" width="70" height="22" fill="#A5A383" />
        <rect x="104" y="310" width="80" height="12" fill="#C9A894" />
        <rect x="104" y="332" width="50" height="18" fill="#BCAEB0" />
        <rect x="620" y="168" width="8" height="150" fill="#C9A894" />
        <rect x="760" y="168" width="8" height="150" fill="#C9A894" />
        <rect x="600" y="150" width="180" height="130" rx="4" fill="#E8D6C0" stroke="#EBD9C4" />
        <rect x="618" y="168" width="40" height="32" fill="#F1E2D0" />
        <rect x="666" y="168" width="36" height="28" fill="#F7E7D5" />
        <rect x="710" y="176" width="48" height="36" fill="#F1E2D0" />
        <rect x="630" y="214" width="44" height="30" fill="#F7E7D5" />
        <circle cx="700" cy="230" r="6" fill="#E18F69" />
        <circle cx="720" cy="248" r="5" fill="#667A80" />
        <path d="M860 200 C900 120 980 150 990 240 C960 200 900 220 860 280 Z" fill="#A5A383" stroke="#EBD9C4" />
        <path d="M900 230 C930 160 970 180 980 250" fill="none" stroke="#8E8C6E" strokeWidth="3" />
        <rect x="930" y="250" width="28" height="24" rx="4" fill="#C9A894" />
        <path d="M820 70 h70 l-8 36 h-54 z" fill="#F1E2D0" stroke="#EBD9C4" />
        <rect x="848" y="106" width="14" height="18" fill="#C9A894" />
        <ellipse cx="855" cy="128" rx="22" ry="8" fill="#F2B78F" opacity="0.55" />
      </g>

      <g filter={SHADOW}>
        <path d="M40 430 H960 V560 H40 Z" fill="#C9A894" />
        <path d="M40 452 H960 M40 478 H960 M40 504 H960" stroke="#B8927C" strokeWidth="2" opacity="0.45" />
        <ellipse cx="560" cy="500" rx="150" ry="42" fill="#BDB591" stroke="#EBD9C4" />
      </g>

      <g filter={SHADOW}>
        <rect x="120" y="400" width="200" height="14" rx="2" fill="#E8D6C0" stroke="#EBD9C4" />
        <rect x="136" y="414" width="12" height="46" fill="#C9A894" />
        <rect x="292" y="414" width="12" height="46" fill="#C9A894" />
        <rect x="150" y="386" width="70" height="8" fill="#F7E7D5" />
        <rect x="230" y="390" width="50" height="6" fill="#F1E2D0" />
        <path d="M168 372 h36 v16 h-36 z" fill="#F1E2D0" stroke="#EBD9C4" />
        <rect x="250" y="360" width="22" height="28" rx="2" fill="#F2B78F" />
        <rect x="276" y="368" width="16" height="22" fill="#E18F69" />
        <rect x="200" y="448" width="36" height="28" rx="2" fill="#D8CBD0" />
        <rect x="150" y="456" width="32" height="22" rx="2" fill="#E8D6C0" />
      </g>

      <g filter={SHADOW}>
        <path d="M20 520 C120 470 200 500 40 600 Z" fill="#BCAEB0" stroke="#EBD9C4" />
        <path d="M860 500 C960 450 1000 520 980 610 C920 560 880 560 860 500 Z" fill="#A5A383" stroke="#EBD9C4" />
      </g>

      <Fibres />
    </g>
  );
}
