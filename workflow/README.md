# Docking's Desk workflow

Scheduled Grok Bot routines draft the day's SPX and Bitcoin commentary. A person approves every post before it goes anywhere. The Python in this folder is the part that does not need a model: the level gates, the Telegram backup, and the scorecard helpers that shipped with the sample files.

This is general market commentary, not financial advice. Nothing here places a trade, sends a post, or holds a credential.

## The day

The live desk runs about 17 scheduled routines. The public shape of that day is one pipeline. Break checks and the two news scans happen during the session, then the close grades every stated level.

```mermaid
flowchart LR
  overnight["Overnight data pull"] --> premarket["Premarket SPX plan"]
  premarket --> open["Cash open"]
  open --> breaks["Break checks"]
  breaks --> specials["Special alerts"]
  specials --> spxCard["Close SPX scorecard"]
  spxCard --> btcCard["BTC evening scorecard"]
  btcCard --> friday{"Friday?"}
  friday -->|yes| hit["Weekly hit rate"]
  friday -->|no| idle["Idle, then sleep"]
  hit --> idle
```

1. **Overnight.** Pull SPX from Yahoo `^GSPC` (the cash index, not a futures contract) and `BTC-USD`. `btc_gate.py` uses Coinbase `BTC-USD` hourly candles only if Yahoo fails.
2. **Premarket plan.** One line, two targets each way, and one invalidation on a 5-minute close. The draft opens with `Docking's Desk Plan, <date>: $SPX line <level>` and ends with a yes/no question. A break update always names the next level.
3. **Open.** The bot watches completed bars. A touch of a price is not a break.
4. **Break checks.** SPX uses `midday_gate.py` (5-minute `^GSPC`). The weekday check runs around 10:45 AM ET, and a quiet gate stops the routine with no message. Bitcoin uses `btc_gate.py` (completed hourly closes). BTC level files are named `btc_levels_YYYY-MM-DD*.json` so the SPX glob never picks them up.
5. **Special alerts.** News-driven stock moves, scanned around 10:15 AM and 2:15 PM ET. At most two in a day.
6. **Close scorecard.** Every stated SPX level is graded after the cash close. Misses stay in the card.
7. **BTC evening scorecard.** The same grading pass for the bitcoin plan.
8. **Friday hit rate.** The week is scored in public, misses included. The sample week in `examples/posts_log.csv` is SPX 12 of 15 and BTC 7 of 12. An earlier card (week of Nov 23: SPX 6 of 7, BTC 6 of 8) is what `hitrate_card.py` draws.
9. **Reply ideas.** Once on weekday evenings, around 6 PM ET, the bot drafts reply ideas. It does not send them.

Posts are text only. They end with `Not financial advice.` The X draft card is the approval step. Telegram is a short plain-text backup, never a chart and never a link.

## Gating rules

The Python gate answers a narrow question: did a completed bar close through a level after the last relevant post? The scheduled routine decides whether that answer becomes a draft.

```mermaid
flowchart TD
  bar["Completed close through a stated level"] --> stale{"Is that close more than 90 minutes old?"}
  stale -->|yes| drop["Drop it"]
  stale -->|no| cap{"Was a break post already sent today?"}
  cap -->|yes| drop
  cap -->|no| recent{"Did @docking post in the last 45 minutes?"}
  recent -->|yes| hold["Hold"]
  recent -->|no| named{"Would the line name a price already traded through?"}
  named -->|yes| drop
  named -->|no| draft["Draft for a person to approve"]
```

Rules the routine enforces before anything is written:

- Drop a break when the close that triggered it is more than 90 minutes old.
- At most one break post per day.
- Hold when @docking has posted in the last 45 minutes.
- Never name a level price the market has already traded through.
- At most two special alerts per day.
- Every post is a draft until a person approves it.

What `midday_gate.py` actually computes:

