const PFX='pp';
const ROOMS=PLAN.rooms, RID=Object.fromEntries(ROOMS.map(r=>[r.id,r]));
const HEIGHTS=[{z:0.3,n:'Boden'},{z:0.9,n:'Fensterbank/Tisch'},{z:1.6,n:'Regal oben'}];
const LVL=['','schattig','halbschattig','hell ohne Mittagssonne','hell mit etwas Sonne','sonnig'];

/* ---------- Anfragen begrenzen (Rate Limiting) ----------
   Jeder externe Dienst hier UND in der CSP. Bei 429/503 oder GitHub-Limit Pause, max. 3 Wiederholungen. */
const RL={'api.github.com':{max:5,per:1000},'my-api.plantnet.org':{max:2,per:3000}};
const _fetch=window.fetch.bind(window),rlQ={};let ghLimitUntil=0;
async function rlWait(h){const r=RL[h],q=rlQ[h]||(rlQ[h]=[]);
  for(;;){const now=Date.now();while(q.length&&now-q[0]>=r.per)q.shift();if(q.length<r.max){q.push(now);return}
    await new Promise(res=>setTimeout(res,r.per-(now-q[0])+5))}}
window.fetch=async function(input,init){
  let h='';try{h=new URL(typeof input==='string'?input:input.url,location.href).hostname}catch(e){}
  if(!RL[h])return _fetch(input,init);
  for(let a=0;;a++){
    await rlWait(h);const r=await _fetch(input,init);
    const gl=h==='api.github.com'&&(r.status===403||r.status===429)&&r.headers.get('x-ratelimit-remaining')==='0';
    if(gl){const rs=+r.headers.get('x-ratelimit-reset');ghLimitUntil=rs?rs*1000:Date.now()+60000}
    if((r.status===503||gl||(r.status===429&&h!=='my-api.plantnet.org'))&&a<3){
      let w=(+r.headers.get('retry-after')||0)*1000;if(gl)w=Math.max(w,ghLimitUntil-Date.now());
      if(w>20000)return r;await new Promise(res=>setTimeout(res,w||800*2**a));continue}
    return r;
  }
};
const cd={};function cooldown(k,ms){const n=Date.now();if(cd[k]&&n-cd[k]<ms){toast(`Wieder möglich in ${Math.ceil((ms-(n-cd[k]))/1000)} s`);return false}cd[k]=n;return true}

/* ---------- Helfer ---------- */
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const okImg=u=>typeof u==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(u)&&u.length<40000; // nur eigene Vorschaubilder
const LS={get(k,d){try{const v=localStorage.getItem(PFX+'.'+k);return v?JSON.parse(v):d}catch(e){return d}},
          set(k,v){try{localStorage.setItem(PFX+'.'+k,JSON.stringify(v))}catch(e){toast('Speicher voll – Sicherung empfohlen')}},
          del(k){try{localStorage.removeItem(PFX+'.'+k)}catch(e){}}};
const num=(v,min,max,dp=2)=>{v=+v;if(!Number.isFinite(v))return min;v=Math.min(max,Math.max(min,v));const f=10**dp;return Math.round(v*f)/f};
const int=(v,min,max)=>num(v,min,max,0);
const str=(v,max)=>typeof v==='string'?v.slice(0,max):'';
const okDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)?s:'';
const normS=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ß/g,'ss').trim();
const dFmt=new Intl.DateTimeFormat('de-DE',{weekday:'short',day:'numeric',month:'short'});
const pad=n=>String(n).padStart(2,'0');
const isoDay=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const today=()=>isoDay(new Date());
const parseDay=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const addDays=(s,n)=>{const d=parseDay(s);d.setDate(d.getDate()+n);return isoDay(d)};
const diffDays=(a,b)=>Math.round((parseDay(a)-parseDay(b))/86400000);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const RM=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
function haptic(ms){try{navigator.vibrate&&navigator.vibrate(ms||10)}catch(e){}}
let tt;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),3200)}
function toastAct(m,label,fn,ms){const t=$('#toast');t.textContent=m;const b=document.createElement('button');b.className='ta';b.textContent=label;
  b.onclick=()=>{t.classList.remove('on');clearTimeout(tt);fn()};t.appendChild(b);t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),ms||7000)}
function holdBtn(el,label,action){
  let t=null;const cancel=()=>{clearTimeout(t);t=null;el.classList.remove('ing')};
  el.addEventListener('pointerdown',e=>{e.preventDefault();el.classList.add('ing');t=setTimeout(()=>{el.classList.remove('ing');t=null;haptic(20);action()},1000)});
  ['pointerup','pointerleave','pointercancel'].forEach(ev=>el.addEventListener(ev,()=>{if(t){cancel();toast(label)}}));
  el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();action()}});
  el.addEventListener('contextmenu',e=>e.preventDefault());
}
const ICON={leaf:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21v-8"/><path d="M12 13c0-4 3-7 8-7 0 4-3 7-8 7z"/><path d="M12 15c0-3-2.5-5.5-7-5.5 0 3 2.5 5.5 7 5.5z"/></svg>',
  check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  cam:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>'};

/* ---------- Daten bereinigen: ALLES von außen läuft hier durch ---------- */
const LV=v=>int(v,1,5);
function cleanP(x){
  if(!x||typeof x!=='object')return null;
  const room=RID[x.room]?x.room:'';
  const l=Array.isArray(x.l)?x.l:[2,4], w=Array.isArray(x.w)?x.w:[7,12];
  const p={n:str(x.n,60)||'Pflanze',sci:str(x.sci,100),gen:str(x.gen,60),fam:str(x.fam,60),room,
    x:num(x.x,-20,20),y:num(x.y,-20,20),h:int(x.h,0,2),l:[LV(l[0]),LV(l[1])],w:[int(w[0],1,60),int(w[1],1,90)],
    t:str(x.t,300),note:str(x.note,300),last:okDate(x.last),add:okDate(x.add),img:okImg(x.img)?x.img:'',
    ok:['ok','dunkel','hell'].includes(x.ok)?x.ok:'',sunH:num(x.sunH,0,24,1),lux:int(x.lux,0,200000)};
  if(p.l[0]>p.l[1])p.l=[p.l[1],p.l[0]];
  return p;
}
const okEndpoint=u=>typeof u==='string'&&u.length<800&&/^https:\/\/[a-z0-9.-]+\.(push\.apple\.com|googleapis\.com|mozilla\.com|windows\.com|mozaws\.net)\//i.test(u);
const okB64u=(s,min,max)=>typeof s==='string'&&s.length>=min&&s.length<=max&&/^[A-Za-z0-9_\-=]+$/.test(s);
function cleanPush(x){
  const o={sub:null,pub:'',subPub:'',hour:9};if(!x||typeof x!=='object')return o;
  if(x.sub&&okEndpoint(x.sub.endpoint)&&x.sub.keys&&okB64u(x.sub.keys.p256dh,40,200)&&okB64u(x.sub.keys.auth,8,60))
    o.sub={endpoint:x.sub.endpoint,keys:{p256dh:x.sub.keys.p256dh,auth:x.sub.keys.auth}};
  if(okB64u(x.pub,80,100))o.pub=x.pub;
  if(okB64u(x.subPub,80,100))o.subPub=x.subPub;
  o.hour=int(x.hour??9,5,22);
  return o;
}
function cleanS(s){
  const o={v:1,plants:{},push:cleanPush(null)};if(!s||typeof s!=='object')return o;
  const it=s.plants&&typeof s.plants==='object'?s.plants:{};
  for(const id of Object.keys(it).slice(0,500)){if(!/^[a-z0-9]{6,24}$/.test(id))continue;const p=cleanP(it[id]);if(p)o.plants[id]=p}
  o.push=cleanPush(s.push);
  return o;
}

/* ---------- Zustand ---------- */
let S=cleanS(LS.get('state',{}));
let CFG=LS.get('cfg',{}); // {user,repo,tok,pnKey} – Schlüssel nur lokal, nie in Sicherung/Sync
let dirty=new Set(LS.get('dirty',[]));
let sha=null;
function saveLocal(){LS.set('state',S);LS.set('dirty',[...dirty])}
function change(key){dirty.add(key);saveLocal();renderAll();schedulePush()}

/* ---------- Gießlogik (identisch im GitHub-Job send.mjs) ---------- */
const summer=d=>{const m=(d||new Date()).getMonth()+1;return m>=4&&m<=9};
function interval(p){let i=summer()?p.w[0]:p.w[1];if(p.ok==='hell')i*=.85;else if(p.ok==='dunkel')i*=1.15;return Math.max(1,Math.round(i))}
function nextDay(p){return p.last?addDays(p.last,interval(p)):today()}
function dueIn(p){return diffDays(nextDay(p),today())}
const isDue=p=>dueIn(p)<=0;
function dueTxt(p){const d=dueIn(p);return d<0?`seit ${-d} ${-d===1?'Tag':'Tagen'} fällig`:d===0?'heute gießen':d===1?'morgen':`in ${d} Tagen`}

/* ---------- Sync über GitHub (privates Daten-Repo, Zweig "sync", Datei state.json) ---------- */
const BR='sync';
const okUser=u=>/^[a-z0-9](?:[a-z0-9-]{0,38})$/i.test(u||''),okRepo=r=>/^[\w.-]{1,100}$/.test(r||''),okTok=t=>/^(github_pat_|ghp_)[A-Za-z0-9_]{20,250}$/.test(t||'');
const connected=()=>okUser(CFG.user)&&okRepo(CFG.repo)&&okTok(CFG.tok);
let syncState={cls:'',txt:'Nur lokal'};
function syncUI(cls,txt){syncState={cls,txt};const e=$('#oSync');if(e){e.className='sync '+(cls||'');e.lastElementChild.textContent=txt}}
function ghErr(s){return s===401?'Schlüssel ungültig oder abgelaufen':s===403?'Keine Berechtigung (Contents: Read and write?)':s===404?'Repository nicht gefunden':'GitHub-Fehler '+s}
async function gh(path,opt={}){
  const r=await fetch(`https://api.github.com/repos/${CFG.user}/${CFG.repo}${path}`,{cache:'no-store',...opt,headers:{Authorization:'Bearer '+CFG.tok,Accept:'application/vnd.github+json',...(opt.headers||{})}});
  let j=null;try{j=await r.json()}catch(e){}return{ok:r.ok,status:r.status,j};
}
const b64e=s=>btoa(unescape(encodeURIComponent(s))),b64d=s=>decodeURIComponent(escape(atob(s.replace(/\n/g,''))));
async function ensureBranch(){
  const b=await gh('/branches/'+BR);if(b.ok)return;
  const repo=await gh('');if(!repo.ok)throw Object.assign(new Error(ghErr(repo.status)),{status:repo.status});
  const ref=await gh('/git/ref/heads/'+repo.j.default_branch);
  if(!ref.ok)throw Object.assign(new Error('Repository ist leer – bitte mit README anlegen'),{status:ref.status});
  await gh('/git/refs',{method:'POST',body:JSON.stringify({ref:'refs/heads/'+BR,sha:ref.j.object.sha})});
}
async function readFile(n){const r=await gh(`/contents/${n}?ref=${BR}`);if(r.status===404)return null;if(!r.ok)throw Object.assign(new Error(ghErr(r.status)),{status:r.status});return{sha:r.j.sha,data:JSON.parse(b64d(r.j.content))}}
async function writeFile(n,data,prev,msg){const r=await gh(`/contents/${n}`,{method:'PUT',body:JSON.stringify({message:msg,branch:BR,content:b64e(JSON.stringify(data)),...(prev?{sha:prev}:{})})});if(r.ok)return r.j.content.sha;throw Object.assign(new Error(ghErr(r.status)),{status:r.status})}
function merge(remote){
  const m=cleanS(remote);
  for(const k of dirty){
    if(k==='push')m.push=S.push;
    else if(k.startsWith('p:')){const id=k.slice(2);if(S.plants[id])m.plants[id]=S.plants[id];else delete m.plants[id]}
  }
  S=m;
}
let pushT=null,pushing=false,again=false;
function schedulePush(){if(!connected()){syncUI('','Nur lokal');return}syncUI('busy','Ungespeichert …');clearTimeout(pushT);pushT=setTimeout(pushState,1500)}
async function pullState(){
  if(!connected())return;syncUI('busy','Lade …');
  try{await ensureBranch();const f=await readFile('state.json');
    if(f){sha=f.sha;merge(f.data);saveLocal();renderAll()}else{Object.keys(S.plants).forEach(id=>dirty.add('p:'+id));dirty.add('push')}
    if(dirty.size)await pushState();else syncUI('ok','Synchronisiert');
  }catch(e){syncUI('err',e.message)}
}
async function pushState(){
  if(!connected())return;if(pushing){again=true;return}
  pushing=true;const sending=new Set(dirty);dirty.clear();saveLocal();syncUI('busy','Speichere …');
  try{
    for(let t=0;t<3;t++){
      try{sha=await writeFile('state.json',{...S,at:new Date().toISOString()},sha,'Pflanzen aktualisiert');syncUI('ok','Synchronisiert');break}
      catch(e){if(e.status!==409&&e.status!==422||t===2)throw e;
        sending.forEach(k=>dirty.add(k));const f=await readFile('state.json');sha=f?f.sha:null;if(f){merge(f.data);renderAll()}
        dirty.forEach(k=>sending.add(k));dirty.clear()}
    }
  }catch(e){sending.forEach(k=>dirty.add(k));saveLocal();syncUI('err','Nicht gespeichert – '+e.message)}
  finally{pushing=false;if(again){again=false;pushState()}}
}

/* ---------- Licht: Bewertung eines Platzes ---------- */
const DAYS={equi:()=>new Date(Date.UTC(new Date().getFullYear(),2,20)),summer:()=>new Date(Date.UTC(new Date().getFullYear(),5,21)),winter:()=>new Date(Date.UTC(new Date().getFullYear(),11,21))};
function spotLevel(r){if(!r)return 1;if(r.sunH>=4&&r.lux>=8000)return 5;if(r.sunH>=1.5||r.lux>=5000)return 4;if(r.lux>=2500)return 3;if(r.lux>=1000)return 2;return 1}
function assess(room,x,y,h,l){
  const pt=[x,y,HEIGHTS[h].z];
  const eq=SUN.day(PLAN,room,pt,DAYS.equi()),su=SUN.day(PLAN,room,pt,DAYS.summer()),wi=SUN.day(PLAN,room,pt,DAYS.winter());
  const lv=spotLevel(eq),lvS=spotLevel(su),lvW=spotLevel(wi);
  let ok='ok';if(lv<l[0])ok='dunkel';else if(lv>l[1]||(l[1]<=3&&su.sunH>3))ok='hell';
  return {ok,lv,lvS,lvW,eq,su,wi,winterLow:lvW<l[0]-1};
}
function verdictText(a,p){
  const L=x=>LVL[x],like=`${p.n} mag es ${L(p.l[0])}${p.l[1]!==p.l[0]?' bis '+L(p.l[1]):''}.`;
  if(a.ok==='hell'&&a.lv<=p.l[1])return `Im Sommer ${a.su.sunH.toFixed(1).replace('.',',')} h direkte Sonne, das ist zu viel. ${like}`;
  return `Der Platz ist ${L(a.lv)}. ${like}`;
}
// Besseren Platz suchen (in Häppchen, damit die Oberfläche flüssig bleibt)
async function findBetter(p,h,cur){
  const outdoorOk=summer();
  const cands=[];
  for(const r of ROOMS){if(r.outdoor&&!outdoorOk)continue;if(!r.outdoor&&!SUN.lights(PLAN,r.id).length)continue;
    const xs=r.poly.map(q=>q[0]),ys=r.poly.map(q=>q[1]);
    for(let x=Math.min(...xs)+.25;x<Math.max(...xs)-.2;x+=.35)for(let y=Math.min(...ys)+.25;y<Math.max(...ys)-.2;y+=.35){
      if(![[0,0],[.22,0],[-.22,0],[0,.22],[0,-.22]].every(o=>SUN.inPoly([x+o[0],y+o[1]],r.poly)))continue;cands.push([r.id,x,y])}}
  let best=null,i=0;
  for(const c of cands){
    const a=assess(c[0],c[1],c[2],h,p.l);
    const mid=(p.l[0]+p.l[1])/2,score=(a.ok==='ok'?0:10)+Math.abs(a.lv-mid)+(a.winterLow?2:0)+(c[0]===cur.room?0:.6)+Math.hypot(c[1]-cur.x,c[2]-cur.y)*.04;
    if(!best||score<best.score)best={room:c[0],x:c[1],y:c[2],a,score};
    if(++i%40===0)await new Promise(r=>setTimeout(r,0));
  }
  return best&&best.a.ok==='ok'?best:null;
}

/* ---------- Zeichnen: gemeinsame Helfer ---------- */
function fitCanvas(cv){const r=cv.getBoundingClientRect(),dpr=Math.min(3,devicePixelRatio||1);
  if(cv.width!==Math.round(r.width*dpr)||cv.height!==Math.round(r.height*dpr)){cv.width=Math.round(r.width*dpr);cv.height=Math.round(r.height*dpr)}
  const c=cv.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);return {c,w:r.width,h:r.height}}
