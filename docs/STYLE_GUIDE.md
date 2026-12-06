# Bot Scenes style guide

Audience for now: a **personal dashboard** for watching your own bots. An X showcase, an embeddable widget, and a theme shop can come later; design so those can hook in, but do not build them yet.

The target look is the Nov 14 concepts (`/workspace/bot-scenes-review/concepts/`), minus the starship delta / “NCC-1701” insignia and the trading-floor flag. Numbers below come from the light-bots demo and the Dec 5 QA pass in `/workspace/bot-scenes-review/light-bots/` (headless Chrome, SwiftShader; a real GPU may do better).

## Palette

Shared **base** (light-art / chrome, from the demo):

| Token | Hex | Use |
| --- | --- | --- |
| `bg.void` | `#05070E` | Page behind the scene |
| `bg.stage` | `#070B14` | Scene well |
| `bg.wash` | `#12182A` | Soft radial lift |
| `text` | `#E7EEFC` | Primary type |
| `chrome` | `rgba(14, 18, 32, 0.68)` | Frosted strip and cards, 1 px `rgba(255,255,255,0.10)` hairline |
| `waiting` | `#FFC56A` | “Needs you” (same in every theme) |
| `done` | `#5CC8A1` | Soft success pulse |
| `error` | `#FF6A3D` | Coral outline, never a siren or emblem |
| `idle` | muted `#9AABC4` at ≥ 4.5:1 on the actual chrome background |

Per-theme **accents** dress the room only (light, props, costume). State colors stay the same in every theme.

| Theme | Mood | Accents |
| --- | --- | --- |
| Trading floor | Blue hour, amber lamps | `#101B2B` `#243B5C` `#F0B35A` `#5CC8A1` `#EDEFF4` |
| Starship bridge | Deep space, cool consoles | `#070B16` `#1C2C4B` `#5FB4E8` `#F2A33A` `#DCE6F5` |
| Steampunk workshop | Brass, gaslight, verdigris | `#1E1410` `#5A3A24` `#C98A4B` `#E6C98F` `#6E8F86` |
| Cyberpunk | Wet neon, magenta / cyan | `#0B0A1A` `#2A1B4D` `#FF4FA3` `#29D8E8` `#F5E960` |
| Treehouse | Morning light through leaves | `#1F3B2A` `#4F8A4B` `#A9D17A` `#E4B77A` `#FFF3D6` |
| Mechanical brain | Cutaway machine, gold gears | `#14101C` `#3B2F4F` `#D9A441` `#8FB5C9` `#E9E2D0` |

## Lighting

The main renderer is a **soft-lit isometric diorama**: a fixed ~45° camera, one warm key light, soft shadows, glowing screens and lamps. Themes change the room, the light, and the props, not the camera language.

Cap the canvas backing store at `min(devicePixelRatio, 1.5)`. At DPR 2, full 1440×900 fell to 21–30 fps on the QA box; at DPR 1 it held ~60 fps with 30 bots, including 4× CPU throttle. Pop-out and orb held ~60 fps even at DPR 2. Pause the rAF loop while the tab is hidden (the demo already does; keep that).

## Bot looks and sizes

Default figure: a rounded character (glossy blob or simple costumed body) with a readable face, a soft shadow, and a stable color plus silhouette from the bot’s id. A picker may override later.

| Mode | Stage (CSS px) | Role |
| --- | --- | --- |
| Full | Fills the window (QA at 1440×900 and 1280×800) | Diorama, bigger bots |
| Pop-out | **360×203** | Mini scene + thin strip |
| Orb | **120×120** | Light-art / color orbs; no strip |

**Minimum bot size.** Keep a bot’s core (the face disc) at least **12 CSS px**. Below that, drop the face and draw a color orb with a status ring. In the demo, orb mode at 30 bots used a 4 px core — too small for a face. Prefer clustering or a count badge over shrinking past 12 px.

Faces are two eyes and a simple mouth, no logos. “Needs you” adds an amber ring; answers can nod or shake once.

## Motion

| Change | Duration | Easing |
| --- | --- | --- |
| State / pose / theme | 200–400 ms | Ease-out |
| Yes/No bubble in and out | 200–300 ms | Ease-out, slightly springy |
| Done pulse | ~400 ms | Ease-out, then settle |
| Idle breathe | 4–6 s loop | Sine; very small |
| Waiting (orb ring or stage glow) | ~1.7 s pulse | Ease-in-out, only while unanswered |

Working: slow typing or travel. Waiting: amber pulse, bot steps forward. Done: green pulse, then relax. Error: short coral shake, then hold.

**`prefers-reduced-motion: reduce`:** no loops, no orbiting, no 1.7 s amber keyframes (the demo still ran them; that is a bug). Jump to the end pose, or a single static glow for waiting. The rAF loop may still redraw on a state change.

## UI chrome

- **Thin glance strip** at the top of the stage (who is working, what needs you). Hide it in orb mode. If the row overflows, it may scroll, but it must be keyboard-focusable (QA flagged `scrollable-region-focusable` at 30 bots).
- **Type is 12 px or larger.** Pop-out pills at 9 px and card captions at 10 px failed QA; bump them.
- **Contrast 4.5:1** for all text and controls against the actual frosted background (not the page void). QA measured 2.19–2.79:1 on `#9AABC4` / `#8B97AD` captions, dock labels, and the hint. Recheck after changing the frost.
- **44×44 px minimum tap targets.** The light-bots Yes/No (146×44) and dock (64×44) already pass; keep that.
- **Yes/No live in the stage**, as a short bubble on the asking bot, not in a side column and not below the fold. In a 360×203 pop-out the question may fill the frame; in orb mode it can sit as a compact card beside or over the orb, still with 44 px buttons and Y/N keys. Auto-hide play / theme controls after a few idle seconds; a waiting question never hides.

## Theme catalog

Mockups live in `/workspace/bot-scenes-mockups/` (16:9 and square for each). They are reference only; do not copy them into the product binary.

| # | Theme | Role |
| --- | --- | --- |
| 3 | **Light art** | **First working theme**, and the look of **orb mode** (and a calm always-on fallback). |
| 4 | **Diorama** | **Main look** for the personal dashboard (soft-lit 3D room). |
| 6 | **Papercraft** | Front-runner to build next. |
| 8 | **Blueprint** | Front-runner. |
| 5 | **Clay** | Front-runner. |
| 1 | Ecosystem | Catalog |
| 2 | Model world | Catalog |
| 7 | Storybook | Catalog |
| 9 | Workshop | Catalog |
| 10 | Stage | Catalog |

The six Nov 14 rooms (trading floor, cyberpunk, steampunk, starship, treehouse, mechanical brain) are skins on the diorama, not a separate catalog. An optional “Arcade” 8-bit skin can wait and double as a low-power fallback. A later theme shop would ship original skins in this same catalog, not third-party office art.

## Banned content and licensing

No political, ideological, or religious iconography: **no flags, bunting, emblems, insignia, or religious symbols.** Known cuts from the Nov 14 set: the starship delta and “NCC-1701” / “U.S.S.” marks, and the US flag in the trading-floor window (also drop the gold bull plaques — they read as emblems). Steampunk may use lamps, pipes, and gears; never pennants or flags (the old steampunk video’s Union Jack bunting is banned).

**Original art only.** No trademarked styles or franchise marks (including Star Trek). Do not use code or assets under licenses that forbid paid use — for example PolyForm Noncommercial (Agents Office) or other non-commercial art (Star Office UI). Competitor stills are mood references, never source art. This keeps a future paid theme shop possible.
