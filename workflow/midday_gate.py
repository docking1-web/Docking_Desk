#!/usr/bin/env python3
"""Cheap midday gate: decides if anything meaningful happened to today's @docking levels.

Prints JSON. action = "quiet" (stop, send nothing) or "draft" (wake up and write the update).
No LLM needed. Usage: python3 midday_gate.py [YYYY-MM-DD]

Reads levels_YYYY-MM-DD*.json (a numeric "levels" map) and posts_log.csv from
DOCKING_DATA_DIR (default /workspace/x_posts). Price source is Yahoo ^GSPC
5-minute bars, the cash index, not futures. Not financial advice.
"""
import json, glob, re, sys, csv, datetime, urllib.request
import subprocess as _sp
import runtime
runtime.load_dotenv()
_sp.run(["bash", runtime.relay_script()], capture_output=True)  # keep Telegram relay alive
from zoneinfo import ZoneInfo
ET = ZoneInfo("America/New_York")
D = runtime.data_dir()
day = sys.argv[1] if len(sys.argv) > 1 else datetime.datetime.now(ET).strftime("%Y-%m-%d")

def out(action, **kw):
    print(json.dumps({"action": action, "date": day, **kw}, indent=1)); sys.exit(0)

files = sorted(glob.glob(f"{D}/levels_{day}*.json"))
if not files:
    out("quiet", reason="no levels file for today (holiday or no morning plan)")

# collect numeric levels from every levels file today (later files override)
levels = {}
for f in files:
    lv = json.load(open(f, encoding="utf-8")).get("levels", {})
    for k, v in lv.items():
        if isinstance(v, (int, float)):
            levels[k] = float(v)
        elif isinstance(v, str):
            m = re.search(r"\d{4}(?:\.\d+)?", v)
            if m: levels[k] = float(m.group())

# last @docking post time today (start of the window to look at)
since = datetime.datetime.strptime(day + " 09:30", "%Y-%m-%d %H:%M").replace(tzinfo=ET)
try:
    for r in csv.DictReader(open(f"{D}/posts_log.csv", encoding="utf-8")):
        t = r.get("posted_at_et", "")
        if t.startswith(day):
            ts = datetime.datetime.strptime(t, "%Y-%m-%d %H:%M").replace(tzinfo=ET)
            if ts > since: since = ts
except FileNotFoundError:
    pass

url = "https://query1.finance.yahoo.com/v8/finance/chart/%5EGSPC?interval=5m&range=1d"
req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
try:
    res = json.load(urllib.request.urlopen(req, timeout=20))["chart"]["result"][0]
except Exception as e:
    out("draft", reason=f"data fetch failed ({e}); check manually")
q = res["indicators"]["quote"][0]
bars = []
for i, t in enumerate(res["timestamp"]):
    c, h, l = q["close"][i], q["high"][i], q["low"][i]
    if c is None: continue
    bars.append((datetime.datetime.fromtimestamp(t, ET), c, h, l))
now = datetime.datetime.now(ET)
bars = [b for b in bars if b[0] + datetime.timedelta(minutes=5) <= now]  # completed bars only
if len(bars) < 2:
    out("quiet", reason="not enough completed bars")
if bars[-1][0].strftime("%Y-%m-%d") != day:
    out("quiet", reason="no session today (holiday?)")

before = [b for b in bars if b[0] < since] or bars[:1]
after = [b for b in bars if b[0] >= since]
ref = before[-1][1]           # close just before the window
last = bars[-1][1]
events = []
for name, lv in levels.items():
    side0 = ref > lv
    crossed = [b for b in after if (b[1] > lv) != side0]
    if crossed:
        held = (last > lv) != side0
        events.append({"level": name, "value": lv,
                       "first_close_through": crossed[0][0].strftime("%H:%M"),
                       "direction": "down through" if side0 else "up through",
                       "still_beyond_now": held})
info = {"since": since.strftime("%H:%M"), "spx_last": round(last, 2),
        "last_bar": bars[-1][0].strftime("%H:%M"),
        "session_high": round(max(b[2] for b in bars), 2),
        "session_low": round(min(b[3] for b in bars), 2), "levels": levels}
if events:
    out("draft", reason="a level got a 5-min close through it since the last post", events=events, **info)
out("quiet", reason="no 5-min close through any level since the last post", **info)
