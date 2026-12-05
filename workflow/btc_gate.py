#!/usr/bin/env python3
"""Cheap BTC level-break gate: decides if a completed hourly close went through
today's @docking BTC levels.

Prints JSON. action = "quiet" (stop, send nothing) or "draft" (wake up and
write the update). No LLM needed.

Usage: python3 btc_gate.py [YYYY-MM-DD]

Levels files are named btc_levels_YYYY-MM-DD*.json on purpose so the SPX
routines' levels_YYYY-MM-DD*.json globs never pick them up. Already-drafted
events live in btc_breaks_drafted_YYYY-MM-DD.json and are left for the
routine to check, same as midday_gate.py.

Data directory: DOCKING_DATA_DIR (default /workspace/x_posts). Price source is
Yahoo BTC-USD hourly bars, then Coinbase BTC-USD hourly candles. Not futures.
Not financial advice.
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
HOUR = datetime.timedelta(hours=1)


def out(action, **kw):
    print(json.dumps({"action": action, "date": day, **kw}, indent=1))
    sys.exit(0)


def parse_etime(raw, day):
    """Parse a plan/post timestamp into an ET datetime on *day* (or the date in raw)."""
    if raw is None:
        return None
    s = str(raw).strip()
    s = re.sub(r"\s*ET\s*$", "", s, flags=re.I).strip()
    if not s:
        return None
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M",
                "%I:%M:%S %p", "%I:%M %p", "%I:%M%p",
                "%H:%M:%S", "%H:%M"):
        try:
            dt = datetime.datetime.strptime(s, fmt)
        except ValueError:
            continue
        if fmt.startswith("%Y"):
            return dt.replace(tzinfo=ET)
        base = datetime.datetime.strptime(day, "%Y-%m-%d")
        return base.replace(hour=dt.hour, minute=dt.minute, second=dt.second, tzinfo=ET)
    return None


def parse_level_value(v):
    if isinstance(v, bool):
        return None
    if isinstance(v, (int, float)):
        return float(v)
    if isinstance(v, str):
        m = re.search(r"\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?", v)
        if m:
            return float(m.group().replace(",", ""))
    return None


def parse_csv_time(t):
    t = (t or "").strip()
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M"):
        try:
            return datetime.datetime.strptime(t, fmt).replace(tzinfo=ET)
        except ValueError:
            continue
    return None


files = sorted(glob.glob(f"{D}/btc_levels_{day}*.json"))
if not files:
    out("quiet", reason="no btc levels file for today")

# collect numeric levels from every btc levels file today (later files override)
levels = {}
plan_times = []
for f in files:
    obj = json.load(open(f, encoding="utf-8"))
    for key in ("plan_time", "plan_time_et", "posted_at_et", "as_of", "as_of_et"):
        pt = parse_etime(obj.get(key), day)
        if pt:
            plan_times.append(pt)
    lv = obj.get("levels", {})
    if isinstance(lv, dict) and lv:
        for k, v in lv.items():
            num = parse_level_value(v)
            if num is not None:
                levels[k] = num
    else:
        # flat schema fallback: line / invalidation / "up targets" / "down targets"
        for k in ("line", "invalidation"):
            num = parse_level_value(obj.get(k))
            if num is not None:
                levels[k] = num
        for key, prefix in (("up targets", "up"), ("up_targets", "up"),
                            ("down targets", "down"), ("down_targets", "down")):
            vals = obj.get(key)
            if isinstance(vals, list):
                for i, v in enumerate(vals, 1):
                    num = parse_level_value(v)
                    if num is not None:
                        levels[f"{prefix}{i}"] = num

if not levels:
    out("quiet", reason="btc levels file has no numeric levels")

# window starts at plan time (earliest as_of / plan_time, else 08:15 ET)
since = min(plan_times) if plan_times else datetime.datetime.strptime(
    day + " 08:15", "%Y-%m-%d %H:%M").replace(tzinfo=ET)

# last logged BTC post (type starts with "btc") can move the window forward
try:
    for r in csv.DictReader(open(f"{D}/posts_log.csv", encoding="utf-8")):
        typ = (r.get("type") or "").strip()
        if not typ.lower().startswith("btc"):
            continue
        ts = parse_csv_time(r.get("posted_at_et", ""))
        if ts and ts > since:
            since = ts
except FileNotFoundError:
    pass


def completed_bars(rows, now):
    """rows: iterable of (start_et, close, high, low). Keep completed hourly bars only."""
    bars = []
    for start, c, h, l in rows:
        if c is None or start is None:
            continue
        # drop live snapshots that are not aligned to the hour
        if start.minute != 0 or start.second != 0:
            continue
        if start + HOUR > now:
            continue
        bars.append((start, float(c),
                     float(h) if h is not None else float(c),
                     float(l) if l is not None else float(c)))
    bars.sort(key=lambda b: b[0])
    return bars


def fetch_yahoo(now):
    url = "https://query1.finance.yahoo.com/v8/finance/chart/BTC-USD?interval=60m&range=7d"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    res = json.load(urllib.request.urlopen(req, timeout=20))["chart"]["result"][0]
    q = res["indicators"]["quote"][0]
    rows = []
    for i, t in enumerate(res["timestamp"]):
        rows.append((datetime.datetime.fromtimestamp(t, ET),
                     q["close"][i], q["high"][i], q["low"][i]))
    bars = completed_bars(rows, now)
    if len(bars) < 2:
        raise RuntimeError("Yahoo returned too few completed hourly bars")
    return bars


def fetch_coinbase(now):
    # Public exchange candles: [time, low, high, open, close, volume], newest first.
    end = now.astimezone(datetime.timezone.utc)
    start_utc = end - datetime.timedelta(days=7)
    url = ("https://api.exchange.coinbase.com/products/BTC-USD/candles"
           f"?granularity=3600&start={start_utc.strftime('%Y-%m-%dT%H:%M:%SZ')}"
           f"&end={end.strftime('%Y-%m-%dT%H:%M:%SZ')}")
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    candles = json.load(urllib.request.urlopen(req, timeout=20))
    rows = []
    for row in candles:
        t, lo, hi, _o, c, _v = row
        rows.append((datetime.datetime.fromtimestamp(t, ET), c, hi, lo))
    bars = completed_bars(rows, now)
    if len(bars) < 2:
        raise RuntimeError("Coinbase returned too few completed hourly bars")
    return bars


now = datetime.datetime.now(ET)
source = None
try:
    bars = fetch_yahoo(now)
    source = "yahoo"
except Exception as yahoo_err:
    try:
        bars = fetch_coinbase(now)
        source = "coinbase"
    except Exception as coinbase_err:
        out("draft", reason=(f"data fetch failed (yahoo: {yahoo_err}; "
                             f"coinbase: {coinbase_err}); check manually"))

# An event is a completed 1-hour close through a level since `since`.
# Use the bar's close time (start + 1h), not the bar start: a 08:00 bar
# closes at 09:00, so it counts if the plan/last post was at 08:15.
def close_time(b):
    return b[0] + HOUR

before = [b for b in bars if close_time(b) <= since] or bars[:1]
after = [b for b in bars if close_time(b) > since]
if not after:
    last = bars[-1][1]
    info = {"since": since.strftime("%Y-%m-%d %H:%M"),
            "btc_last": round(last, 2),
            "last_bar_close_et": close_time(bars[-1]).strftime("%Y-%m-%d %H:%M"),
            "source": source, "levels": levels}
    out("quiet", reason="no completed hourly close since the plan or last BTC post", **info)

ref = before[-1][1]
last = bars[-1][1]
events = []
for name, lv in levels.items():
    side0 = ref > lv
    crossed = [b for b in after if (b[1] > lv) != side0]
    if crossed:
        first = crossed[0]
        held = (last > lv) != side0
        events.append({
            "level": name,
            "value": lv,
            "direction": "down through" if side0 else "up through",
            "close_time_et": close_time(first).strftime("%Y-%m-%d %H:%M"),
            "close_price": round(first[1], 2),
            "still_beyond_now": held,
        })

info = {"since": since.strftime("%Y-%m-%d %H:%M"),
        "btc_last": round(last, 2),
        "last_bar_close_et": close_time(bars[-1]).strftime("%Y-%m-%d %H:%M"),
        "period_high": round(max(b[2] for b in bars), 2),
        "period_low": round(min(b[3] for b in bars), 2),
        "source": source, "levels": levels}
if events:
    out("draft",
        reason="a level got a 1-hour close through it since the plan or last BTC post",
        events=events, **info)
out("quiet", reason="no 1-hour close through any level since the plan or last BTC post", **info)