// Ansicht: Plan → Bildschirm. Im Hochformat um 90° gedreht (Balkon/Osten oben), damit die Wohnung größer ist.
const ROT=()=>innerHeight>innerWidth*1.05;
function makeView(b,w,h,padPx,rot){const bw=b[2]-b[0],bh=b[3]-b[1];
  const s=rot?Math.min((w-2*padPx)/bh,(h-2*padPx)/bw):Math.min((w-2*padPx)/bw,(h-2*padPx)/bh);
  let ox,oy;
  if(rot){ox=(w-bh*s)/2+b[3]*s;oy=(h-bw*s)/2+b[2]*s}else{ox=(w-bw*s)/2-b[0]*s;oy=(h-bh*s)/2+b[3]*s}
  const P=rot?(x,y)=>[ox-y*s,oy-x*s]:(x,y)=>[ox+x*s,oy-y*s];
  const D=rot?(dx,dy)=>[-dy,-dx]:(dx,dy)=>[dx,-dy]; // Richtung Plan → Bildschirm
  const inv=rot?(sx,sy)=>[(oy-sy)/s,(ox-sx)/s]:(sx,sy)=>[(sx-ox)/s,(oy-sy)/s];
  return {s,P,D,inv,rot}}
function polyPath(c,v,p){c.beginPath();p.forEach((q,i)=>{const [X,Y]=v.P(q[0],q[1]);i?c.lineTo(X,Y):c.moveTo(X,Y)});c.closePath()}
function rectPath(c,v,x0,y0,x1,y1){polyPath(c,v,[[x0,y0],[x1,y0],[x1,y1],[x0,y1]])}
function line(c,v,a,b){const A=v.P(a[0],a[1]),B=v.P(b[0],b[1]);c.beginPath();c.moveTo(A[0],A[1]);c.lineTo(B[0],B[1]);c.stroke()}
function cellFill(c,v,x,y,cs){const A=v.P(x,y),B=v.P(x+cs,y+cs);c.fillRect(Math.min(A[0],B[0]),Math.min(A[1],B[1]),Math.abs(B[0]-A[0])+.6,Math.abs(B[1]-A[1])+.6)}
function bboxOf(pts){const xs=pts.map(q=>q[0]),ys=pts.map(q=>q[1]);return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]}
const FLAT_B=(()=>{const all=ROOMS.flatMap(r=>r.poly);PLAN.walls.forEach(w=>{all.push([w[0],w[1]],[w[2],w[3]])});return bboxOf(all)})();
function drawStructure(c,v,opt){
  if(!(opt&&opt.noFill))for(const r of ROOMS){polyPath(c,v,r.poly);c.fillStyle=r.outdoor?'#101a12':(opt&&opt.room===r.id?'#1a1e28':'#141720');c.fill();
    if(r.outdoor){c.save();c.clip();c.strokeStyle='#1c2a1f';c.lineWidth=1;const b=bboxOf(r.poly);for(let k=-40;k<40;k++)line(c,v,[b[0]+k*.25,b[1]],[b[0]+k*.25+12,b[1]+12]);c.restore()}}
  for(const o of PLAN.obstacles||[]){c.setLineDash([4,4]);c.strokeStyle='#5a6070';c.lineWidth=1;
    if(o.h!=null){rectPath(c,v,o.x0,o.y0,o.x1,o.y1);c.stroke()}else{c.lineWidth=3;line(c,v,[o.x0,o.vy],[o.x1,o.vy])}
    c.setLineDash([])}
  c.fillStyle='#3a3f4b';for(const w of PLAN.walls){rectPath(c,v,w[0],w[1],w[2],w[3]);c.fill()}
  for(const d of PLAN.doors){const gl=d.glass||d.drawGlass;c.strokeStyle=gl?'#6db7ff':'#0b0c10';c.lineWidth=Math.max(3,.14*v.s);line(c,v,d.a,d.b);
    if(!gl){c.strokeStyle='#8a6a3a';c.lineWidth=1.5;line(c,v,d.a,d.b)}}
  c.strokeStyle='#6db7ff';c.lineWidth=Math.max(3,.1*v.s);c.lineCap='butt';
  for(const f of PLAN.windows)line(c,v,f.a,f.b);
}
function drawNorth(c,v,x,y){const a=-PLAN.meta.north*Math.PI/180,nv=v.D(Math.sin(a),Math.cos(a)),ang=Math.atan2(nv[0],-nv[1]);
  c.save();c.translate(x,y);c.rotate(ang);
  c.fillStyle='#1a1d26';c.beginPath();c.arc(0,0,17,0,7);c.fill();c.fillStyle='#e5484d';c.beginPath();c.moveTo(0,-12);c.lineTo(5,2);c.lineTo(-5,2);c.fill();
  c.fillStyle='#9aa1ad';c.beginPath();c.moveTo(0,12);c.lineTo(5,2);c.lineTo(-5,2);c.fill();
  c.rotate(-ang);c.fillStyle='#eef0f4';c.font='700 10px Rubik,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('N',nv[0]*26,nv[1]*26);c.restore()}
function plantDot(c,v,p,sel){const [X,Y]=v.P(p.x,p.y),r=sel?11:9;
  if(isDue(p)){c.strokeStyle='#4aa3ff';c.lineWidth=3;c.beginPath();c.arc(X,Y,r+4,0,7);c.stroke()}
  c.fillStyle=p.ok&&p.ok!=='ok'?'#ff7a66':'#5fd38d';c.beginPath();c.arc(X,Y,r,0,7);c.fill();
  c.strokeStyle='#06170d';c.lineWidth=1.6;c.beginPath();c.moveTo(X,Y+5);c.lineTo(X,Y-1);c.moveTo(X,Y);c.quadraticCurveTo(X+1,Y-6,X+6,Y-6);c.quadraticCurveTo(X+5,Y-1,X,Y);c.stroke()}

/* ---------- Wohnung (Draufsicht gesamt) ---------- */
let flatV=null;
function drawFlat(){
  const cv=$('#flat');const {c,w,h}=fitCanvas(cv);c.clearRect(0,0,w,h);if(w<10||h<10)return;
  const v=flatV=makeView(FLAT_B,w,h,20,ROT());drawStructure(c,v);
  c.textAlign='center';c.textBaseline='middle';
  c.textAlign='left';c.textBaseline='top';
  for(const r of ROOMS){const L=r.lab,sp=(L?[[L[0],L[1]],[L[2],L[1]],[L[2],L[3]],[L[0],L[3]]]:r.poly).map(q=>v.P(q[0],q[1])),b=bboxOf(sp),bw=b[2]-b[0]-12;
    let fs=13;c.font=`500 ${fs}px Rubik,sans-serif`;while(c.measureText(r.name).width>bw&&fs>8){fs--;c.font=`500 ${fs}px Rubik,sans-serif`}
    if(c.measureText(r.name).width>bw){ // schmaler Raum: senkrecht beschriften
      const bh=b[3]-b[1]-12;fs=12;c.font=`500 ${fs}px Rubik,sans-serif`;if(c.measureText(r.name).width>bh||bw<10)continue;
      c.save();c.translate(b[0]+(b[2]-b[0])/2-fs/2,b[3]-8);c.rotate(-Math.PI/2);c.fillStyle='#c6cad3';c.fillText(r.name,0,0);c.restore();continue}
    // Beschriftung oben links im Raum (bei L-Form im ersten Punkt, der im Raum liegt)
    c.fillStyle='#c6cad3';c.fillText(r.name,b[0]+7,b[1]+(r.outdoor?6:8))}
  Object.values(S.plants).forEach(p=>{if(p.room)plantDot(c,v,p)});
  drawNorth(c,v,w-28,30);
}
function tapFlat(e){
  const r=$('#flat').getBoundingClientRect(),sx=e.clientX-r.left,sy=e.clientY-r.top;if(!flatV)return;
  let hit=null,bd=22;for(const [id,p] of Object.entries(S.plants)){if(!p.room)continue;const [X,Y]=flatV.P(p.x,p.y);const d=Math.hypot(X-sx,Y-sy);if(d<bd){bd=d;hit=id}}
  if(hit){openCard(hit,null,{x:e.clientX,y:e.clientY});return}
  const [x,y]=flatV.inv(sx,sy);const room=ROOMS.find(q=>SUN.inPoly([x,y],q.poly));
  if(room){setOrigin(e.clientX,e.clientY);openRoom(room.id,{})}
}

/* ---------- Raum mit Sonnensimulation ---------- */
const RS={room:null,dmode:'today',min:720,play:null,heat:false,heatCache:{},place:null,mark:null,sugg:null,onPlace:null};
function simDate(){const n=new Date(),y=n.getFullYear();const d=RS.dmode==='summer'?new Date(y,5,21):RS.dmode==='winter'?new Date(y,11,21):new Date(y,n.getMonth(),n.getDate());
  d.setHours(0,RS.min,0,0);return d}
function roomBox(r){const b=bboxOf(r.poly);const m=r.outdoor?.3:.55;return [b[0]-m,b[1]-m,b[2]+m,b[3]+m]}
let roomV=null;
function drawRoom(){
  const r=RID[RS.room];if(!r)return;const cv=$('#rcv');const {c,w,h}=fitCanvas(cv);c.clearRect(0,0,w,h);if(w<10||h<10)return;
  const v=roomV=makeView(roomBox(r),w,h,30,ROT());
  c.save();c.globalAlpha=.35;drawStructure(c,v,{room:r.id});c.restore();
  polyPath(c,v,r.poly);c.fillStyle='#1a1e28';c.fill();
  const t=simDate(),s=SUN.pos(t,PLAN.meta.lat,PLAN.meta.lon),d=SUN.dir(s,PLAN.meta.north),ops=SUN.lights(PLAN,r.id);
  const z=RS.place?HEIGHTS[RS.place.h].z:.05;
  c.save();polyPath(c,v,r.poly);c.clip();
  if(RS.heat){ // Sonnenstunden-Karte
    const key=r.id+RS.dmode+z,cell=.25;let hm=RS.heatCache[key];
    if(!hm){hm=[];const b=bboxOf(r.poly),day=new Date(Date.UTC(t.getFullYear(),t.getMonth(),t.getDate()));
      for(let x=b[0];x<b[2];x+=cell)for(let y=b[1];y<b[3];y+=cell){const pt=[x+cell/2,y+cell/2,z];if(!SUN.inPoly(pt,r.poly))continue;const a=SUN.day(PLAN,r.id,pt,day);hm.push([x,y,a.sunH])}
      RS.heatCache[key]=hm}
    for(const [x,y,sh] of hm){const k=Math.min(1,sh/6);c.fillStyle=`rgba(${Math.round(40+215*k)},${Math.round(50+157*k)},${Math.round(80-6*k)},${.25+.55*k})`;cellFill(c,v,x,y,cell)}
  }else if(s.alt>0){ // Sonnenflecken
    const b=bboxOf(r.poly),cell=Math.max(.04,4/v.s);
    for(let x=b[0];x<b[2];x+=cell)for(let y=b[1];y<b[3];y+=cell){const pt=[x+cell/2,y+cell/2,z];const hit=SUN.direct(pt,d,ops,r,PLAN.obstacles);
      if(hit){c.fillStyle=`rgba(255,207,74,${.18+.5*hit.f*Math.min(1,s.alt/25+.3)})`;cellFill(c,v,x,y,cell)}}
  }
  c.restore();
  drawStructure(c,v,{room:r.id,noFill:true});
  // Sonne am Rand in ihrer Richtung + Strahlen zu beleuchteten Öffnungen
  const sd=v.D(d[0],d[1]),L=Math.hypot(sd[0],sd[1])||1,cx=w/2,cy=h/2,R=Math.min(w,h)/2-20,sx=cx+sd[0]/L*R,sy=cy+sd[1]/L*R;
  if(s.alt>0){
    for(const o of r.outdoor?[]:ops){const n=SUN.outward(o,r);if(d[0]*n[0]+d[1]*n[1]<=.02)continue;const [mx,my]=v.P((o.a[0]+o.b[0])/2,(o.a[1]+o.b[1])/2);
      c.strokeStyle='#ffcf4a55';c.lineWidth=2;c.setLineDash([5,6]);c.beginPath();c.moveTo(sx,sy);c.lineTo(mx,my);c.stroke();c.setLineDash([])}
    const g=c.createRadialGradient(sx,sy,2,sx,sy,26);g.addColorStop(0,'#fff3c4');g.addColorStop(.35,'#ffcf4a');g.addColorStop(1,'#ffcf4a00');c.fillStyle=g;c.beginPath();c.arc(sx,sy,26,0,7);c.fill();
  }else{c.fillStyle='#3a3f4b';c.beginPath();c.arc(sx,sy,9,0,7);c.fill()}
  Object.entries(S.plants).forEach(([id,p])=>{if(p.room===r.id&&!(RS.place&&RS.place.id===id))plantDot(c,v,p)});
  if(RS.sugg&&RS.sugg.room===r.id){const [X,Y]=v.P(RS.sugg.x,RS.sugg.y);c.strokeStyle='#5fd38d';c.lineWidth=2;c.setLineDash([4,4]);c.beginPath();c.arc(X,Y,16,0,7);c.stroke();c.setLineDash([]);c.fillStyle='#5fd38d';c.font='700 11px Rubik,sans-serif';c.textAlign='center';c.fillText('Vorschlag',X,Y-22)}
  if(RS.mark){const [X,Y]=v.P(RS.mark.x,RS.mark.y);c.fillStyle='#5fd38d';c.beginPath();c.arc(X,Y,12,0,7);c.fill();c.strokeStyle='#fff';c.lineWidth=2;c.stroke()}
  drawNorth(c,v,w-30,82);
  const hh=pad(Math.floor(RS.min/60))+':'+pad(RS.min%60);$('#tTxt').textContent=hh;
  $('#sInfo').textContent=RS.heat?'Sonnenstunden am ganzen Tag (hell = viel Sonne)':s.alt>0?`Sonne ${Math.round(s.alt)}° hoch aus ${compass(s.az)}`:'Sonne unter dem Horizont';
}
function compass(az){return ['Norden','Nordosten','Osten','Südosten','Süden','Südwesten','Westen','Nordwesten'][Math.round(az/45)%8]}
function setDMode(m){RS.dmode=m;document.querySelectorAll('#dSeg button').forEach(b=>b.classList.toggle('on',b.dataset.d===m));drawRoom()}
function openRoom(id,opt){
  RS.room=id;RS.heat=false;RS.sugg=opt.sugg||null;RS.place=opt.place||null;RS.mark=opt.mark||null;RS.onPlace=opt.onPlace||null;
  const n=new Date();RS.min=opt.place?720:Math.min(1320,Math.max(240,n.getHours()*60+n.getMinutes()));$('#tRange').value=RS.min;
  $('#rT').textContent=RID[id].name;$('#heatBtn').setAttribute('aria-pressed','false');$('#verdictBox').innerHTML=opt.verdict||'';
  $('#hSeg').hidden=!RS.place;$('#placeHint').hidden=!RS.place;$('#roomFoot').hidden=!RS.place;
  if(RS.place){document.querySelectorAll('#hSeg button').forEach(b=>b.classList.toggle('on',+b.dataset.h===RS.place.h))}
  setDMode(opt.dmode||'today');showLayer('room');requestAnimationFrame(drawRoom);
}
function stopPlay(){if(RS.play){clearInterval(RS.play);RS.play=null;$('#play').innerHTML='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5v14l12-7z"/></svg>'}}
function startPlay(){stopPlay();RS.heat=false;$('#heatBtn').setAttribute('aria-pressed','false');
  const t=simDate();
  // Start bei Sonnenaufgang
  const sr=sunrise(t);RS.min=Math.max(240,sr-10);
  $('#play').innerHTML='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';
  RS.play=setInterval(()=>{RS.min+=10;if(RS.min>1320||RS.min>sunset(t)+10){stopPlay();return}$('#tRange').value=RS.min;drawRoom()},90);
}
function sunrise(t){for(let m=0;m<1440;m+=5){const d=new Date(t);d.setHours(0,m,0,0);if(SUN.pos(d,PLAN.meta.lat,PLAN.meta.lon).alt>0)return m}return 360}
function sunset(t){for(let m=1435;m>0;m-=5){const d=new Date(t);d.setHours(0,m,0,0);if(SUN.pos(d,PLAN.meta.lat,PLAN.meta.lon).alt>0)return m}return 1200}
function tapRoom(e){
  if(!RS.place||!roomV)return;if(RS.play)stopPlay();const r=$('#rcv').getBoundingClientRect();const [x,y]=roomV.inv(e.clientX-r.left,e.clientY-r.top);
  const room=RID[RS.room];if(!SUN.inPoly([x,y],room.poly)){toast('Bitte innerhalb des Raums tippen');return}
  RS.mark={x:num(x,-20,20),y:num(y,-20,20)};haptic(8);$('#hSeg').hidden=false;$('#rfMain').disabled=false;$('#placeHint').textContent='Platz gesetzt – antippen zum Verschieben';$('#rfMain').textContent='Standort prüfen';$('#rfMain').dataset.mode='check';$('#rfMain').classList.add('acc');$('#verdictBox').innerHTML='';drawRoom();
}

/* ---------- Ebenen-Stapel ---------- */
const STACK=[];let lastO={x:innerWidth/2,y:innerHeight};
function setOrigin(x,y){lastO={x,y}}
const scrollMem={};
function showLayer(name){
  const el=$('#L-'+name);if(!el)return;
  if(STACK.includes(name)){STACK.splice(STACK.indexOf(name),1)}
  STACK.push(name);
  STACK.forEach((n,i)=>{$('#L-'+n).style.zIndex=30+i});
  if(el.hidden){const hdr=$('#hdr').getBoundingClientRect().height;el.style.setProperty('--ox',lastO.x+'px');el.style.setProperty('--oy',(lastO.y-hdr)+'px');
    el.classList.add('enter');el.hidden=false;requestAnimationFrame(()=>requestAnimationFrame(()=>el.classList.remove('enter')));
    const lb=el.querySelector('.lb');if(lb&&scrollMem[name])lb.scrollTop=scrollMem[name]}
  tabState();
}
function hideLayer(name){const el=$('#L-'+name);if(!el||el.hidden)return;const lb=el.querySelector('.lb');if(lb)scrollMem[name]=lb.scrollTop;
  el.hidden=true;const i=STACK.indexOf(name);if(i>=0)STACK.splice(i,1);if(name==='room'){stopPlay();RS.place=null;RS.mark=null;RS.sugg=null}tabState()}
function topLayer(){if(!$('#flip').hidden)return 'card';return STACK[STACK.length-1]||null}
function goBack(){const t=topLayer();
  if(t==='card'){if($('#flip').classList.contains('turned'))$('#flip').classList.remove('turned');else closeCard()}
  else if(t==='scan'){if(SC.step>1&&SC.step<5&&!SC.edit){SC.step--;renderScan()}else hideLayer('scan')}
  else if(t)hideLayer(t);
}
function closeAllLayers(){if(!$('#flip').hidden)closeCard();[...STACK].forEach(hideLayer)}
let tbLast=null;
function tabGlide(){
  const on=document.querySelector('.tabbar .tb.on:not(.tbscan)'),ind=document.querySelector('.tabbar .tbi');if(!ind)return;
  if(!on){ind.style.opacity='0';return}
  const bar=on.parentNode.getBoundingClientRect(),r=on.getBoundingClientRect(),l=r.left-bar.left+r.width*.3,rr=bar.right-r.right+r.width*.3;
  ind.classList.toggle('to-r',tbLast!=null&&l>tbLast);ind.classList.toggle('to-l',tbLast!=null&&l<tbLast);
  ind.style.opacity='1';ind.style.setProperty('--l',l+'px');ind.style.setProperty('--r',rr+'px');tbLast=l;
}
function tabState(){const base=STACK.filter(n=>['list','water','opts','scan'].includes(n)).pop()||null;
  const m={tHome:!base,tList:base==='list',tWater:base==='water',tOpts:base==='opts',tScan:base==='scan'};
  for(const [id,on] of Object.entries(m))$('#'+id).classList.toggle('on',on);tabGlide()}
function tabTo(name,btn){
  if(btn){const r=btn.getBoundingClientRect();setOrigin(r.left+r.width/2,r.top)}
  const t=topLayer();
  if(name==='home'){if(t)goBack();else{}return}
  if(t===name){goBack();return}           // erneut tippen = eine Stufe zurück
  closeAllLayers();
  if(name==='list'){renderList();showLayer('list')}
  else if(name==='water'){renderWater();showLayer('water')}
  else if(name==='opts'){renderOpts();showLayer('opts')}
  else if(name==='scan'){startScan()}
}

/* ---------- Kopf ---------- */
let LVF='all';
function renderHead(){
  const ps=Object.values(S.plants),tot=ps.length,due=ps.filter(isDue).length,bad=ps.filter(p=>p.ok&&p.ok!=='ok').length,fine=tot-due;
  const pct=tot?Math.round(fine/tot*100):0;
  $('#cnt').textContent=fine;$('#tot').textContent=tot;$('#pct').textContent=tot?pct+' %':'–';
  $('#pgDark').innerHTML=$('#pg .pgt').innerHTML;$('#pg').style.setProperty('--p',pct+'%');$('#pg').classList.toggle('full',tot>0&&fine===tot);$('#pg').setAttribute('aria-valuenow',pct);
  $('#kAll').textContent=tot;$('#kDue').textContent=due;$('#kDue').className=due?'due':'';$('#kBad').textContent=bad;$('#kBad').className=bad?'warn':'';
  document.querySelectorAll('.money button').forEach(b=>b.classList.toggle('on',STACK.includes('list')&&b.dataset.lv===LVF));
  $('#empty').hidden=tot>0;
}

/* ---------- Liste ---------- */
function thumbHTML(p){return p.img?`<img class="thumb" src="${p.img}" alt="">`:`<span class="thumb">${ICON.leaf}</span>`}
function badgeHTML(p){return p.ok==='ok'?'<span class="badge b-ok">Standort passt</span>':p.ok==='dunkel'?'<span class="badge b-bad">zu dunkel</span>':p.ok==='hell'?'<span class="badge b-bad">zu viel Sonne</span>':'<span class="badge b-n">nicht geprüft</span>'}
function renderList(){
  const q=normS($('#q').value),sort=$('#sort').value;
  let ids=Object.keys(S.plants).filter(id=>{const p=S.plants[id];
    if(LVF==='due'&&!isDue(p))return false;if(LVF==='bad'&&!(p.ok&&p.ok!=='ok'))return false;
    return !q||normS(p.n+' '+p.sci+' '+(RID[p.room]?RID[p.room].name:'')).includes(q)});
  ids.sort((a,b)=>{const A=S.plants[a],B=S.plants[b];return sort==='name'?A.n.localeCompare(B.n,'de'):sort==='room'?(A.room+A.n).localeCompare(B.room+B.n,'de'):dueIn(A)-dueIn(B)});
  const lbl={all:'Alle Pflanzen',due:'Heute zu gießen',bad:'Standort ungünstig'}[LVF];
  $('#lvSum').textContent=`${lbl}: ${ids.length}`+(LVF!=='all'?' · Filter über die Kacheln oben ändern':'');
  $('#lvList').innerHTML=ids.length?ids.map(id=>{const p=S.plants[id];return `<div class="li" data-id="${id}">${thumbHTML(p)}<button class="t" data-open="${id}"><b>${esc(p.n)}</b><span>${esc(RID[p.room]?RID[p.room].name:'ohne Platz')} · ${badgeHTML(p)}</span></button><span class="p" style="color:${isDue(p)?'#9fd0ff':'var(--mute)'}">${esc(dueTxt(p))}</span></div>`}).join('')
    :`<div class="empty"><b>${Object.keys(S.plants).length?'Nichts gefunden':'Noch keine Pflanzen'}</b>${Object.keys(S.plants).length?'Suche ändern oder oben auf „Pflanzen“ tippen.':'Tippe unten auf „Scannen“, um die erste Pflanze anzulegen.'}</div>`;
  renderHead();
}

/* ---------- Gießplan ---------- */
function renderWater(){
  const ids=Object.keys(S.plants).sort((a,b)=>dueIn(S.plants[a])-dueIn(S.plants[b]));
  if(!ids.length){$('#wBody').innerHTML='<div class="empty"><b>Noch kein Gießplan</b>Sobald du eine Pflanze scannst und ihren Platz festlegst, steht sie hier mit ihrem nächsten Gießtag.</div>';return}
  const grp={due:[],week:[],later:[]};
  ids.forEach(id=>{const d=dueIn(S.plants[id]);(d<=0?grp.due:d<=7?grp.week:grp.later).push(id)});
  const row=id=>{const p=S.plants[id],done=p.last===today();
    return `<div class="li" data-id="${id}">${thumbHTML(p)}<button class="t" data-open="${id}"><b>${esc(p.n)}</b><span>${esc(RID[p.room]?RID[p.room].name:'')} · alle ${interval(p)} Tage · ${done?'heute gegossen':esc(dueTxt(p))}</span></button><button class="chk${done?' on':''}" data-water="${id}" aria-label="${esc(p.n)} gegossen">${ICON.check}</button></div>`};
  const push=S.push.sub?'':`<div class="status">Gieß-Mitteilungen sind noch nicht eingerichtet. <button class="ib" id="goPush" style="margin-top:6px;width:100%">In den Optionen einrichten</button></div>`;
  $('#wBody').innerHTML=push+(grp.due.length?`<div class="grp">Heute</div>${grp.due.map(row).join('')}`:'<div class="status ok">Heute muss nichts gegossen werden.</div>')
    +(grp.week.length?`<div class="grp">Diese Woche</div>${grp.week.map(row).join('')}`:'')+(grp.later.length?`<div class="grp">Später</div>${grp.later.map(row).join('')}`:'');
  const gp=$('#goPush');if(gp)gp.onclick=()=>tabTo('opts');
}
function water(id){
  const p=S.plants[id];if(!p)return;const prev=p.last;
  if(p.last===today()){toast('Heute schon gegossen');return}
  p.last=today();change('p:'+id);haptic(12);
  toastAct(`${p.n} gegossen · nächstes Mal ${dFmt.format(parseDay(nextDay(p)))}`,'Rückgängig',()=>{const q=S.plants[id];if(q){q.last=prev;change('p:'+id)}});
}

/* ---------- Detailkarte ---------- */
let CARD=null,cardFrom=null;
function cardRect(){const W=Math.min(innerWidth-32,420),H=Math.min(innerHeight-120,620);return {l:(innerWidth-W)/2,t:Math.max(60,(innerHeight-H)/2),w:W,h:H}}
function openCard(id,fromEl,pt){
  CARD=id;const p=S.plants[id];if(!p)return;renderCard();
  const f=$('#flip'),R=cardRect();f.classList.remove('turned');Object.assign(f.style,{left:R.l+'px',top:R.t+'px',width:R.w+'px',height:R.h+'px'});
  const src=fromEl?fromEl.getBoundingClientRect():{left:(pt?pt.x:innerWidth/2)-20,top:(pt?pt.y:innerHeight/2)-20,width:40,height:40};cardFrom=src;
  f.style.transition='none';f.style.transform=`translate(${src.left-R.l}px,${src.top-R.t}px) scale(${src.width/R.w},${src.height/R.h})`;
  f.hidden=false;$('#ov').hidden=false;$('#ovx').hidden=false;
  requestAnimationFrame(()=>requestAnimationFrame(()=>{f.style.transition='';f.style.transform='none';$('#ov').classList.add('on')}));
  LS.set('last',id);
}
function closeCard(){const f=$('#flip'),R=cardRect(),src=cardFrom;$('#ov').classList.remove('on');$('#ovx').hidden=true;
  if(src)f.style.transform=`translate(${src.left-R.l}px,${src.top-R.t}px) scale(${src.width/R.w},${src.height/R.h})`;
  setTimeout(()=>{f.hidden=true;$('#ov').hidden=true;f.classList.remove('turned');CARD=null},matchMedia('(prefers-reduced-motion:reduce)').matches?0:430)}
function renderCard(){
  const id=CARD,p=S.plants[id];if(!p)return;
  $('#fFront').innerHTML=`<div class="ph" ${p.img?`style="background-image:url('${p.img}')"`:''}>${p.img?'':ICON.leaf}</div><div class="cap"><b>${esc(p.n)}</b><span>${esc(RID[p.room]?RID[p.room].name:'ohne Platz')} · ${esc(dueTxt(p))}</span><br><span class="pill">Tippen für Details</span></div>`;
  const L=x=>LVL[x];
  $('#fBack').innerHTML=`<h3>${esc(p.n)}</h3><div class="sub">${esc(p.sci||'Art unbekannt')}</div>${badgeHTML(p)} ${isDue(p)?'<span class="badge b-w">heute gießen</span>':''}
    <div class="boxes"><div><span>Gießen</span><b>alle ${interval(p)} T.</b></div><div><span>Sonne (März)</span><b>${p.sunH.toFixed(1).replace('.',',')} h</b></div><div><span>Nächstes Mal</span><b>${esc(dFmt.format(parseDay(nextDay(p))))}</b></div></div>
    <dl class="kv"><dt>Platz</dt><dd>${esc(RID[p.room]?RID[p.room].name:'–')}, ${esc(HEIGHTS[p.h].n)}</dd><dt>Mag</dt><dd>${esc(L(p.l[0]))}${p.l[1]!==p.l[0]?' bis '+esc(L(p.l[1])):''}</dd>
    <dt>Gießabstand</dt><dd>Sommer ${p.w[0]} Tage, Winter ${p.w[1]} Tage</dd><dt>Zuletzt</dt><dd>${p.last?esc(dFmt.format(parseDay(p.last))):'noch nie'}</dd>${p.fam?`<dt>Familie</dt><dd>${esc(p.fam)}</dd>`:''}</dl>
    <p class="hint">${esc(p.t)}</p>
    <div class="acts"><button class="ib acc" data-c="water">${p.last===today()?'Heute gegossen ✓':'Gegossen'}</button><button class="ib" data-c="sim">Sonne ansehen</button><button class="ib" data-c="move">Platz ändern</button><button class="ib" data-c="edit">Werte anpassen</button></div>
    <div class="danger"><button class="ib wide danger hold" id="cDel">Halten: Pflanze löschen</button><p class="hint">Löscht die Pflanze und ihre Erinnerung. Du kannst es danach kurz rückgängig machen.</p></div>`;
  holdBtn($('#cDel'),'Zum Löschen gedrückt halten',()=>{const bak=S.plants[id];delete S.plants[id];closeCard();change('p:'+id);
    toastAct(`${bak.n} gelöscht`,'Rückgängig',()=>{S.plants[id]=bak;change('p:'+id)})});
}
function cardAct(a){const id=CARD,p=S.plants[id];if(!p)return;
  if(a==='water'){water(id);renderCard();return}
  closeCard();
  if(a==='sim'){const as=assess(p.room,p.x,p.y,p.h,p.l);openRoom(p.room,{mark:{x:p.x,y:p.y},verdict:verdictHTML(as,p,false)})}
  if(a==='move'){startScan({edit:id,step:3})}
  if(a==='edit'){startScan({edit:id,step:6})}
}
// Wischen auf der Karte: links/rechts zum Nachbarn
let swX=null;
function cardSwipe(dir){const ids=Object.keys(S.plants);const i=ids.indexOf(CARD);const j=i+dir;if(j<0||j>=ids.length)return;
  const f=$('#flip');f.style.transform=`translateX(${-dir*40}px)`;f.style.opacity='.4';setTimeout(()=>{CARD=ids[j];renderCard();f.classList.remove('turned');f.style.transition='none';f.style.transform=`translateX(${dir*40}px)`;
    requestAnimationFrame(()=>{f.style.transition='';f.style.transform='none';f.style.opacity=''})},160)}

/* ---------- Scannen & Anlegen ---------- */
const SC={step:1,img:null,thumb:null,organ:'auto',res:null,pick:null,room:null,h:1,x:null,y:null,as:null,sugg:null,edit:null,busy:false,err:''};
function startScan(o){
  o=o||{};Object.assign(SC,{step:o.step||1,img:null,thumb:null,organ:'auto',res:null,pick:null,room:null,h:1,x:null,y:null,as:null,sugg:null,edit:o.edit||null,busy:false,err:''});
  if(SC.edit){const p=S.plants[SC.edit];SC.pick={n:p.n,sci:p.sci,gen:p.gen,fam:p.fam,l:[...p.l],w:[...p.w],t:p.t};SC.room=p.room;SC.h=p.h;SC.x=p.x;SC.y=p.y;SC.thumb=p.img}
  closeAllLayers();
  if(SC.step===3&&SC.room){renderScan();showLayer('scan');placeInRoom(SC.room);return}
  renderScan();showLayer('scan');
}
function stepsHTML(){return `<div class="steps" aria-label="Schritt ${Math.min(SC.step,4)} von 4">${[1,2,3,4].map(i=>`<i class="${i<=SC.step?'on':''}"></i>`).join('')}</div>`}
function renderScan(){
  const B=$('#scBody'),F=$('#scFoot');F.innerHTML='';F.hidden=false;
  $('#scT').textContent=SC.edit?(SC.step===6?'Werte anpassen':'Platz ändern'):'Neue Pflanze';
  if(SC.step===1){
    B.innerHTML=stepsHTML()+`<div class="campre">${SC.img?`<img class="prev" src="${SC.img}" alt="Foto der Pflanze">`:`<div class="ico">${ICON.cam}</div>`}
      <b>Pflanze fotografieren</b><p>Fotografiere ein Blatt oder die ganze Pflanze, gut ausgeleuchtet und möglichst formatfüllend. Das Foto geht zur Erkennung an Pl@ntNet, sonst nirgendwohin.</p>
      <div class="seg" role="group" aria-label="Was ist zu sehen" style="width:100%;max-width:340px">${[['auto','Ganze Pflanze'],['leaf','Blatt'],['flower','Blüte']].map(([k,n])=>`<button data-organ="${k}" class="${SC.organ===k?'on':''}">${n}</button>`).join('')}</div>
      <button class="ib" id="scPick">Foto aus der Mediathek</button><button class="ib" id="scHand">Ohne Foto, Name eingeben</button>
      ${CFG.pnKey?'':'<p class="err">Für die Erkennung fehlt noch der Pl@ntNet-Schlüssel (Optionen). Ohne ihn kannst du den Namen von Hand eingeben.</p>'}<div class="err">${esc(SC.err)}</div></div>`;
    F.innerHTML=SC.img?`<button class="ib" id="scRe">Neues Foto</button><button class="ib acc" id="scGo" ${CFG.pnKey?'':'disabled'}>Pflanze erkennen</button>`:`<button class="ib acc" id="scCam">Foto aufnehmen</button>`;
  }else if(SC.step===2){
    if(SC.busy){B.innerHTML=stepsHTML()+`<div class="campre"><img class="prev" src="${SC.img}" alt=""><div class="row"><span class="spin"></span> Pl@ntNet erkennt die Pflanze …</div></div>`;F.hidden=true;return}
    const list=(SC.res||[]).map((r,i)=>{const c=careFor(r.sci,r.gen,r.fam);return `<button class="li" data-res="${i}" style="border-left:0;border-right:0;border-top:0;background:none;text-align:left"><span class="thumb">${ICON.leaf}</span><span class="t"><b>${esc(r.common||(c?c.n:r.sci))}</b><span>${esc(r.sci)}${c?'':' · keine Pflegedaten, Standardwerte'}</span></span><span class="badge ${r.score>=.5?'b-ok':r.score>=.2?'b-mid':'b-n'}">${Math.round(r.score*100)} %</span></button>`}).join('');
    B.innerHTML=stepsHTML()+(SC.img?`<img class="prev" src="${SC.img}" alt="" style="max-width:200px;margin-bottom:8px">`:'')
      +(SC.res?`<p class="hint">Welche ist es? Die Prozentzahl zeigt, wie sicher sich Pl@ntNet ist.</p>${list||'<div class="empty"><b>Keine Pflanze erkannt</b>Versuche ein schärferes Foto von einem einzelnen Blatt oder gib den Namen von Hand ein.</div>'}`:'')
      +`<label class="f" for="scName">Name von Hand (z. B. Monstera, Efeutute)</label><input id="scName" maxlength="60" list="careList" autocomplete="off"><datalist id="careList">${[...new Set(Object.values(CARE).map(c=>c.n))].sort().map(n=>`<option value="${esc(n)}">`).join('')}</datalist><div class="err" id="scNameErr"></div>`;
    F.innerHTML=`<button class="ib" id="scBack1">Neues Foto</button><button class="ib acc" id="scNameGo">Mit diesem Namen weiter</button>`;
  }else if(SC.step===3){
    B.innerHTML=stepsHTML()+`<p class="hint">Wo steht ${esc(SC.pick?SC.pick.n:'die Pflanze')}? Wähle den Raum, danach tippst du den genauen Platz an.</p><div class="rooms">${ROOMS.map(r=>`<button data-room="${r.id}" class="${SC.room===r.id?'on':''}">${esc(r.name)}<small>${esc(roomHint(r))}</small></button>`).join('')}</div>`;
    F.hidden=true;
  }else if(SC.step===4){
    B.innerHTML=stepsHTML()+`<div class="campre"><span class="spin"></span><b>Sonne wird simuliert …</b><p>Ich rechne aus, wie viel Licht der Platz im Frühjahr, Sommer und Winter bekommt.</p></div>`;F.hidden=true;
  }else if(SC.step===5){
    B.innerHTML=`<div class="okmark">${ICON.check.replace('stroke-width="3"','stroke-width="3.2"')}</div><h2 style="text-align:center;margin:4px 0">${esc(SC.pick.n)} ist angelegt</h2>
      <p class="hint" style="text-align:center;margin:6px auto">Gießen alle ${interval(S.plants[SC.saved])} Tage. Nächstes Mal: ${esc(dFmt.format(parseDay(nextDay(S.plants[SC.saved]))))}.${S.push.sub?' Du bekommst dann morgens eine Mitteilung.':' Richte in den Optionen die Gieß-Mitteilungen ein, damit du erinnert wirst.'}</p>
      <label class="f">Wann wurde zuletzt gegossen?</label><div class="seg" id="lastSeg">${[['0','Heute'],['3','Vor ein paar Tagen'],['x','Weiß nicht']].map(([k,n])=>`<button data-last="${k}" class="${(SC.lastSel||'0')===k?'on':''}">${n}</button>`).join('')}</div>`;
    F.innerHTML=`<button class="ib" id="scAnother">Noch eine Pflanze</button><button class="ib acc" id="scDone">Fertig</button>`;
  }else if(SC.step===6){
    const p=SC.pick;
    B.innerHTML=`<label class="f" for="eN">Name</label><input id="eN" maxlength="60" value="${esc(p.n)}">
      <label class="f" for="eL0">Mag mindestens</label><select id="eL0">${[1,2,3,4,5].map(i=>`<option value="${i}" ${p.l[0]===i?'selected':''}>${LVL[i]}</option>`).join('')}</select>
      <label class="f" for="eL1">Verträgt höchstens</label><select id="eL1">${[1,2,3,4,5].map(i=>`<option value="${i}" ${p.l[1]===i?'selected':''}>${LVL[i]}</option>`).join('')}</select>
      <label class="f" for="eW0">Gießabstand Sommer (Tage, 1–60)</label><input id="eW0" type="number" inputmode="numeric" min="1" max="60" value="${p.w[0]}">
      <label class="f" for="eW1">Gießabstand Winter (Tage, 1–90)</label><input id="eW1" type="number" inputmode="numeric" min="1" max="90" value="${p.w[1]}">
      <label class="f" for="eT">Pflegehinweis</label><textarea id="eT" rows="3" maxlength="300" style="font:inherit;font-size:16px">${esc(p.t)}</textarea><div class="err" id="eErr"></div>`;
    F.innerHTML=`<button class="ib acc" id="eSave">Speichern</button>`;
  }
}
function roomHint(r){const ops=SUN.lights(PLAN,r.id);if(r.outdoor)return 'draußen, April bis September';if(!ops.length)return 'ohne Fenster';
  const dirs=[...new Set(ops.map(o=>{const n=SUN.outward(o,r);const az=(Math.atan2(n[0],n[1])*180/Math.PI+PLAN.meta.north+360)%360;return compass(az)}))];return 'Fenster nach '+dirs.join(', ')}
async function fileToImgs(file){
  const url=URL.createObjectURL(file);try{
    const im=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=url});
    const mk=(max,q)=>{const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);return c.toDataURL('image/jpeg',q)};
    const sq=()=>{const s=Math.min(im.width,im.height),c=document.createElement('canvas');c.width=c.height=120;c.getContext('2d').drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,120,120);return c.toDataURL('image/jpeg',.7)};
    return {big:mk(1280,.85),thumb:sq()};
  }finally{URL.revokeObjectURL(url)}
}
async function onPhoto(file){if(!file)return;if(!/^image\//.test(file.type)&&file.type){SC.err='Das ist kein Bild.';renderScan();return}
  try{const r=await fileToImgs(file);SC.img=r.big;SC.thumb=okImg(r.thumb)?r.thumb:'';SC.err='';renderScan()}catch(e){SC.err='Das Foto ließ sich nicht öffnen. Bitte ein anderes wählen.';renderScan()}}
function cleanRes(j){const out=[];for(const r of (j&&Array.isArray(j.results)?j.results:[]).slice(0,5)){const s=r&&r.species||{};
  const sci=str(s.scientificNameWithoutAuthor,100);if(!sci)continue;
  out.push({sci,gen:str(s.genus&&s.genus.scientificNameWithoutAuthor,60),fam:str(s.family&&s.family.scientificNameWithoutAuthor,60),common:str(Array.isArray(s.commonNames)&&s.commonNames[0],60),score:num(r.score,0,1,3)})}return out}
async function identify(){
  if(!CFG.pnKey){SC.err='Bitte zuerst den Pl@ntNet-Schlüssel in den Optionen eintragen.';renderScan();return}
  if(!cooldown('scan',4000))return;
  SC.step=2;SC.busy=true;SC.res=null;renderScan();
  try{const bin=atob(SC.img.split(',')[1]);const blob=new Blob([Uint8Array.from(bin,c=>c.charCodeAt(0))],{type:'image/jpeg'});const fd=new FormData();fd.append('images',blob,'pflanze.jpg');fd.append('organs',SC.organ);
    const r=await fetch(`https://my-api.plantnet.org/v2/identify/all?api-key=${encodeURIComponent(CFG.pnKey)}&lang=de&nb-results=5`,{method:'POST',body:fd,referrerPolicy:'strict-origin'});
    SC.busy=false;
    if(r.status===404){SC.res=[];renderScan();return}
    if(r.status===401||r.status===403){SC.step=1;SC.err='Pl@ntNet lehnt den Schlüssel ab. Prüfe ihn in den Optionen. Bei Pl@ntNet müssen „Expose my API key“ angehakt und https://benediktcohaupt.github.io als „Authorized domain“ eingetragen sein.';renderScan();return}
    if(r.status===429){SC.step=1;SC.err='Das Tageskontingent von Pl@ntNet ist aufgebraucht (500 pro Tag). Morgen geht es wieder, bis dahin Namen von Hand eingeben.';renderScan();return}
    if(!r.ok){SC.step=1;SC.err='Pl@ntNet antwortet gerade nicht (Fehler '+r.status+'). Versuche es gleich noch einmal.';renderScan();return}
    SC.res=cleanRes(await r.json());renderScan();
  }catch(e){SC.busy=false;SC.step=1;SC.err='Keine Verbindung zu Pl@ntNet. Bist du online? Falls ja: Bei Pl@ntNet „Expose my API key“ anhaken und https://benediktcohaupt.github.io als „Authorized domain“ eintragen.';renderScan()}
}
function pickFrom(r){const c=careFor(r.sci,r.gen,r.fam)||CARE_DEF;SC.pick={n:r.common?cap(r.common):c.n,sci:r.sci,gen:r.gen,fam:r.fam,l:[...c.l],w:[...c.w],t:c.t};SC.step=3;renderScan()}
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
function pickName(){const v=$('#scName').value.trim().slice(0,60);if(!v){$('#scNameErr').textContent='Gib einen Namen ein, z. B. „Monstera“.';return}
  const nv=normS(v);const hit=Object.entries(CARE).find(([k,c])=>normS(c.n)===nv||normS(k)===nv)||Object.entries(CARE).find(([k,c])=>normS(c.n).includes(nv)||nv.includes(normS(k)));
  const c=hit?hit[1]:CARE_DEF;SC.pick={n:cap(v),sci:hit&&hit[0].includes(' ')?cap(hit[0]):'',gen:hit?cap(hit[0].split(' ')[0]):'',fam:'',l:[...c.l],w:[...c.w],t:c.t};
  if(!hit)toast('Keine Pflegedaten gefunden – Standardwerte, später anpassbar');SC.step=3;renderScan()}
function placeInRoom(id){SC.room=id;
  openRoom(id,{place:{h:SC.h,id:SC.edit},mark:SC.x!=null&&SC.room===id&&S.plants[SC.edit]&&S.plants[SC.edit].room===id?{x:SC.x,y:SC.y}:null,dmode:'today'});
  $('#rfMain').disabled=!RS.mark;$('#placeHint').textContent=RS.mark?'Aktueller Platz – antippen zum Verschieben':'Tippe auf den Platz der Pflanze';
  $('#rfMain').textContent='Standort prüfen';$('#rfMain').dataset.mode='check';
}
async function checkSpot(){
  const p=SC.pick;if(!RS.mark)return;SC.x=RS.mark.x;SC.y=RS.mark.y;SC.h=RS.place.h;
  const btn=$('#rfMain');btn.disabled=true;btn.innerHTML='<span class="spin"></span>';
  await new Promise(r=>setTimeout(r,30));
  SC.as=assess(SC.room,SC.x,SC.y,SC.h,p.l);SC.sugg=null;
  if(SC.as.ok!=='ok'){SC.sugg=await findBetter(p,SC.h,{room:SC.room,x:SC.x,y:SC.y})}
  RS.sugg=SC.sugg&&SC.sugg.room===SC.room?SC.sugg:null;$('#hSeg').hidden=true;$('#placeHint').textContent='Antippen, um den Platz zu ändern';
  $('#verdictBox').innerHTML=verdictHTML(SC.as,p,true,SC.sugg);
  btn.disabled=false;btn.textContent=SC.as.ok==='ok'?'Speichern':'Trotzdem hier';btn.dataset.mode='save';
  btn.classList.toggle('acc',SC.as.ok==='ok');const sb=$('#vSugg');if(sb)sb.classList.add('acc');
  if(!RM())startPlay();else drawRoom();
}
function verdictHTML(a,p,withSugg,sugg){
  const f=x=>x.toFixed(1).replace('.',',');
  let h=`<div class="verdict ${a.ok==='ok'?'ok':'bad'}"><h3>${a.ok==='ok'?'✓ Guter Platz':a.ok==='dunkel'?'Zu dunkel':'Zu viel Sonne'}</h3><div class="hint" style="margin:0">${esc(verdictText(a,p))}${a.winterLow&&a.ok==='ok'?' Im Winter wird es knapp, dann näher ans Fenster rücken.':''}</div>
    <dl class="kv"><dt>Direkte Sonne</dt><dd>März ${f(a.eq.sunH)} h · Juni ${f(a.su.sunH)} h · Dez. ${f(a.wi.sunH)} h</dd><dt>Helligkeit (Ø)</dt><dd>${Math.round(a.eq.lux/100)*100} Lux im März</dd></dl>`;
  if(withSugg&&a.ok!=='ok'){h+=sugg?`<div class="hint">Besserer Platz: <b>${esc(RID[sugg.room].name)}</b>${sugg.room===RS.room?' (grün gestrichelt markiert)':''} – dort ${esc(LVL[sugg.a.lv])}.</div><button class="ib wide" id="vSugg" style="margin-top:6px">Vorschlag übernehmen</button>`:'<div class="hint">In der Wohnung habe ich keinen Platz gefunden, der besser passt. Eine Pflanzenlampe könnte helfen.</div>'}
  return h+'</div>';
}
function savePlant(){
  const p=SC.pick,a=SC.as;const id=SC.edit||uid();const old=S.plants[id]||{};
  S.plants[id]=cleanP({...old,n:p.n,sci:p.sci,gen:p.gen,fam:p.fam,l:p.l,w:p.w,t:p.t,room:SC.room,x:SC.x,y:SC.y,h:SC.h,ok:a?a.ok:old.ok,sunH:a?a.eq.sunH:old.sunH,lux:a?a.eq.lux:old.lux,
    img:SC.thumb||old.img||'',add:old.add||today(),last:old.last||today()});
  change('p:'+id);SC.saved=id;
  hideLayer('room');
  if(SC.edit){hideLayer('scan');toast('Platz gespeichert');openCard(id);return}
  SC.step=5;SC.lastSel='0';renderScan();showLayer('scan');haptic(20);
}

/* ---------- Optionen ---------- */
function isStandalone(){return matchMedia('(display-mode: standalone)').matches||navigator.standalone===true}
const pushOK=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
function renderOpts(){
  const st=S.push.sub?'<div class="status ok">Gieß-Mitteilungen sind aktiv auf diesem Gerät.</div>':!isStandalone()?'<div class="status">Mitteilungen gehen nur, wenn die App vom Home-Bildschirm gestartet wird: Safari → Share → „Add to Home Screen“.</div>':!pushOK()?'<div class="status err">Dieses Gerät unterstützt keine Web-Mitteilungen (iOS 16.4 oder neuer nötig).</div>':'<div class="status">Noch nicht eingerichtet.</div>';
  $('#oBody').innerHTML=`
  <h3>Gieß-Mitteilungen</h3>${st}
  <label class="f" for="oHour">Uhrzeit der täglichen Mitteilung</label><select id="oHour">${Array.from({length:18},(_,i)=>i+5).map(h=>`<option value="${h}" ${S.push.hour===h?'selected':''}>${h}:00 Uhr</option>`).join('')}</select>
  <label class="f" for="oPub">Öffentlicher Push-Schlüssel (VAPID)</label><input id="oPub" maxlength="100" autocomplete="off" value="${esc(S.push.pub)}" placeholder="B…"><div class="err" id="oPubErr"></div>
  <button class="ib acc wide" id="oPush" style="margin-top:12px">${S.push.sub?'Mitteilungen neu verbinden':'Mitteilungen aktivieren'}</button>
  ${S.push.sub?'<div class="row" style="margin-top:8px"><button class="ib" id="oTest" style="flex:1">Test auf diesem Gerät</button><button class="ib" id="oOff" style="flex:1">Ausschalten</button></div>':''}
  <p class="hint">Die Mitteilung schickt ein kostenloser GitHub-Zeitplan einmal am Tag, sobald etwas zu gießen ist. Dafür muss auch die Synchronisierung unten verbunden sein.</p>
  <details><summary>Push-Schlüssel erzeugen (einmalig)</summary>
    <ol class="st"><li>Auf „Schlüsselpaar erzeugen“ tippen.</li><li>Den <b>privaten</b> Schlüssel im Daten-Repo als Secret <code>VAPID_PRIVATE_KEY</code> speichern (Settings → Secrets and variables → Actions → New repository secret).</li><li>Den öffentlichen Schlüssel ebenso als <code>VAPID_PUBLIC_KEY</code>. Er steht danach auch oben im Feld.</li></ol>
    <button class="ib wide" id="oGen">Schlüsselpaar erzeugen</button>
    <div id="oKeys" hidden><label class="f" for="oPriv">Privater Schlüssel (nur einmal sichtbar, nirgends sonst speichern)</label><textarea id="oPriv" rows="2" readonly></textarea><button class="ib wide" id="oCopyPriv" style="margin-top:6px">Privaten Schlüssel kopieren</button>
    <label class="f" for="oPubN">Öffentlicher Schlüssel</label><textarea id="oPubN" rows="3" readonly></textarea><button class="ib wide" id="oCopyPub" style="margin-top:6px">Öffentlichen Schlüssel kopieren</button></div>
  </details>

  <h3>Pflanzenerkennung (Pl@ntNet)</h3>
  <div class="status ${CFG.pnKey?'ok':''}">${CFG.pnKey?'Schlüssel ist eingetragen.':'Noch kein Schlüssel. Ohne ihn kannst du Namen von Hand eingeben.'}</div>
  <details ${CFG.pnKey?'':'open'}><summary>Schlüssel eintragen</summary>
    <ol class="st"><li>Auf my.plantnet.org anmelden → Settings → API key.</li><li>Häkchen bei „Expose my API key“ setzen.</li><li>Bei „Authorized domains“ <code>https://benediktcohaupt.github.io</code> eintragen und speichern.</li><li>Schlüssel kopieren und hier einfügen.</li></ol>
    <label class="f" for="oPn">API-Schlüssel</label><input id="oPn" type="password" maxlength="64" autocomplete="off" value="${esc(CFG.pnKey||'')}"><div class="err" id="oPnErr"></div>
    <button class="ib wide" id="oPnSave" style="margin-top:8px">Schlüssel speichern</button></details>

  <h3>Synchronisierung</h3>
  <div class="status"><span class="sync ${syncState.cls}" id="oSync"><i></i><span>${esc(syncState.txt)}</span></span></div>
  <details ${connected()?'':'open'}><summary>Mit privatem Daten-Repo verbinden</summary>
    <p class="hint">Die Pflanzen liegen im privaten Repo, damit der tägliche Zeitplan weiß, was zu gießen ist. Ohne Verbindung speichert die App nur auf diesem Gerät.</p>
    <label class="f" for="ghUser">GitHub-Benutzer</label><input id="ghUser" maxlength="39" autocomplete="off" value="${esc(CFG.user||'BenediktCohaupt')}">
    <label class="f" for="ghRepo">Daten-Repository</label><input id="ghRepo" maxlength="100" autocomplete="off" value="${esc(CFG.repo||'pflanzenplan-daten')}">
    <label class="f" for="ghTok">Zugangsschlüssel (beginnt mit github_pat_)</label><input id="ghTok" type="password" maxlength="255" autocomplete="off" placeholder="github_pat_…" value="${esc(CFG.tok||'')}">
    <div class="err" id="ghErr"></div>
    <div class="row" style="margin-top:10px"><button class="ib" id="btnConnect" style="flex:1">Verbinden</button><button class="ib" id="btnDisconnect" style="flex:1">Trennen</button></div>
  </details>

  <details><summary>Datensicherung, Quellen & Technik</summary>
    <div class="row"><button class="ib" id="bkCopy" style="flex:1">Sicherung kopieren</button><button class="ib" id="bkPaste" style="flex:1">Sicherung einfügen</button></div>
    <textarea id="bkTxt" rows="3" maxlength="2000000" placeholder="Sicherung hier einfügen" hidden style="margin-top:8px"></textarea><button class="ib wide hold" id="bkApply" hidden style="margin-top:6px">Halten: Sicherung übernehmen</button>
    <p class="hint">Grundriss: magicplan-Scan vom 19.12.2026 (Wände, 8 Fenster, 9 Türen). Ausrichtung: Balkon 100° (Osten). Sonnenstand: NOAA-Näherung für Dortmund. Darüber liegender Balkon (4 × 1 m) und Sichtschutz sind in der Verschattung berücksichtigt. Erkennung: Pl@ntNet (500 Erkennungen pro Tag kostenlos). Pflegewerte: eingebaute Tabelle für gängige Zimmerpflanzen, je Pflanze anpassbar.</p>
  </details>`;
  bindOpts();
}
const b64u=buf=>btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const ub64=s=>{s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';return Uint8Array.from(atob(s),c=>c.charCodeAt(0))};
function bindOpts(){
  $('#oHour').onchange=e=>{S.push.hour=int(e.target.value,5,22);change('push');toast(`Mitteilung täglich um ${S.push.hour}:00 Uhr`)};
  $('#oPub').oninput=e=>{const v=e.target.value.trim();$('#oPubErr').textContent=v&&!okB64u(v,80,100)?'Der Schlüssel ist 87 Zeichen lang und beginnt meist mit „B“.':''};
  $('#oPush').onclick=enablePush;
  if($('#oTest'))$('#oTest').onclick=async()=>{const reg=await navigator.serviceWorker.ready;reg.showNotification('Pflanzenplan',{body:'So sehen die Gieß-Mitteilungen aus.',icon:'icon-192.png',tag:'test'})};
  if($('#oOff'))$('#oOff').onclick=async()=>{try{const reg=await navigator.serviceWorker.ready;const s=await reg.pushManager.getSubscription();if(s)await s.unsubscribe()}catch(e){}S.push.sub=null;S.push.subPub='';change('push');renderOpts();toast('Mitteilungen ausgeschaltet')};
  $('#oGen').onclick=async()=>{try{const k=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign']);
      const pub=b64u(await crypto.subtle.exportKey('raw',k.publicKey)),jwk=await crypto.subtle.exportKey('jwk',k.privateKey);
      $('#oPriv').value=jwk.d;$('#oPubN').value=pub;$('#oPub').value=pub;$('#oKeys').hidden=false;S.push.pub=pub;change('push');toast('Schlüsselpaar erzeugt – privaten jetzt als Secret speichern')}
    catch(e){toast('Erzeugen ging nicht – bitte am PC im Browser versuchen')}};
  const copy=(id,msg)=>async()=>{try{await navigator.clipboard.writeText($(id).value);toast(msg)}catch(e){$(id).select();toast('Bitte markierten Text kopieren')}};
  $('#oCopyPriv').onclick=copy('#oPriv','Privater Schlüssel kopiert');$('#oCopyPub').onclick=copy('#oPubN','Öffentlicher Schlüssel kopiert');
  $('#oPnSave').onclick=()=>{const v=$('#oPn').value.trim();if(v&&!/^[A-Za-z0-9_-]{10,64}$/.test(v)){$('#oPnErr').textContent='Der Schlüssel besteht nur aus Buchstaben und Zahlen (ca. 25 Zeichen).';return}
    CFG.pnKey=v||undefined;LS.set('cfg',CFG);renderOpts();toast(v?'Pl@ntNet-Schlüssel gespeichert':'Schlüssel entfernt')};
  $('#btnConnect').onclick=()=>{const u=$('#ghUser').value.trim(),r=$('#ghRepo').value.trim(),t=$('#ghTok').value.trim();
    $('#ghErr').textContent=!okUser(u)?'Benutzername prüfen':!okRepo(r)?'Repository-Name prüfen':!okTok(t)?'Der Schlüssel beginnt mit github_pat_':'';
    if($('#ghErr').textContent)return;CFG={...CFG,user:u,repo:r,tok:t};LS.set('cfg',CFG);pullState().then(renderOpts)};
  $('#btnDisconnect').onclick=()=>{const k=CFG.pnKey;CFG={pnKey:k};LS.set('cfg',CFG);syncUI('','Nur lokal');renderOpts();toast('Getrennt – speichert nur noch auf diesem Gerät')};
  $('#bkCopy').onclick=async()=>{try{await navigator.clipboard.writeText(JSON.stringify(S));toast('Sicherung kopiert')}catch(e){toast('Kopieren nicht erlaubt')}};
  $('#bkPaste').onclick=()=>{$('#bkTxt').hidden=false;$('#bkApply').hidden=false;$('#bkTxt').focus()};
  holdBtn($('#bkApply'),'Zum Übernehmen gedrückt halten',()=>{let j;try{j=JSON.parse($('#bkTxt').value)}catch(e){toast('Das ist keine gültige Sicherung');return}
    const bak=S;S=cleanS(j);Object.keys(S.plants).forEach(id=>dirty.add('p:'+id));Object.keys(bak.plants).forEach(id=>dirty.add('p:'+id));dirty.add('push');saveLocal();renderAll();schedulePush();
    toastAct(`Sicherung übernommen (${Object.keys(S.plants).length} Pflanzen)`,'Rückgängig',()=>{S=bak;saveLocal();renderAll();schedulePush()})});
}
async function enablePush(){
  const pub=$('#oPub').value.trim();
  if(!isStandalone()){toast('Bitte zuerst zum Home-Bildschirm hinzufügen und von dort öffnen');return}
  if(!pushOK()){toast('Dieses Gerät unterstützt keine Web-Mitteilungen');return}
  if(!okB64u(pub,80,100)){$('#oPubErr').textContent='Zuerst den öffentlichen Push-Schlüssel eintragen oder unten erzeugen.';return}
  const btn=$('#oPush');btn.disabled=true;btn.innerHTML='<span class="spin"></span>';
  try{
    const perm=await Notification.requestPermission();
    if(perm!=='granted'){toast('Mitteilungen wurden nicht erlaubt. In den iPhone-Einstellungen → Notifications → Pflanzenplan einschalten.');renderOpts();return}
    const reg=await navigator.serviceWorker.ready;let s=await reg.pushManager.getSubscription();
    if(s&&S.push.subPub!==pub){await s.unsubscribe();s=null}
    if(!s)s=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:ub64(pub)});
    const j=s.toJSON();S.push=cleanPush({...S.push,pub,subPub:pub,sub:{endpoint:j.endpoint,keys:j.keys}});
    if(!S.push.sub){toast('Unerwartete Antwort vom Gerät – bitte erneut versuchen');renderOpts();return}
    change('push');renderOpts();toast(connected()?'Mitteilungen aktiv':'Mitteilungen aktiv – jetzt noch die Synchronisierung verbinden');
  }catch(e){toast('Aktivieren fehlgeschlagen: '+(e&&e.message||'unbekannt').slice(0,80));renderOpts()}
}
// Abo beim Start prüfen (iOS erneuert es manchmal)
async function refreshSub(){if(!S.push.sub||!pushOK())return;try{const reg=await navigator.serviceWorker.ready;const s=await reg.pushManager.getSubscription();
  if(!s){S.push.sub=null;change('push');return}
  const j=s.toJSON();if(j.endpoint!==S.push.sub.endpoint){S.push=cleanPush({...S.push,sub:{endpoint:j.endpoint,keys:j.keys}});change('push')}}catch(e){}}

