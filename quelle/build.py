import sys,os
d=sys.argv[1]; o=sys.argv[2]
src=open(d+'/src.html').read()
sun=open(d+'/sun.js').read().replace("if(typeof module!=='undefined') module.exports=SUN;","")
care=open(d+'/care.js').read().replace("if(typeof module!=='undefined') module.exports={CARE,CARE_DEF,careFor};","")
plan=open(d+'/plan.json').read()
app=open(d+'/app.js').read()
src=src.replace('/*__SUN__*/',sun).replace('/*__CARE__*/',care).replace('/*__PLAN__*/',plan).replace('/*__APP__*/',app)
os.makedirs(o,exist_ok=True); open(o+'/index.html','w').write(src); print(len(src))
