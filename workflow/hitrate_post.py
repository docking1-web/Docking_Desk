
#!/usr/bin/env python3
"""Write the Nov 27 weekly hit-rate draft and hand it to the host post kit.

The text is that week's card (SPX 6-1, BTC 6-2), not the later Dec 4 week.
This does not call the X API. post_kit.sh is a host helper (DOCKING_POST_KIT)
and is not included here. A person approves anything that gets posted.
Not financial advice.
"""
import json,urllib.parse,subprocess
import runtime
runtime.load_dotenv()
t="Strong week, with three misses: SPX 6-1 (86%), BTC 6-2 (75%).\nNext SPX level: 7324 up, untested.\nDo you want these cards weekly? Yes/No\n$SPX $SPY #StockMarket $BTC\nAI-assisted. Not financial advice."
print(len(t))
assert len(t)<280
p=runtime.data_dir().rstrip("/")+"/"
json.dump({"text":t,"chart":p+"hitrate_card_2026-11-27.png","made_with_ai":True},open(p+'pending/2026-11-27_hitrate.json','w'),indent=1)
u='https://x.com/intent/post?text='+urllib.parse.quote(t,safe='')
open(p+'intent_url_2026-11-27_hitrate.txt','w').write(u)
print(u)
r=subprocess.run(['bash',runtime.post_kit(),p+'hitrate_card_2026-11-27.png',p+'intent_url_2026-11-27_hitrate.txt','Weekly hit rate'],capture_output=True,text=True)
print(r.returncode,r.stdout[-300:],r.stderr[-300:])

