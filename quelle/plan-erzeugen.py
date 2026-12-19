import json, sys, numpy as np
g=json.load(open(sys.argv[1]))
def rect(d):
  a=np.array(d['xy']); mn=a.min(0); mx=a.max(0); return [round(float(mn[0]),3),round(float(mn[1]),3),round(float(mx[0]),3),round(float(mx[1]),3)]
walls=[rect(w) for w in g['walls']]
def opening(d,kind):
  x0,y0,x1,y1=rect(d)
  if x1-x0 > y1-y0: # runs along x, wall horizontal
    seg=[[x0,(y0+y1)/2],[x1,(y0+y1)/2]]
  else:
    seg=[[(x0+x1)/2,y0],[(x0+x1)/2,y1]]
  return {'kind':kind,'a':[round(v,3) for v in seg[0]],'b':[round(v,3) for v in seg[1]],'z0':round(d['zmin'],2),'z1':round(d['zmax'],2)}
wins=[opening(w,'fenster') for w in g['windows']]
doors=[opening(w,'tuer') for w in g['doors']]
for i,w in enumerate(wins,1): w['id']='F%d'%i
for i,w in enumerate(doors,1): w['id']='T%d'%i
json.dump({'walls':walls,'windows':wins,'doors':doors},open(sys.argv[2],'w'))
for o in wins+doors: print(o)
