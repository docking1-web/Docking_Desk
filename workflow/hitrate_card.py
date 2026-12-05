
#!/usr/bin/env python3
"""Draw the week-of-Nov-23 hit-rate card (SPX 6 of 7, BTC 6 of 8).

The figures are that week's graded levels, kept as published. Output is
hitrate_card_2026-11-27.png under DOCKING_DATA_DIR (default
/workspace/x_posts). Needs Pillow and DejaVu Sans. Not financial advice.
"""
import os
import runtime
runtime.load_dotenv()
from PIL import Image,ImageDraw,ImageFont
import glob
F='/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf'
def f(s,b=False): return ImageFont.truetype(F%('-Bold' if b else ''),s)
W,H=1600,900
im=Image.new('RGB',(W,H),(13,17,23)); d=ImageDraw.Draw(im)
d.text((60,36),"Docking's Desk: Week of Nov 23 hit rate",font=f(46,True),fill=(240,243,247))
d.text((60,98),"Every stated level graded against real data. Misses included.",font=f(22),fill=(139,148,158))
G=(63,185,80);R=(248,81,73);Y=(210,153,34)
def panel(x,title,pct,rec,rows):
  d.rounded_rectangle((x,150,x+725,690),18,fill=(22,27,34),outline=(48,54,61),width=2)
  d.text((x+30,168),title,font=f(30,True),fill=(139,148,158))
  d.text((x+30,205),pct,font=f(120,True),fill=G if int(pct[:-1])>=75 else Y)
  d.text((x+420,262),rec,font=f(34,True),fill=(240,243,247))
  y=360
  for day,line,res,ok in rows:
    d.text((x+30,y),day,font=f(24,True),fill=(240,243,247))
    d.text((x+110,y),line,font=f(24),fill=(201,209,217))
    d.text((x+695,y),res,font=f(24,True),fill=G if ok else R,anchor='ra')
    y+=70
panel(50,"SPX","86%","6 of 7 tested",[
 ("Mon","7174, 7199 gap targets","2 HIT",1),("Tue","7153 line reclaimed","HIT",1),
 ("Wed","7050 line, lost at open","MISS",0),("Wed","7139, 7186 targets","2 HIT",1),("Fri","7296 line, half-day","HIT",1)])
panel(825,"BTC","75%","6 of 8 tested",[
 ("Tue","59,317 line lost by evening","MISS",0),("Wed","59,199 to 60,326, 3 levels","3 HIT",1),
 ("Wed","57,214 floor held","HIT",1),("Thu","59,846 line, 60,662 up","2 HIT",1),("Fri","59,846 lost in flush","MISS",0)])
d.text((60,712),"BEST CALL",font=f(20,True),fill=G)
d.text((60,740),"BTC 57,214 floor held to the tick (low 57,214), then 61K.",font=f(26),fill=(240,243,247))
d.text((830,712),"WORST MISS",font=f(20,True),fill=R)
d.text((830,740),"SPX 7050 lost at the open (5-min close 7001.67, low 6970).",font=f(26),fill=(240,243,247))
d.line((60,820,1540,820),fill=(48,54,61),width=2)
d.text((60,844),"@docking · Not financial advice",font=f(26),fill=(139,148,158))
d.text((1540,846),"AI-assisted",font=f(22),fill=(139,148,158),anchor='ra')
im.save(os.path.join(runtime.data_dir(), 'hitrate_card_2026-11-27.png'))