/* ---------- Gesamt ---------- */
function renderAll(){renderHead();drawFlat();if(!$('#L-list').hidden)renderList();if(!$('#L-water').hidden)renderWater();if(!$('#L-room').hidden)drawRoom();if(CARD&&!$('#flip').hidden)renderCard()}

/* ---------- Ereignisse ---------- */
$('#flat').addEventListener('click',tapFlat);
$('#rcv').addEventListener('click',tapRoom);
$('#tHome').onclick=e=>tabTo('home',e.currentTarget);$('#tList').onclick=e=>{LVF='all';tabTo('list',e.currentTarget)};
$('#tWater').onclick=e=>tabTo('water',e.currentTarget);$('#tOpts').onclick=e=>tabTo('opts',e.currentTarget);
$('#tScan').onclick=e=>{const r=e.currentTarget.getBoundingClientRect();setOrigin(r.left+r.width/2,r.top);if(topLayer()==='scan')return;startScan()};
document.querySelectorAll('.money [data-lv]').forEach(b=>b.onclick=()=>{const r=b.getBoundingClientRect();setOrigin(r.left+r.width/2,r.bottom);
  if(STACK.includes('list')&&LVF===b.dataset.lv){$('#lvBody').scrollTo({top:0,behavior:RM()?'auto':'smooth'});return}
  LVF=b.dataset.lv;if(topLayer()!=='list'){closeAllLayers();showLayer('list')}renderList()});
