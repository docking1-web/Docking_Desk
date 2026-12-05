#!/usr/bin/env python3
"""Send a short Docking's Desk heads-up to Telegram (plain text only).

Usage: telegram.py "Message text" [ignored media path]

Never sends photos, videos, or links. A media path is accepted so older
callers keep working, and is ignored. URLs in the text are stripped.
Old chart-plus-link kit wording is rewritten into a short heads-up.

Token: env TELEGRAM_BOT_TOKEN. Chat id: a one-line file, TELEGRAM_CHAT_ID_FILE
or telegram_chat_id.txt next to this script. A relative chat-id path is
resolved from this directory. Exits 0 on success, 1 on failure (callers can
fall back to notify.sh / ntfy). Not financial advice.
"""
import os, sys, json, re, urllib.request, datetime
import subprocess as _sp
import runtime
runtime.load_dotenv()
_sp.run(["bash", runtime.relay_script()], capture_output=True)  # keep Telegram relay alive

here = os.path.dirname(os.path.abspath(__file__))
LOG = os.path.join(here, "telegram_sent.log")
tok = os.environ.get("TELEGRAM_BOT_TOKEN")
cid_path = os.environ.get("TELEGRAM_CHAT_ID_FILE", os.path.join(here, "telegram_chat_id.txt"))
if not os.path.isabs(cid_path):
    cid_path = os.path.join(here, cid_path)
try:
    cid = open(cid_path, encoding="utf-8").read().strip()
except FileNotFoundError:
    cid = ""
if not tok or not cid or len(sys.argv) < 2:
    print("missing token, chat id file, or message"); sys.exit(1)

text = sys.argv[1]
media = sys.argv[2] if len(sys.argv) > 2 else None
APP = "Check the Grok Bot app."


def rewrite(msg: str, media_path: str | None) -> str:
    raw = msg or ""
    old_photo = re.match(r"Docking's Desk:\s*(.+?)\s*ready\.\s*1\) Long-press this chart", raw, re.I | re.S)
    old_link = re.match(r"(.+?)\s*post link \(text is filled in", raw, re.I)
    if old_photo or old_link:
        label = (old_photo or old_link).group(1).strip()
        try:
            sys.path.insert(0, here)
            from kit_alert import alert_text
            return alert_text(media_path or "", "", label)
        except Exception:
            return f"{label} draft ready. {APP}"
    cleaned = re.sub(r"https?://\S+", "", raw)
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" :-")
    if not cleaned:
        return f"A draft is ready. {APP}"
    if cleaned != raw.strip() and APP.lower() not in cleaned.lower():
        return f"{cleaned.rstrip('.')}. {APP}"
    return cleaned


text = rewrite(text, media)
# Sign-off (user request Nov 27): drop "Check the Grok Bot app." and end with "Grok Bot" + date/time ET
text = re.sub(r"\s*Check the Grok Bot app\.?", "", text, flags=re.I).strip()
text = re.sub(r"\s*\u2014?\s*Grok Bot,? [A-Z][a-z]{2} \d{1,2}, \d{1,2}:\d{2} [AP]M ET$", "", text).strip()
_now = datetime.datetime.now()
_stamp = _now.strftime("%b ") + str(_now.day) + ", " + _now.strftime("%I:%M %p").lstrip("0") + " ET"
text = (text.rstrip() + ("" if text.rstrip().endswith((".", "!", "?")) else ".") + f"\nGrok Bot, {_stamp}") if text else f"Grok Bot, {_stamp}"
if media:
    print("media not sent (Telegram is a text-only heads-up)", file=sys.stderr)

base = f"https://api.telegram.org/bot{tok}/"


def log(line: str) -> None:
    try:
        with open(LOG, "a", encoding="utf-8") as f:
            f.write(f"{datetime.datetime.now():%Y-%m-%d %H:%M:%S} {line}\n")
    except OSError:
        pass


try:
    req = urllib.request.Request(
        base + "sendMessage",
        data=json.dumps({"chat_id": cid, "text": text, "disable_web_page_preview": True}).encode(),
        headers={"Content-Type": "application/json"},
    )
    r = json.load(urllib.request.urlopen(req, timeout=30))
    ok = bool(r.get("ok"))
    log(("ok: " if ok else "fail: ") + text.replace("\n", " "))
    print("ok" if ok else r)
    sys.exit(0 if ok else 1)
except Exception as e:
    log(f"ERR {e}")
    print("ERR", e)
    sys.exit(1)
