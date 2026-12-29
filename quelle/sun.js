// ---- Sonnenstand (NOAA-Näherung) und Lichtberechnung ----
const SUN=(()=>{
  const rad=Math.PI/180;
  // Sonnenstand für Datum (UTC) an lat/lon: {az: Grad ab Nord im Uhrzeigersinn, alt: Grad}
  function pos(date,lat,lon){
    const jd=date.getTime()/86400000+2440587.5, n=jd-2451545.0;
    const L=(280.460+0.9856474*n)%360, g=((357.528+0.9856003*n)%360)*rad;
    const lam=(L+1.915*Math.sin(g)+0.020*Math.sin(2*g))*rad, eps=(23.439-0.0000004*n)*rad;
    const ra=Math.atan2(Math.cos(eps)*Math.sin(lam),Math.cos(lam)), dec=Math.asin(Math.sin(eps)*Math.sin(lam));
    const gmst=(18.697374558+24.06570982441908*n)%24;
    const ha=((gmst*15+lon)*rad-ra);
    const la=lat*rad;
    const alt=Math.asin(Math.sin(la)*Math.sin(dec)+Math.cos(la)*Math.cos(dec)*Math.cos(ha));
    const az=Math.atan2(-Math.sin(ha),Math.tan(dec)*Math.cos(la)-Math.sin(la)*Math.cos(ha));
    return {az:((az/rad)+360)%360, alt:alt/rad};
  }
  // Richtung zur Sonne im Plan-Koordinatensystem (x rechts, y oben, z hoch). north = Peilung der +y-Achse
  function dir(s,north){
    const a=(s.az-north)*rad, c=Math.cos(s.alt*rad);
    return [Math.sin(a)*c, Math.cos(a)*c, Math.sin(s.alt*rad)];
  }
  // Öffnungen, durch die Licht in den Raum fällt
  function lights(plan,roomId){
    return plan.windows.concat(plan.doors).filter(o=>o.room===roomId && (o.kind==='fenster'||o.glass));
  }
  // Außen-Normale einer Öffnung: zeigt vom Raum weg (Raum-Mittelpunkt als Referenz)
  function outward(o,room){
    const dx=o.b[0]-o.a[0], dy=o.b[1]-o.a[1], L=Math.hypot(dx,dy);
    let nx=dy/L, ny=-dx/L;
    const c=centroid(room.poly), mx=(o.a[0]+o.b[0])/2, my=(o.a[1]+o.b[1])/2;
    if((c[0]-mx)*nx+(c[1]-my)*ny>0){nx=-nx;ny=-ny}
    return [nx,ny];
  }
  function centroid(p){let x=0,y=0;p.forEach(q=>{x+=q[0];y+=q[1]});return [x/p.length,y/p.length]}
  function inPoly(pt,p){let r=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>pt[1])!==(b[1]>pt[1])&&pt[0]<(b[0]-a[0])*(pt[1]-a[1])/(b[1]-a[1])+a[0])r=!r}return r}
  // Hindernisse: waagrecht {h:z, x0,x1,y0,y1, tr} oder senkrecht {vy:y, x0,x1,z0,z1, tr} (tr = Lichtdurchlass 0..1)
  function obst(pt,d,obs){
    let f=1;
    for(const o of obs||[]){
      let t,hx,hy,hz;
      if(o.h!=null){ if(Math.abs(d[2])<1e-6) continue; t=(o.h-pt[2])/d[2]; if(t<=0) continue;
        hx=pt[0]+d[0]*t; hy=pt[1]+d[1]*t; if(hx>=o.x0&&hx<=o.x1&&hy>=o.y0&&hy<=o.y1) f*=o.tr; }
      else if(o.vy!=null){ if(Math.abs(d[1])<1e-6) continue; t=(o.vy-pt[1])/d[1]; if(t<=0) continue;
        hx=pt[0]+d[0]*t; hz=pt[2]+d[2]*t; if(hx>=o.x0&&hx<=o.x1&&hz>=o.z0&&hz<=o.z1) f*=o.tr; }
      if(f<0.02) return 0;
    }
    return f;
  }
  // Direkte Sonne auf Punkt (x,y,z)? d = Sonnenrichtung. Liefert {id, f} (f = Anteil nach Hindernissen) oder null
  function direct(pt,d,ops,room,obs){
    if(d[2]<=0.01) return null;
    if(room.outdoor){ if(d[0]<=0.02) return null; const f=obst(pt,d,obs); return f>0?{id:'Balkon',f}:null; }
    for(const o of ops){
      const n=o._n||(o._n=outward(o,room));
      const dn=d[0]*n[0]+d[1]*n[1]; if(dn<=0.02) continue; // Sonne hinter der Wand
      const t=((o.a[0]-pt[0])*n[0]+(o.a[1]-pt[1])*n[1])/dn; if(t<=0) continue;
      const hx=pt[0]+d[0]*t, hy=pt[1]+d[1]*t, hz=pt[2]+d[2]*t;
      const ex=o.b[0]-o.a[0], ey=o.b[1]-o.a[1], L2=ex*ex+ey*ey;
      const u=((hx-o.a[0])*ex+(hy-o.a[1])*ey)/L2;
      if(u<0||u>1||hz<o.z0||hz>o.z1) continue;
      const f=obst(pt,d,obs); if(f>0) return {id:o.id,f};
    }
    return null;
  }
  // Himmelslicht-Anteil (sehr grobe Tageslichtquotient-Näherung) über Raumwinkel der Fenster
  function skyFactor(pt,ops,room){
    let f=0;
    for(const o of ops){
      const n=o._n||(o._n=outward(o,room));
      const mx=(o.a[0]+o.b[0])/2, my=(o.a[1]+o.b[1])/2, mz=(o.z0+o.z1)/2;
      const vx=mx-pt[0], vy=my-pt[1], vz=mz-pt[2], d=Math.hypot(vx,vy,vz);
      const cosW=Math.max(0,(vx*n[0]+vy*n[1])/d);
      const area=Math.hypot(o.b[0]-o.a[0],o.b[1]-o.a[1])*(o.z1-o.z0);
      const up=Math.max(0.15,(vz/d)+0.5); // höher liegende Fenster sehen mehr Himmel
      f+=area*cosW*up/(Math.PI*d*d+area);
    }
    return Math.min(1,f*0.6); // 0.6 ≈ Glas + Rahmen
  }
  // Sonnenstände eines Tages im 10-Minuten-Takt. Sie gelten für jeden Punkt, darum nur einmal rechnen (die Platzsuche prüft Hunderte Punkte)
  const DD={};
  function dayDirs(m,base){const k=[base.getTime(),m.lat,m.lon,m.north].join(); if(DD[k]) return DD[k]; const out=[];
    for(let mi=0;mi<1440;mi+=10){
      const s=pos(new Date(base.getTime()+mi*60000),m.lat,m.lon); if(s.alt<=0) continue;
      const dhi=Math.min(20000,1000+18000*Math.sin(s.alt*rad)); // diffus außen
      const dni=s.alt<3?0:100000*Math.pow(0.7,Math.pow(1/Math.sin(s.alt*rad),0.678)); // direkt
      out.push({d:dir(s,m.north),dhi,dni});
    }
    return DD[k]=out;
  }
  // Tagesauswertung für einen Punkt: Sonnenstunden und mittleres Licht (Lux) über den Tag
  function day(plan,roomId,pt,date,opt){
    const room=plan.rooms.find(r=>r.id===roomId); if(!room) return null;
    const outdoor=!!room.outdoor;
    const ops=lights(plan,roomId);
    const m=plan.meta, base=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate()));
    let sunMin=0, luxSum=0, steps=0, hits={};
    const sky=outdoor?0.5:skyFactor(pt,ops,room);
    for(const {d,dhi,dni} of dayDirs(m,base)){ steps++;
      let lux=dhi*sky, id=null;
      const h=direct(pt,d,ops,room,plan.obstacles);
      if(h){ id=h.id; lux+=h.f*(outdoor?dni*d[2]:0.7*dni*Math.max(0.25,d[2])); sunMin+=10*h.f; hits[id]=(hits[id]||0)+10; }
      luxSum+=lux;
    }
    return {sunH:sunMin/60, lux:steps?luxSum/steps:0, dayH:steps*10/60, hits};
  }
  // Sonnenrichtungen eines Monats (3 Tage im 10-Minuten-Takt), einmal berechnet für alle Felder eines Raums
  function monthDirs(plan,year,month){
    const m=plan.meta,dirs=[],days=[5,15,25];
    for(const dd of days)for(let mi=0;mi<1440;mi+=10){const s=pos(new Date(Date.UTC(year,month,dd,0,mi)),m.lat,m.lon);if(s.alt>0)dirs.push(dir(s,m.north))}
    return {dirs,h:10/60/days.length};
  }
  // Mittlere Stunden direkter Sonne pro Tag an einem Punkt (klarer Himmel)
  function monthSun(plan,room,ops,pt,md){
    let f=0;for(const d of md.dirs){const h=direct(pt,d,ops,room,plan.obstacles);if(h)f+=h.f}
    return f*md.h;
  }
  return {pos,dir,lights,direct,day,monthDirs,monthSun,skyFactor,inPoly,centroid,outward,obst,rad};
})();
if(typeof module!=='undefined') module.exports=SUN;