$('#q').oninput=renderList;$('#sort').onchange=renderList;
document.addEventListener('click',e=>{
  const t=e.target;
  if(t.closest('[data-back]')){goBack();return}
  const op=t.closest('[data-open]');if(op){openCard(op.dataset.open,op.closest('.li').querySelector('.thumb'));return}
  const w=t.closest('[data-water]');if(w){const id=w.dataset.water;const p=S.plants[id];if(p&&p.last!==today()){w.classList.add('on');water(id);setTimeout(renderWater,500)}else toast('Heute schon gegossen');return}
  const tp=t.closest('[data-top]');if(tp){tp.parentNode.querySelector('.lb').scrollTo({top:0,behavior:RM()?'auto':'smooth'});return}
  const c=t.closest('[data-c]');if(c){cardAct(c.dataset.c);return}
  // Scan-Schritte
  if(t.closest('#scCam')||t.closest('#scRe')){$('#fCam').value='';$('#fCam').click();return}
  if(t.closest('#scPick')){$('#fPick').value='';$('#fPick').click();return}
  if(t.closest('#scHand')){SC.step=2;SC.res=null;SC.img=null;renderScan();setTimeout(()=>$('#scName')&&$('#scName').focus(),50);return}
  if(t.closest('#scGo')){identify();return}
  const og=t.closest('[data-organ]');if(og){SC.organ=og.dataset.organ;renderScan();return}
  const rs=t.closest('[data-res]');if(rs){pickFrom(SC.res[+rs.dataset.res]);return}
  if(t.closest('#scNameGo')){pickName();return}
  if(t.closest('#scBack1')){SC.step=1;renderScan();return}
  const rm=t.closest('[data-room]');if(rm){const r=rm.getBoundingClientRect();setOrigin(r.left+r.width/2,r.top+r.height/2);placeInRoom(rm.dataset.room);return}
  const ls=t.closest('[data-last]');if(ls){SC.lastSel=ls.dataset.last;const p=S.plants[SC.saved];if(p){p.last=ls.dataset.last==='0'?today():ls.dataset.last==='3'?addDays(today(),-3):addDays(today(),-interval(p));change('p:'+SC.saved)}renderScan();return}
  if(t.closest('#scDone')){hideLayer('scan');const id=SC.saved;setTimeout(()=>openCard(id),80);return}
  if(t.closest('#scAnother')){startScan();return}
  if(t.closest('#eSave')){const p=SC.pick,id=SC.edit;const n=$('#eN').value.trim(),l0=int($('#eL0').value,1,5),l1=int($('#eL1').value,1,5),w0=+$('#eW0').value,w1=+$('#eW1').value;
    if(!n){$('#eErr').textContent='Bitte einen Namen eingeben.';return}if(!(w0>=1&&w0<=60&&w1>=1&&w1<=90)){$('#eErr').textContent='Gießabstand: Sommer 1–60, Winter 1–90 Tage.';return}
    if(l0>l1){$('#eErr').textContent='„Mindestens“ darf nicht heller sein als „höchstens“.';return}
    const q=S.plants[id];Object.assign(q,cleanP({...q,n,l:[l0,l1],w:[w0,w1],t:$('#eT').value}));const a=assess(q.room,q.x,q.y,q.h,q.l);q.ok=a.ok;q.sunH=num(a.eq.sunH,0,24,1);q.lux=int(a.eq.lux,0,200000);
    change('p:'+id);hideLayer('scan');toast('Gespeichert');openCard(id);return}
  if(t.closest('#vSugg')){const s=SC.sugg;if(!s)return;SC.room=s.room;SC.x=s.x;SC.y=s.y;SC.as=s.a;RS.mark={x:s.x,y:s.y};
    if(RS.room!==s.room){openRoom(s.room,{place:{h:SC.h,id:SC.edit},mark:{x:s.x,y:s.y}})}RS.sugg=null;
    $('#verdictBox').innerHTML=verdictHTML(s.a,SC.pick,false);$('#rfMain').textContent='Speichern';$('#rfMain').dataset.mode='save';$('#rfMain').classList.add('acc');$('#rfMain').disabled=false;drawRoom();if(!RM())startPlay();return}
  if(t.closest('#scCamBtn')){return}
});
$('#fCam').onchange=e=>onPhoto(e.target.files[0]);$('#fPick').onchange=e=>onPhoto(e.target.files[0]);
$('#scFoot').addEventListener('click',e=>{if(e.target.closest('#scCam')){$('#fCam').value='';$('#fCam').click()}});
$('#rfMain').onclick=()=>{if($('#rfMain').dataset.mode==='save'){savePlant()}else checkSpot()};
$('#rfBack').onclick=()=>{hideLayer('room');SC.step=3;renderScan()};
document.querySelectorAll('#hSeg button').forEach(b=>b.onclick=()=>{if(!RS.place)return;RS.place.h=+b.dataset.h;SC.h=RS.place.h;document.querySelectorAll('#hSeg button').forEach(x=>x.classList.toggle('on',x===b));
  $('#rfMain').textContent='Standort prüfen';$('#rfMain').dataset.mode='check';$('#rfMain').classList.add('acc');$('#verdictBox').innerHTML='';drawRoom()});
