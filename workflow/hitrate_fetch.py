
#!/usr/bin/env python3
"""Print a 7-day SPX and BTC range from Yahoo, for the weekly hit-rate pass.

SPX is the cash index ^GSPC (5-minute). BTC is BTC-USD (1-hour). No futures.
Not financial advice. Usage: python3 hitrate_fetch.py
"""
import json,urllib.request,datetime,zoneinfo
ny=zoneinfo.ZoneInfo('America/New_York')
def get(s,i,rng):
  u=f'https://query1.finance.yahoo.com/v8/finance/chart/{s}?interval={i}&range={rng}'
  req=urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'})
  d=json.load(urllib.request.urlopen(req))['chart']['result'][0]
  q=d['indicators']['quote'][0]
  return [(datetime.datetime.fromtimestamp(t,ny),o,h,l,c) for t,o,h,l,c in zip(d['timestamp'],q['open'],q['high'],q['low'],q['close']) if c]
sp=get('%5EGSPC','5m','7d')
days={}
for t,o,h,l,c in sp: days.setdefault(t.date(),[]).append((t,o,h,l,c))
for d,b in days.items():
  print(d,'open',round(b[0][1],2),'hi',round(max(x[2] for x in b),2),'lo',round(min(x[3] for x in b),2),'close',round(b[-1][4],2))
bt=get('BTC-USD','1h','7d')
bd={}
for t,o,h,l,c in bt: bd.setdefault(t.date(),[]).append((h,l,c))
for d,b in bd.items(): print(d,'BTC hi',round(max(x[0] for x in b)),'lo',round(min(x[1] for x in b)),'last',round(b[-1][2]))

print('---')
for t,o,h,l,c in bt:
  if t>=datetime.datetime(2026,11,24,0,0,tzinfo=ny) and t.hour%3==0: print(t.strftime('%m-%d %H'),round(h),round(l),round(c))
