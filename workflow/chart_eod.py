#!/usr/bin/env python3
"""Draw the Wed Nov 11, 2026 SPX scorecard from local Yahoo chart dumps.

Expects y_%5EGSPC.json and y_SPY.json in the working directory (the raw
chart payload). Writes scorecard_2026-11-11.png in the working directory.
This is the one-day drawing script from that session, not a general tool.
Not financial advice.
"""
import json,datetime as dt
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt, matplotlib.dates as md
def load(s):
  d=json.load(open('y_'+s+'.json'))['chart']['result'][0];q=d['indicators']['quote'][0]
  return [(dt.datetime.fromtimestamp(t),o,h,l,c,v) for t,o,h,l,c,v in zip(d['timestamp'],q['open'],q['high'],q['low'],q['close'],q['volume']) if c is not None]
x=load('%5EGSPC');y=load('SPY')
import statistics
def clean(y):
  out=[]
  for i,b in enumerate(y):
    nb=[c[5] for c in y[max(0,i-6):i+7] if c is not b and c[5]]
    med=statistics.median(nb) if nb else b[5]
    v=b[5]
    if i>1 and med and v>8*med: v=med  # Yahoo volume lumps
    out.append(b[:5]+(v,))
  return out
y=clean(y);yv={b[0]:b[5] for b in y}
n2=sum(b[5]*(b[2]+b[3]+b[4])/3 for b in y);d2=sum(b[5] for b in y);print('SPY clean vwap',n2/d2)
vw=[];n=d=0
for b in x:
  w=yv.get(b[0],0) or 0;n+=w*(b[2]+b[3]+b[4])/3;d+=w;vw.append(n/d if d else b[4])
print('SPX clean vwap',vw[-1]);print('SPY late lows',[(b[0].strftime('%H:%M'),b[3]) for b in y[-4:]])
bars=x[:-1] if x[-1][2]==x[-1][3] else x
fig,ax=plt.subplots(figsize=(16,9),dpi=100);bg='#0e1117';fig.patch.set_facecolor(bg);ax.set_facecolor(bg)
W=dt.timedelta(minutes=3.2)
for b in bars:
  t,o,h,l,c,_=b;col='#26a69a' if c>=o else '#ef5350'
  ax.vlines(t,l,h,color=col,lw=1.2);ax.bar(t,abs(c-o) or .4,bottom=min(o,c),width=W,color=col)
ts=[b[0] for b in x];ax.plot(ts,vw,color='#ffb300',lw=2,label='VWAP')
x0,x1=ts[0]-dt.timedelta(minutes=10),ts[-1]+dt.timedelta(minutes=150)
lv0=[(7637,'7637 break ✔ → 7647.20 · hold ✘ lost 2:05 PM','#42a5f5'),
    (7622,'7622 hold ✘ gave way 3:50 PM','#ef5350'),
    (7572,'7572 morning low — not retested','#9e9e9e')]
for p,lab,c in lv:
  ax.axhline(p,color=c,ls='--',lw=1.4,alpha=.9);ax.text(x1,p+0.8,lab,color=c,ha='right',va='bottom',fontsize=12,fontweight='bold',bbox=dict(facecolor=bg,edgecolor='none',pad=1))
ax.text(x1,vw[-1]-1.2,f'VWAP ~{vw[-1]:.0f} ✔ held (low 7614.23)',color='#ffb300',ha='right',va='top',fontsize=12,fontweight='bold')
hi=max(bars,key=lambda b:b[2]);ax.annotate('High 7647.20',(hi[0],hi[2]),(hi[0]-dt.timedelta(minutes=50),hi[2]+4),color='w',fontsize=11,arrowprops=dict(arrowstyle='->',color='w'))
cl=x[-1];ax.scatter([cl[0]],[cl[4]],s=120,color='#e040fb',zorder=5);ax.annotate('Close 7619.38\n+98.45 (+1.31%)',(cl[0],cl[4]),(cl[0]+dt.timedelta(minutes=15),7598),color='#e040fb',fontsize=13,fontweight='bold',arrowprops=dict(arrowstyle='->',color='#e040fb'))
ax.set_xlim(x0,x1);ax.set_ylim(7562,7660)
ax.set_xticks([ts[0].replace(hour=h,minute=0) for h in range(10,17)]);ax.xaxis.set_major_formatter(md.DateFormatter('%-I:%M'));ax.tick_params(colors='#cfd8dc',labelsize=11)
for s in ax.spines.values(): s.set_color('#37474f')
ax.grid(color='#263238',lw=.6);ax.yaxis.tick_right()
ax.set_title('$SPX Scorecard · Wed Nov 11, 2026 · 5-min',color='w',fontsize=20,fontweight='bold',loc='left')
ax.legend(loc='upper left',facecolor=bg,labelcolor='w',edgecolor='#37474f')
fig.text(.5,.015,'@docking · Not financial advice',color='#90a4ae',ha='center',fontsize=13)
plt.subplots_adjust(left=.03,right=.94,top=.93,bottom=.08)
fig.savefig('scorecard_2026-11-11.png',facecolor=bg);print('ok')
