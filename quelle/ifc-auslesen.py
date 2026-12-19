import ifcopenshell, ifcopenshell.geom, json, sys
import numpy as np
f=ifcopenshell.open(sys.argv[1])
st=ifcopenshell.geom.settings(); st.set('use-world-coords',True)
out={'walls':[],'windows':[],'doors':[],'slab':None}
for t,key in [('IfcWall','walls'),('IfcWindow','windows'),('IfcDoor','doors'),('IfcSlab','slab')]:
  for e in f.by_type(t):
    sh=ifcopenshell.geom.create_shape(st,e)
    v=np.array(sh.geometry.verts).reshape(-1,3)
    fa=np.array(sh.geometry.faces).reshape(-1,3)
    d={'id':e.id(),'zmin':float(v[:,2].min()),'zmax':float(v[:,2].max()),
       'xy':v[:,:2].round(3).tolist(),'tris':fa.tolist()}
    if t in('IfcWindow','IfcDoor'): d['h']=e.OverallHeight; d['w']=e.OverallWidth
    if key=='slab': out['slab']=d
    else: out[key].append(d)
json.dump(out,open(sys.argv[2],'w'))
for k in ['walls','windows','doors']:
  for d in out[k]:
    a=np.array(d['xy']); print(k,d['id'],a.min(0).round(2),a.max(0).round(2),round(d['zmin'],2),round(d['zmax'],2))