document.querySelectorAll('#dSeg button').forEach(b=>b.onclick=()=>{stopPlay();setDMode(b.dataset.d)});
$('#tRange').oninput=e=>{stopPlay();RS.min=+e.target.value;drawRoom()};
$('#play').onclick=()=>{if(RS.play)stopPlay();else startPlay()};
$('#heatBtn').onclick=()=>{stopPlay();RS.heat=!RS.heat;$('#heatBtn').setAttribute('aria-pressed',String(RS.heat));if(RS.heat){$('#sInfo').textContent='Rechne Sonnenstunden …';setTimeout(drawRoom,30)}else drawRoom()};
$('#flip').addEventListener('click',e=>{if(e.target.closest('button'))return;if(!$('#flip').classList.contains('turned'))$('#flip').classList.add('turned')});
$('#flip').addEventListener('pointerdown',e=>{swX=e.clientX});
$('#flip').addEventListener('pointerup',e=>{if(swX==null)return;const dx=e.clientX-swX;swX=null;if(Math.abs(dx)>60)cardSwipe(dx<0?1:-1)});
$('#ov').onclick=closeCard;$('#ovx').onclick=goBack;
document.querySelectorAll('.layer .lb').forEach(lb=>lb.addEventListener('scroll',()=>{const b=lb.parentNode.querySelector('.totop');if(b)b.classList.toggle('on',lb.scrollTop>400)},{passive:true}));
addEventListener('keydown',e=>{if(e.key==='Escape')goBack()});
// Wischen vom linken Rand = zurück
let edge=null;addEventListener('touchstart',e=>{const t=e.touches[0];edge=t.clientX<22?{x:t.clientX,y:t.clientY}:null},{passive:true});
addEventListener('touchend',e=>{if(!edge)return;const t=e.changedTouches[0];if(t.clientX-edge.x>80&&Math.abs(t.clientY-edge.y)<60)goBack();edge=null},{passive:true});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){renderAll();if(connected()&&!pushing)pullState();checkUpdate()}});

