# Docking's Desk

A Grok for Builders showcase: the daily SPX and Bitcoin desk run by [@docking](https://x.com/docking), and a themed office that shows the bot at work.

Docking's Desk is general market commentary. It is not financial advice, not a solicitation, and not a signal service.

## What it is

Each weekday the desk drafts a premarket plan for the S&P 500 cash index and a midday plan for Bitcoin. Through the session it watches for a level break, scans twice for a news-driven stock move, and after the close grades every stated level into a scorecard, misses included. On Friday it adds a weekly hit rate. The sample week in this repo is SPX 12 of 15 and BTC 7 of 12.

Prices for SPX come from Yahoo `^GSPC`, the cash index, not a futures contract. Bitcoin is `BTC-USD`. A plan is one line, two targets each way, and one invalidation (a 5-minute close for SPX, an hourly close for BTC). Posts are text only and end with “Not financial advice.”

## How it is built with Grok Bot

The live desk is about 17 scheduled Grok Bot routines. The bot pulls the data, drafts the copy, and stops. A person approves every post on the X draft card before anything is published. Telegram is only a short text heads-up, never a chart and never a link.

The routines also enforce the posting rules: drop a break whose close is more than 90 minutes old, send at most one break post a day, hold if @docking posted in the last 45 minutes, never name a level the market has already traded through, and cap special alerts at two a day. The deterministic gates live in [`workflow/`](workflow/README.md). They print `quiet` or `draft` and do not call a model.

## Example posts

- Weekly hit rate: [x.com/docking/status/2128985374810648882](https://x.com/docking/status/2128985374810648882)
- SPX plan: [x.com/docking/status/2128488980819685425](https://x.com/docking/status/2128488980819685425)
- That plan’s scorecard: [x.com/docking/status/2128602749612826648](https://x.com/docking/status/2128602749612826648)
- The account: [x.com/docking](https://x.com/docking)

## The two parts

| Path | What it is |
| --- | --- |
| [`workflow/`](workflow/README.md) | The automation you can read: SPX and BTC break gates, the Telegram backup, scorecard helpers, and the Dec 4, 2026 sample files. |
| [`office/`](office/) | A static scene of the bot at a desk. Six styles, a play-the-day scrubber, and a mock feed shaped so a real one can replace it. |

### Workflow

Overnight data, the premarket SPX plan, the open, break checks, the two special-alert scans, the closing SPX scorecard, the BTC evening scorecard, and the Friday hit rate. The diagram and the gating rules are in [workflow/README.md](workflow/README.md). Sample levels, alerts, and a short posts log are in `workflow/examples/`. No tokens, chat ids, or logs are in the tree. `workflow/.env.example` shows the environment variables. `telegram.py` reads `TELEGRAM_BOT_TOKEN` from the environment and the chat id from a gitignored file.

### Office

The office is a viewer. It does not trade, post, or approve. Activity follows one sample Friday (4 Dec 2026) taken from those example files: reading the premarket data, drawing levels, watching for a break, grading the scorecard, then idle and asleep after hours. When a draft would be waiting, the scene says “Needs you.”

The style picker switches the room. The scenes are Trading Floor, Cyberpunk, Steampunk, Starship Bridge (original science fiction, no franchise names or insignia), Treehouse, and Inside a Mechanical Brain, where the task moves along the gears and circuit traces as a signal. There are no flags, emblems, or religious symbols in any theme.

The day is a JSON feed, schema `docking-desk.feed.v1`, served from `office/public/data/sample-day.json`. The page adapts that file into `scene-events.v1` (one bot, a project, a state, an action, and a question when a person is needed) and plays it through a small engine that does not depend on React. Set `VITE_FEED_URL` to a document with the same v1 schema when a live routine is ready to publish one. The page only reads that feed. A later relay can push the same events, and the screen can send a reply back; that connection is not built yet. Yes/No lines in the sample drafts show as buttons. Answering one clears “Needs you” for this visit.

Live mode follows the real Eastern clock and loops the sample day, so an always-on screen does not need the slider. The slider, play, and pause are still there. A link such as `#brain@17:40` still opens that scene at that time. With no time in the link, the page follows the clock. The scene scales to the window. Full screen is the F key (Esc leaves it). Pop out uses the browser’s document picture-in-picture window where that exists, and a plain resizable popup otherwise. Controls hide after a few quiet seconds while the clock is live, while a replay is playing, and in full screen or the pop-out.

![Trading floor at the premarket SPX plan](docs/scenes/trading-floor.png)

![Inside a mechanical brain, grading the BTC scorecard](docs/scenes/mechanical-brain.png)

![Starship bridge during the level-break check](docs/scenes/starship-bridge.png)

![Style picker across the six scenes](docs/scenes/office-scenes.gif)

## Run the office locally

```bash
cd office
npm install
npm run dev
```

Open [http://127.0.0.1:5173/Docking_Desk/](http://127.0.0.1:5173/Docking_Desk/). The dev server redirects `/` to that path. `npm run build` writes the static site to `office/dist/` with the same `/Docking_Desk/` base, which is what GitHub Pages serves. `npm run preview` hosts the build at [http://127.0.0.1:4173/Docking_Desk/](http://127.0.0.1:4173/Docking_Desk/).

Space plays the day. The arrow keys nudge the clock. Keys 1 through 6 switch scenes. F toggles full screen and Esc leaves it. Live follows the current time of day. A hash such as `#brain@17:40` opens a scene at a time; `#brain@live` follows the clock.

`npm test` in `office/` checks the sample day against the engine.

## GitHub Pages

The demo URL is [https://docking1-web.github.io/Docking_Desk/](https://docking1-web.github.io/Docking_Desk/).

Publishing is [`.github/workflows/pages.yml`](.github/workflows/pages.yml). It builds `office/` and deploys `office/dist` on every push to `main`.

Pages has to be turned on once, with **Source** set to **GitHub Actions** (not “Deploy from a branch”):

1. Merge this branch to `main`.
2. In the repository, open Settings → Pages and set Source to GitHub Actions.
3. If the first Actions run failed because that environment did not exist yet, re-run the “Deploy office to GitHub Pages” workflow.

No API keys are required for the demo.

## Disclaimer

Docking's Desk comments on prices that already printed. Levels can be wrong. Nothing in this repository places a trade or sends a post. The sample files are the desk’s own notes from those sessions.

## License

[MIT](LICENSE). Scene art in the office is original.