- Load every `levels_YYYY-MM-DD*.json` and read the numeric `levels` map. Later files override earlier keys.
- Start the window at the last `posts_log.csv` timestamp that day, or 9:30 AM ET if none is later.
- Pull Yahoo `^GSPC` 5-minute bars. Keep bars whose 5 minutes have fully elapsed.
- A level counts when a bar in the window closes on the other side of it from the reference close just before the window.
- Print `action: quiet` or `action: draft`, then exit. A failed download prints `draft` so a person can check by hand.

What `btc_gate.py` actually computes is the same idea on hourly bars. The window starts at the plan time (or 8:15 AM ET) and moves forward to the last logged post whose type starts with `btc`. The flat plan file in the sample (line, targets, invalidation) is accepted, as is a `levels` map. The event time is the bar's close, one hour after the bar opens.

The 90-minute staleness rule, the one-break cap, the 45-minute hold, and the "already traded through" wording rule are routine instructions. They are not reimplemented inside the two gate scripts.

## Scripts

| File | Role |
| --- | --- |
| `midday_gate.py` | SPX 5-minute break gate. No model call. |
| `btc_gate.py` | BTC hourly break gate. Yahoo, then Coinbase. |
| `telegram.py` | Short text heads-up. Token from `TELEGRAM_BOT_TOKEN`. Chat id from a gitignored file. Media and URLs are dropped. |
| `hitrate_fetch.py` | Print 7-day `^GSPC` and `BTC-USD` ranges from Yahoo. |
| `hitrate_card.py` | Draw the week-of-Nov-23 card. Needs Pillow. |
| `hitrate_post.py` | Write that week's draft JSON and call the host post kit. Does not post. |
| `chart_eod.py` | Draw the Wed Nov 11, 2026 scorecard from local Yahoo dumps `y_%5EGSPC.json` and `y_SPY.json`. |
| `runtime.py` | Resolves `DOCKING_DATA_DIR` and optional host-helper paths. Loads `.env` without overriding the environment. |

`start_relay.sh` and `post_kit.sh` belong to the live bot host. They are not in this repo. The scripts still call them, and a missing helper is ignored by the gates (`capture_output`) or reported by `hitrate_post.py`.

## Sample day

`examples/` holds the Dec 4, 2026 pack, unchanged except `levels_2026-12-04_map.json`, which repeats that day's SPX figures in the `levels` map `midday_gate.py` reads.

| File | What it is |
| --- | --- |
| `levels_2026-12-04.json` | SPX plan. Line 7357, up 7393 and 7406, down 7345 and 7312, invalidation a 5-minute close under 7345. |
| `levels_2026-12-04_map.json` | Those same figures as a `levels` map. |
| `btc_levels_2026-12-04.json` | BTC plan, grades, and scorecard wording. Line 50650. |
| `special_alerts_2026-12-04.json` | The two specials: NVDA and DOCU. |
| `posts_log.csv` | A short excerpt of the posts log, including the pending Friday hit rate (SPX 12 of 15, BTC 7 of 12). |

Replay the gates against the sample (they still call Yahoo for the latest session, so a Saturday or a holiday comes back quiet):

```bash
export DOCKING_DATA_DIR="$PWD/workflow/examples"
python3 workflow/midday_gate.py 2026-12-04
python3 workflow/btc_gate.py 2026-12-04
```

## Configuration

```bash
cp workflow/.env.example workflow/.env
```

`telegram.py` reads `TELEGRAM_BOT_TOKEN` from the environment. The chat id stays in `telegram_chat_id.txt` (or `TELEGRAM_CHAT_ID_FILE`). That file, `.env`, and `*.log` are gitignored. Do not put a token or a chat id in the repo.

```bash
python3 workflow/telegram.py "SPX plan draft is ready"
```

## Disclaimer

Docking's Desk is general commentary on prices that already printed. It is not financial advice, not a solicitation, and not a signal service. Levels can be wrong. The sample files are historical notes from the desk, not a recommendation to trade.