addEventListener('online',()=>{if(connected()&&!pushing)pullState()});
/* ---------- Höhen messen, iPhone-Höhe ---------- */
function fixH(){document.documentElement.style.setProperty('--app-h',(document.documentElement.clientHeight||innerHeight)+'px');
  document.documentElement.style.setProperty('--hdr',$('#hdr').getBoundingClientRect().height+'px');document.documentElement.style.setProperty('--tbh',$('#tabbar').getBoundingClientRect().height+'px');
  drawFlat();if(!$('#L-room').hidden)drawRoom();tabGlide()}
addEventListener('resize',fixH);addEventListener('orientationchange',()=>setTimeout(fixH,300));
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fixH);

/* ---------- Updates ---------- */
let swReg=null;function checkUpdate(){if(swReg)swReg.update().catch(()=>{})}
if('serviceWorker' in navigator){navigator.serviceWorker.register('sw.js').then(r=>{swReg=r;refreshSub()}).catch(()=>{});
  let reloaded=false;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(reloaded||STACK.length)return;reloaded=true;location.reload()})}

/* ---------- Start ---------- */
fixH();renderAll();tabState();
if(connected())pullState();
const qp=new URLSearchParams(location.search);if(qp.get('tab')==='water'){renderWater();showLayer('water')}
