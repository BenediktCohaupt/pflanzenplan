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
const okImg=u=>typeof u==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(u)&&u.length<60000; // nur eigene Vorschaubilder (240 px)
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
/* Bewegung per Feder statt fester CSS-Animation: startet an der sichtbaren Stelle, nimmt das Tempo (px/ms) mit und lässt sich jederzeit anhalten */
function glide(from,to,v,step,done){
  if(RM()){step(to);if(done)done();return ()=>{}}
  let x=from-to,u=v*1000,t0=0,id=0;const w=17; // kritisch gedämpft: kein Nachschwingen, etwa 0,35 s
  const f=t=>{const dt=t0?Math.min(.032,(t-t0)/1000):.016;t0=t;
    const e=Math.exp(-w*dt),c=u+w*x,nx=(x+c*dt)*e;u=(u-w*c*dt)*e;x=nx;
    if(Math.abs(x)<.5&&Math.abs(u)<20){step(to);id=0;if(done)done();return}
    step(to+x);id=requestAnimationFrame(f)};
  id=requestAnimationFrame(f);return ()=>{if(id)cancelAnimationFrame(id);id=0}}
const fling=v=>v*499;                                  // Auslauf nach dem Loslassen: (v/1000)·d/(1−d) mit d = 0,998
const rubber=(x,dim)=>x*dim*.55/(dim+.55*Math.abs(x)); // am Rand: je weiter gezogen, desto zäher
function speedo(){const a=[];return {add(x){const t=performance.now();a.push([t,x]);while(a.length>2&&t-a[0][0]>90)a.shift()},
  get(){if(a.length<2)return 0;const p=a[0],q=a[a.length-1];return performance.now()-q[0]>80?0:(q[1]-p[1])/Math.max(8,q[0]-p[0])}}}
// Verstecken mit Auslauf: hidden gilt sofort (Logik, Bedienung), die Klasse bye zeigt nur noch die Bewegung
function hide(el){if(el.hidden)return;el.hidden=true;el.classList.add('bye');clearTimeout(el.byeT);el.byeT=setTimeout(()=>el.classList.remove('bye'),260)}
function show(el){clearTimeout(el.byeT);el.classList.remove('bye');el.hidden=false}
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
const ICON={sun:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>',
  leaf:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21v-8"/><path d="M12 13c0-4 3-7 8-7 0 4-3 7-8 7z"/><path d="M12 15c0-3-2.5-5.5-7-5.5 0 3 2.5 5.5 7 5.5z"/></svg>',
  check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  pic:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/></svg>',
  leafOne:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19C5 10 10 5 20 4c-1 10-6 15-15 15z"/><path d="M5 19l8-8"/></svg>',
  flower:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="10" r="2.5"/><path d="M12 7.5C12 4 9 3 9 5.5S12 7.5 12 7.5zM12 7.5c0-3.5 3-4.5 3-2S12 7.5 12 7.5zM14.5 10c3.5 0 4.5 3 2 3s-2-3-2-3zM9.5 10c-3.5 0-4.5 3-2 3s2-3 2-3zM12 12.5V21M12 17c-2 0-3.5-1-4-2.5M12 18.5c2 0 3.5-1 4-2.5"/></svg>',
  cam:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>'};

// Kennung eines Vorschaubilds (nicht kryptografisch): gleicher Inhalt = gleiche Datei im Daten-Repo
function imgHash(u){let a=0xdeadbeef,b=0x41c6ce57;for(let i=0;i<u.length;i++){const c=u.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}
  a=Math.imul(a^(a>>>16),2246822507)^Math.imul(b^(b>>>13),3266489909);b=Math.imul(b^(b>>>16),2246822507)^Math.imul(a^(a>>>13),3266489909);
  return (b>>>0).toString(16).padStart(8,'0')+(a>>>0).toString(16).padStart(8,'0')}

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
  p.ih=p.img?imgHash(p.img):/^[0-9a-f]{16}$/.test(x.ih)?x.ih:'';
  return p;
}
const okEndpoint=u=>typeof u==='string'&&u.length<800&&/^https:\/\/[a-z0-9.-]+\.(push\.apple\.com|googleapis\.com|mozilla\.com|windows\.com|mozaws\.net)\//i.test(u);
const okB64u=(s,min,max)=>typeof s==='string'&&s.length>=min&&s.length<=max&&/^[A-Za-z0-9_\-=]+$/.test(s);
function cleanPush(x){
  const o={on:false,sub:null,pub:'',subPub:'',hour:9};if(!x||typeof x!=='object')return o;
  o.on=x.on===true; // ohne ausdrückliches Einschalten bleibt alles aus
  if(o.on&&x.sub&&okEndpoint(x.sub.endpoint)&&x.sub.keys&&okB64u(x.sub.keys.p256dh,40,200)&&okB64u(x.sub.keys.auth,8,60))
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
const rev={};function mark(k){dirty.add(k);rev[k]=(rev[k]||0)+1} // offen, bis genau dieser Stand hochgeladen ist
function saveLocal(){LS.set('state',S);LS.set('dirty',[...dirty])}
function change(key){mark(key);saveLocal();renderAll();schedulePush()}

// Pflanzen, die beim Anlegen nur Standardwerte bekamen, übernehmen neue Einträge der Pflegetabelle.
// Von Hand geänderte Werte bleiben unberührt.
function upgradeCare(){let n=0;for(const [id,p] of Object.entries(S.plants)){
  if(p.t!==CARE_DEF.t||String(p.l)!==String(CARE_DEF.l)||String(p.w)!==String(CARE_DEF.w))continue;
  const c=careFor(p.sci,p.gen,p.fam);if(!c)continue;p.l=[...c.l];p.w=[...c.w];p.t=c.t;
  if(RID[p.room])p.ok=assess(p.room,p.x,p.y,p.h,p.l).ok;mark('p:'+id);n++}return n}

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
const LOKAL='Nicht verbunden, speichert nur auf diesem Gerät';let syncState={cls:'',txt:LOKAL};
function syncUI(cls,txt){syncState={cls,txt};const e=$('#oSync');if(e){e.className='sync '+(cls||'');e.lastElementChild.textContent=txt}}
const zeitlimit=ms=>{const c=new AbortController();setTimeout(()=>c.abort(),ms);return c.signal};
function ghErr(s){return s===401?'Schlüssel ungültig oder abgelaufen':s===403?'Keine Berechtigung (Contents: Read and write?)':s===404?'Repository nicht gefunden':'GitHub-Fehler '+s}
async function gh(path,opt={}){
  let r;try{r=await fetch(`https://api.github.com/repos/${CFG.user}/${CFG.repo}${path}`,{cache:'no-store',signal:zeitlimit(45000),...opt,headers:{Authorization:'Bearer '+CFG.tok,Accept:'application/vnd.github+json',...(opt.headers||{})}})}catch(e){throw new Error('keine Verbindung zu GitHub')}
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
async function readFile(n){const r=await gh(`/contents/${n}?ref=${BR}`);if(r.status===404)return null;if(!r.ok)throw Object.assign(new Error(ghErr(r.status)),{status:r.status});let c=r.j.content;
  if(!c){const b=await gh('/git/blobs/'+r.j.sha);if(!b.ok)throw Object.assign(new Error(ghErr(b.status)),{status:b.status});c=b.j.content} // über 1 MB kommt der Inhalt nur so
  return{sha:r.j.sha,data:JSON.parse(b64d(c))}}
async function writeFile(n,data,prev,msg){const r=await gh(`/contents/${n}`,{method:'PUT',body:JSON.stringify({message:msg,branch:BR,content:b64e(JSON.stringify(data)),...(prev?{sha:prev}:{})})});if(r.ok)return r.j.content.sha;throw Object.assign(new Error(ghErr(r.status)),{status:r.status})}
function merge(remote){
  const m=cleanS(remote);
  for(const k of dirty){
    if(k==='push')m.push=S.push;
    else if(k.startsWith('p:')){const id=k.slice(2);if(S.plants[id])m.plants[id]=S.plants[id];else delete m.plants[id]}
  }
  // Vorschaubilder stehen nicht in state.json: vorhandene behalten, fehlende holt loadPhotos
  for(const [id,p] of Object.entries(m.plants)){const o=S.plants[id];if(!p.img&&o&&o.img&&(!p.ih||p.ih===o.ih)){p.img=o.img;p.ih=o.ih}}
  S=m;upgradeCare();
}
// Vorschaubilder liegen einzeln unter fotos/<Kennung>.jpg. So bleibt state.json klein
// (GitHub liefert Dateien über 1 MB nicht mehr mit Inhalt aus) und Abhaken lädt keine Bilder hoch.
let photoUp=new Set(LS.get('fotos',[]));
async function savePhotos(){
  // Nach jedem Bild neu nachsehen: während des Hochladens können Pflanzen dazukommen
  for(let p;p=Object.values(S.plants).find(x=>x.img&&!photoUp.has(x.ih));){
    for(let t=0;;t++){const r=await gh(`/contents/fotos/${p.ih}.jpg`,{method:'PUT',body:JSON.stringify({message:'Vorschaubild',branch:BR,content:p.img.split(',')[1]})});
      if(r.ok||r.status===422)break; // 422: Datei gibt es schon
      if(r.status!==409||t===2)throw Object.assign(new Error(ghErr(r.status)),{status:r.status})}
    photoUp.add(p.ih);LS.set('fotos',[...photoUp])}
}
async function loadPhotos(){
  let n=0;
  for(const [id,p] of Object.entries(S.plants)){if(p.img||!p.ih)continue;
    const r=await gh(`/contents/fotos/${p.ih}.jpg?ref=${BR}`);if(!r.ok||!r.j||!r.j.content)continue;
    const u='data:image/jpeg;base64,'+r.j.content.replace(/\s/g,''),q=S.plants[id];
    if(okImg(u)&&q&&!q.img&&q.ih===imgHash(u)){q.img=u;photoUp.add(q.ih);n++}}
  if(n){LS.set('fotos',[...photoUp]);saveLocal();renderAll()}
}
const forSync=()=>({...S,plants:Object.fromEntries(Object.entries(S.plants).map(([id,{img,...p}])=>[id,p])),at:new Date().toISOString()});
// Laden und Speichern laufen immer nacheinander, sonst überschreibt ein alter Stand den neuen
let job=Promise.resolve(),pulling=false,pushT=null;
const nacheinander=f=>job=job.then(f,f);
function schedulePush(){if(!connected()){syncUI('',LOKAL);return}syncUI('busy','Ungespeichert …');clearTimeout(pushT);pushT=setTimeout(pushState,1500)}
function pushState(){return nacheinander(doPush)}
function pullState(){if(!connected()||pulling)return job;pulling=true;return nacheinander(doPull).finally(()=>{pulling=false})}
async function doPull(){
  if(!connected())return;syncUI('busy','Lade …');
  try{await ensureBranch();const f=await readFile('state.json');
    if(f){sha=f.sha;merge(f.data);saveLocal();renderAll();await loadPhotos()}else{Object.keys(S.plants).forEach(id=>mark('p:'+id));mark('push')}
  }catch(e){syncUI('err',e.message);return}
  if(dirty.size)await doPush();else syncUI('ok','Synchronisiert');
}
async function doPush(){
  if(!connected()||!dirty.size)return;syncUI('busy','Speichere …');
  try{
    for(let t=0;t<3;t++){
      await savePhotos(); // danach ohne Pause weiter, damit Bilder und Stand zusammenpassen
      const sent=[...dirty].map(k=>[k,rev[k]]);
      try{sha=await writeFile('state.json',forSync(),sha,'Pflanzen aktualisiert')}
      catch(e){if(e.status!==409&&e.status!==422||t===2)throw e;
        const f=await readFile('state.json');sha=f?f.sha:null;if(f){merge(f.data);saveLocal();renderAll()}continue}
      // Erst jetzt gilt es als gespeichert, und nur, was seitdem nicht wieder geändert wurde
      for(const [k,v] of sent)if(rev[k]===v)dirty.delete(k);
      saveLocal();break;
    }
    if(dirty.size)schedulePush();else syncUI('ok','Synchronisiert');
  }catch(e){saveLocal();syncUI('err','Nicht gespeichert – '+e.message)}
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
function makeView(b,w,h,padPx,rot,top){top=top||0;h-=top;const bw=b[2]-b[0],bh=b[3]-b[1];
  const s=rot?Math.min((w-2*padPx)/bh,(h-2*padPx)/bw):Math.min((w-2*padPx)/bw,(h-2*padPx)/bh);
  let ox,oy;
  if(rot){ox=(w-bh*s)/2+b[3]*s;oy=(h-bw*s)/2+b[2]*s}else{ox=(w-bw*s)/2-b[0]*s;oy=(h-bh*s)/2+b[3]*s}
  oy+=top;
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
function drawStructure(c,v,opt){opt=opt||{};
  if(!opt.noFill){drawFloors(c,v);drawFurniture(c,v)}
  for(const o of PLAN.obstacles||[]){c.setLineDash([5,4]);c.strokeStyle='rgba(200,205,215,.55)';c.lineWidth=1.2;
    if(o.h!=null){rectPath(c,v,o.x0,o.y0,o.x1,o.y1);c.stroke()}else{c.lineWidth=3;line(c,v,[o.x0,o.vy],[o.x1,o.vy])}
    c.setLineDash([])}
  c.fillStyle='#d7d3cb';for(const w of PLAN.walls){rectPath(c,v,w[0],w[1],w[2],w[3]);c.fill()}
  c.lineCap='butt';
  for(const d of PLAN.doors){const gl=d.glass||d.drawGlass;c.strokeStyle=gl?'#9fd8ff':'#7b6c5c';c.lineWidth=Math.max(3,.16*v.s);line(c,v,d.a,d.b);
    if(gl){c.strokeStyle='#3f86c4';c.lineWidth=1;line(c,v,d.a,d.b)}}
  for(const f of PLAN.windows){c.strokeStyle='#bfe6ff';c.lineWidth=Math.max(3,.12*v.s);line(c,v,f.a,f.b);c.strokeStyle='#3f86c4';c.lineWidth=1;line(c,v,f.a,f.b)}
}
function drawNorth(c,v,x,y){const a=-PLAN.meta.north*Math.PI/180,nv=v.D(Math.sin(a),Math.cos(a)),ang=Math.atan2(nv[0],-nv[1]);
  c.save();c.translate(x,y);c.rotate(ang);
  c.fillStyle='#222228';c.beginPath();c.arc(0,0,17,0,7);c.fill();c.fillStyle='#e5484d';c.beginPath();c.moveTo(0,-12);c.lineTo(5,2);c.lineTo(-5,2);c.fill();
  c.fillStyle='#9aa1ad';c.beginPath();c.moveTo(0,12);c.lineTo(5,2);c.lineTo(-5,2);c.fill();
  c.rotate(-ang);c.fillStyle='#eef0f4';c.font='700 10px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('N',nv[0]*26,nv[1]*26);c.restore()}
// Pflanze als rundes Foto mit Statusring; Tropfen = heute gießen
const IMGC={};
function plantImg(id,p){if(!p.img)return null;let e=IMGC[id];if(e&&e.src===p.img)return e.ok?e.im:null;
  const im=new Image();e=IMGC[id]={src:p.img,im,ok:false};im.onload=()=>{e.ok=true;requestAnimationFrame(()=>{drawFlat();if(!$('#L-room').hidden)drawRoom()})};im.src=p.img;return null}
function plantDot(c,v,p,id,o){o=o||{};const [X,Y]=o.at||v.P(p.x,p.y),r=o.r||12;
  const ring=p.ok==='ok'?'#5fd38d':p.ok?'#ff7a66':'#9aa1ad';
  c.save();c.shadowColor='rgba(0,0,0,.55)';c.shadowBlur=8;c.shadowOffsetY=2;c.fillStyle=ring;c.beginPath();c.arc(X,Y,r+2.5,0,7);c.fill();c.restore();
  const im=plantImg(id,p);c.save();c.beginPath();c.arc(X,Y,r,0,7);c.clip();
  if(im){c.drawImage(im,X-r,Y-r,2*r,2*r)}
  else{const g=c.createRadialGradient(X-r*.3,Y-r*.4,1,X,Y,r);g.addColorStop(0,'#3d8f5f');g.addColorStop(1,'#1d4a31');c.fillStyle=g;c.fillRect(X-r,Y-r,2*r,2*r);
    const k=r/12;c.strokeStyle='#bff0d2';c.lineWidth=1.6*k;c.lineCap='round';c.beginPath();c.moveTo(X,Y+6*k);c.lineTo(X,Y-1*k);
    c.moveTo(X,Y+1*k);c.quadraticCurveTo(X+1*k,Y-6*k,X+6*k,Y-6*k);c.quadraticCurveTo(X+5*k,Y,X,Y+1*k);
    c.moveTo(X,Y+3*k);c.quadraticCurveTo(X-1*k,Y-3*k,X-5.5*k,Y-3*k);c.quadraticCurveTo(X-5*k,Y+2*k,X,Y+3*k);c.stroke()}
  c.restore();
  if(isDue(p)){const bx=X+r*.78,by=Y-r*.78,br=Math.max(6,r*.45);c.fillStyle='#0b0c10';c.beginPath();c.arc(bx,by,br+2,0,7);c.fill();
    c.fillStyle='#4aa3ff';c.beginPath();c.moveTo(bx,by-br*.95);c.bezierCurveTo(bx+br*.9,by,bx+br*.75,by+br*.85,bx,by+br*.85);c.bezierCurveTo(bx-br*.75,by+br*.85,bx-br*.9,by,bx,by-br*.95);c.fill()}

}

/* ---------- Böden und Möbel (nach Benedikts Fotos) ---------- */
// Musterkacheln in Metern; die Ansicht legt sie per Matrix in Plankoordinaten, damit sie mitdrehen
function rnd(seed){let s=seed;return()=>{s=(s*16807)%2147483647;return s/2147483647}}
const FLOORPAT={};
function floorTile(kind){
  if(FLOORPAT[kind])return FLOORPAT[kind];const PX=100;let m,cv,x;
  const mk=(wm,hm)=>{cv=document.createElement('canvas');cv.width=Math.round(wm*PX);cv.height=Math.round(hm*PX);x=cv.getContext('2d');m=wm};
  const R=rnd(kind.length*977+13);
  if(kind==='oak'){mk(2.4,.8);const H=20;for(let row=0;row<4;row++){const off=row%2?60:0;for(let k=-1;k<3;k++){const x0=k*120+off,l=150+R()*18-9;
      x.fillStyle=`hsl(${30+R()*5},${26+R()*8}%,${l/3.1}%)`;x.fillRect(x0,row*H,120,H);
      x.strokeStyle='rgba(60,40,20,.18)';x.lineWidth=1;for(let g=0;g<4;g++){const gy=row*H+3+R()*14;x.beginPath();x.moveTo(x0,gy);x.bezierCurveTo(x0+40,gy+R()*3-1.5,x0+80,gy+R()*3-1.5,x0+120,gy);x.stroke()}
      x.fillStyle='rgba(30,20,10,.45)';x.fillRect(x0,row*H,1,H)}
    x.fillStyle='rgba(30,20,10,.35)';x.fillRect(0,row*H,240,1)}}
  else if(kind==='tile'){mk(.4,.4);x.fillStyle='#8f959b';x.fillRect(0,0,40,40);for(let i=0;i<4;i++)for(let j=0;j<4;j++){x.fillStyle=`hsl(210,6%,${74+R()*4}%)`;x.fillRect(i*10+.6,j*10+.6,8.8,8.8)}}
  else if(kind==='dark'||kind==='light'){mk(1.2,.6);x.fillStyle=kind==='dark'?'#33363b':'#857d73';x.fillRect(0,0,120,60);
    for(let j=0;j<2;j++)for(let i=-1;i<2;i++){x.fillStyle=kind==='dark'?`hsl(220,4%,${29+R()*3}%)`:`hsl(32,9%,${55+R()*3}%)`;x.fillRect(i*60+(j?30:0)+.7,j*30+.7,58.6,28.6)}}
  else{mk(2,.58);for(let j=0;j<4;j++){x.fillStyle=`hsl(25,${28+R()*6}%,${26+R()*4}%)`;x.fillRect(0,j*14.5,200,14.5);x.fillStyle='rgba(0,0,0,.45)';x.fillRect(0,j*14.5,200,1.4);
      x.strokeStyle='rgba(0,0,0,.18)';for(let g=0;g<3;g++){const gy=j*14.5+3+g*4;x.beginPath();x.moveTo(0,gy);x.lineTo(200,gy);x.stroke()}x.fillStyle='rgba(0,0,0,.4)';x.fillRect(80+j*30,j*14.5,1.2,14.5)}}
  return FLOORPAT[kind]={cv,m,px:cv.width};
}
function floorFill(c,v,kind,rot){const t=floorTile(kind),p=c.createPattern(t.cv,'repeat'),k=t.m/t.px;
  const P0=v.P(0,0),EX=v.P(1,0),EY=v.P(0,1);let a=[EX[0]-P0[0],EX[1]-P0[1]],b=[EY[0]-P0[0],EY[1]-P0[1]];if(rot){const q=a;a=b;b=q}
  try{p.setTransform(new DOMMatrix([a[0]*k,a[1]*k,b[0]*k,b[1]*k,P0[0],P0[1]]))}catch(e){}return p}
// Dielen laufen in langen Räumen längs
const FLOOR_ROT={B:0,A:1,C:0,F:1,K:1,E:1,G:0,D:0};
function drawFloors(c,v,ids){for(const r of ROOMS){if(ids&&!ids.includes(r.id))continue;const kind=(PLAN.floor||{})[r.id]||'oak';polyPath(c,v,r.poly);c.fillStyle=floorFill(c,v,kind,FLOOR_ROT[r.id]);c.fill()}}
// Bildschirm-Rechteck eines Plan-Rechtecks und Blickrichtung ("vorne") eines Möbels
function sRect(v,r){const A=v.P(r[0],r[1]),B=v.P(r[2],r[3]);return {x:Math.min(A[0],B[0]),y:Math.min(A[1],B[1]),w:Math.abs(B[0]-A[0]),h:Math.abs(B[1]-A[1])}}
const DIRV={N:[0,1],S:[0,-1],E:[1,0],W:[-1,0]};
function sDir(v,f){const d=v.D(...(DIRV[f]||[0,-1]));return [Math.sign(Math.round(d[0])),Math.sign(Math.round(d[1]))]}
// Streifen eines Rechtecks an der Seite d (Bildschirmrichtung) mit Dicke t
function strip(q,d,t){return d[0]>0?{x:q.x+q.w-t,y:q.y,w:t,h:q.h}:d[0]<0?{x:q.x,y:q.y,w:t,h:q.h}:d[1]>0?{x:q.x,y:q.y+q.h-t,w:q.w,h:t}:{x:q.x,y:q.y,w:q.w,h:t}}
function inset(q,a){return {x:q.x+a,y:q.y+a,w:Math.max(0,q.w-2*a),h:Math.max(0,q.h-2*a)}}
function rr(c,q,rad,fill,stroke,lw){c.beginPath();if(c.roundRect)c.roundRect(q.x,q.y,q.w,q.h,Math.min(rad,q.w/2,q.h/2));else c.rect(q.x,q.y,q.w,q.h);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=lw||1;c.stroke()}}
function circ(c,x,y,r,fill,stroke,lw){c.beginPath();c.arc(x,y,Math.max(.5,r),0,7);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=lw||1;c.stroke()}}
function drawFurniture(c,v,room){
  const s=v.s;
  for(const f of PLAN.furn||[]){
    if(room){const pt=f.r?[(f.r[0]+f.r[2])/2,(f.r[1]+f.r[3])/2]:f.c;if(!SUN.inPoly(pt,RID[room].poly))continue}
    const q=f.r?sRect(v,f.r):null,fd=f.f?sDir(v,f.f):[0,1],bd=[-fd[0],-fd[1]],side=fd[0]?[0,1]:[1,0];
    const depth=q?(fd[0]?q.w:q.h):0,len=q?(fd[0]?q.h:q.w):0;
    c.save();
    const shadow=b=>{c.shadowColor='rgba(0,0,0,.45)';c.shadowBlur=b*s;c.shadowOffsetY=.03*s};const noSh=()=>{c.shadowColor='transparent';c.shadowBlur=0;c.shadowOffsetY=0};
    switch(f.t){
      case 'rug':if(f.c==='zebra'){rr(c,q,.03*s,'#e8e4dc');c.save();c.beginPath();c.rect(q.x,q.y,q.w,q.h);c.clip();c.strokeStyle='#17181a';c.lineWidth=.07*s;const long=q.w>q.h,L=long?q.w:q.h,n=Math.round(L/(.17*s));
          for(let i=1;i<n;i++){const t=i/n;c.beginPath();if(long){const X=q.x+t*q.w;c.moveTo(X-.05*s,q.y);c.quadraticCurveTo(X+.06*s,q.y+q.h/2,X-.04*s,q.y+q.h)}else{const Y=q.y+t*q.h;c.moveTo(q.x,Y-.05*s);c.quadraticCurveTo(q.x+q.w/2,Y+.06*s,q.x+q.w,Y-.04*s)}c.stroke()}
          c.lineWidth=.05*s;c.beginPath();long?(c.moveTo(q.x,q.y+q.h/2),c.lineTo(q.x+q.w,q.y+q.h/2)):(c.moveTo(q.x+q.w/2,q.y),c.lineTo(q.x+q.w/2,q.y+q.h));c.stroke();c.restore()}
        else rr(c,q,.04*s,f.c);break;
      case 'rugr':{const [X,Y]=v.P(...f.c);circ(c,X,Y,f.rad*s,'#d9d1c2');circ(c,X,Y,f.rad*s*.86,null,'rgba(120,110,95,.35)',.02*s);break}
      case 'sofa':{shadow(.08);rr(c,q,.08*s,'#b7ab95');noSh();rr(c,strip(q,bd,depth*.26),.06*s,'#a69a84');
        const ar=len*.08;rr(c,strip(q,side,ar),.05*s,'#a69a84');rr(c,strip(q,[-side[0],-side[1]],ar),.05*s,'#a69a84');
        c.strokeStyle='rgba(80,70,55,.45)';c.lineWidth=1;for(const t of [1/3,2/3]){c.beginPath();if(fd[0]){const Y=q.y+ar+(q.h-2*ar)*t;c.moveTo(q.x,Y);c.lineTo(q.x+q.w,Y)}else{const X=q.x+ar+(q.w-2*ar)*t;c.moveTo(X,q.y);c.lineTo(X,q.y+q.h)}c.stroke()}
        const pl=strip(q,bd,depth*.45);rr(c,{x:pl.x+(fd[0]?0:len*.12),y:pl.y+(fd[0]?len*.12:0),w:fd[0]?pl.w:len*.16,h:fd[0]?len*.16:pl.h},.04*s,'#d8cfbd');
        const ts=strip(q,[-side[0],-side[1]],len*.28);rr(c,ts,.05*s,'#1d1e22');break}
      case 'armchair':{shadow(.06);rr(c,q,.1*s,'#c2b47a');noSh();rr(c,strip(q,bd,depth*.3),.08*s,'#ad9f66');rr(c,strip(q,side,len*.16),.06*s,'#ad9f66');rr(c,strip(q,[-side[0],-side[1]],len*.16),.06*s,'#ad9f66');break}
      case 'sideboard':case 'dresser':case 'night':{shadow(.05);rr(c,q,.02*s,f.t==='night'?'#4b3324':'#5b3b29');noSh();rr(c,inset(q,.03*s),.015*s,null,'rgba(255,220,180,.12)',1);
        if(f.tv){const tvq=strip(q,bd,depth*.35);const tq=fd[0]?{x:tvq.x,y:tvq.y+q.h*.12,w:tvq.w,h:q.h*.76}:{x:tvq.x+q.w*.12,y:tvq.y,w:q.w*.76,h:tvq.h};rr(c,inset(tq,depth*.08),.01*s,'#0c0d10')}break}
      case 'console':{c.strokeStyle='#2a2c30';c.lineWidth=.04*s;rr(c,inset(q,.02*s),.01*s,'rgba(60,62,68,.5)','#2a2c30',.035*s);break}
      case 'shelf':{rr(c,q,.01*s,'rgba(160,166,172,.35)','#a0a6ac',.03*s);c.strokeStyle='#a0a6ac';c.lineWidth=1;c.beginPath();c.moveTo(q.x,q.y);c.lineTo(q.x+q.w,q.y+q.h);c.moveTo(q.x+q.w,q.y);c.lineTo(q.x,q.y+q.h);c.stroke();break}
      case 'basket':{const [X,Y]=v.P(...f.c);shadow(.05);circ(c,X,Y,f.rad*s,'#4f5257');noSh();circ(c,X,Y,f.rad*s*.72,'#d9d2c4');break}
      case 'dining':{const [X,Y]=v.P(...f.c),R=f.rad*s;for(let k=0;k<4;k++){const a=Math.PI/4+k*Math.PI/2,cx=X+Math.cos(a)*R*1.18,cy=Y+Math.sin(a)*R*1.18;
          c.save();c.translate(cx,cy);c.rotate(a);shadow(.04);rr(c,{x:-.22*s,y:-.21*s,w:.44*s,h:.42*s},.06*s,'#1b1c1f');noSh();rr(c,{x:.13*s,y:-.21*s,w:.09*s,h:.42*s},.03*s,'#2b2d31');c.restore()}
        shadow(.06);circ(c,X,Y,R,'#3b2a21');noSh();circ(c,X,Y,R*.92,null,'rgba(255,220,180,.10)',1);break}
      case 'bistro':{const [X,Y]=v.P(...f.c),R=f.rad*s;for(const a of [Math.PI*.15,Math.PI*1.15]){const cx=X+Math.cos(a)*R*1.5,cy=Y+Math.sin(a)*R*1.5;rr(c,{x:cx-.2*s,y:cy-.2*s,w:.4*s,h:.4*s},.04*s,'#8a6a4a','#5d4630',1)}
        shadow(.04);circ(c,X,Y,R,'#a07a55');noSh();break}
      case 'desk':case 'deskw':{shadow(.05);rr(c,q,.02*s,f.t==='desk'?'#1f2024':'#a27d58');noSh();
        if(f.mon){const m=strip(q,bd,depth*.22);const mq=fd[0]?{x:m.x,y:m.y+q.h*.15,w:m.w*.6,h:q.h*.7}:{x:m.x+q.w*.15,y:m.y+m.h*.25,w:q.w*.7,h:m.h*.55};rr(c,mq,.01*s,'#3a4a6a')}break}
      case 'ochair':{const [X,Y]=v.P(...f.c);shadow(.05);circ(c,X,Y,f.rad*s,'#2c2e33');noSh();circ(c,X,Y,f.rad*s*.6,'#3d4046');break}
      case 'tall':case 'cabinet':{shadow(.06);rr(c,q,.02*s,'#1c1d21');noSh();c.strokeStyle='rgba(255,255,255,.08)';c.lineWidth=1;const n=Math.max(2,Math.round(Math.max(q.w,q.h)/(.4*s)));c.beginPath();
        for(let i=1;i<n;i++){if(q.w>q.h){const X=q.x+q.w*i/n;c.moveTo(X,q.y);c.lineTo(X,q.y+q.h)}else{const Y=q.y+q.h*i/n;c.moveTo(q.x,Y);c.lineTo(q.x+q.w,Y)}}c.stroke();break}
      case 'pouf':{shadow(.04);rr(c,q,.08*s,'#d6cfc2');noSh();c.strokeStyle='rgba(120,110,95,.4)';c.lineWidth=1;const n=4;c.beginPath();for(let i=1;i<n;i++){if(q.w>q.h){const X=q.x+q.w*i/n;c.moveTo(X,q.y);c.lineTo(X,q.y+q.h)}else{const Y=q.y+q.h*i/n;c.moveTo(q.x,Y);c.lineTo(q.x+q.w,Y)}}c.stroke();break}
      case 'mirror':{rr(c,q,0,'#111214');break}
      case 'counter':{shadow(.05);rr(c,q,.01*s,'#a47a4c');noSh();rr(c,strip(q,fd,.03*s),0,'#e9e9e6');
        if(f.hob){const h=sRect(v,[f.r[0]+.05,f.hob-.3,f.r[2]-.05,f.hob+.3]);rr(c,h,.02*s,'#111214');for(const [a,b] of [[.28,.28],[.72,.28],[.28,.72],[.72,.72]])circ(c,h.x+h.w*a,h.y+h.h*b,Math.min(h.w,h.h)*.16,null,'#4a4c50',1)}
        if(f.sink){const h=sRect(v,[f.r[0]+.08,f.sink-.25,f.r[2]-.08,f.sink+.25]);rr(c,h,.04*s,'#b9bdc1','#8d9195',1);rr(c,inset(h,.04*s),.03*s,'#9ea3a8')}break}
      case 'fridge':{shadow(.07);rr(c,q,.02*s,'#aeb2b6');noSh();rr(c,inset(q,.04*s),.01*s,null,'rgba(0,0,0,.15)',1);break}
      case 'tub':{shadow(.04);rr(c,q,.06*s,'#eceeee');noSh();rr(c,inset(q,.07*s),.2*s,'#dde5ea');break}
      case 'sink':{rr(c,q,.05*s,'#eceeee');const b=inset(q,.07*s);c.beginPath();c.ellipse(b.x+b.w/2,b.y+b.h/2,b.w/2,b.h/2,0,0,7);c.fillStyle='#d6dde2';c.fill();break}
      case 'wc':{const t=strip(q,bd,depth*.3);rr(c,t,.03*s,'#eceeee');const bq=strip(q,fd,depth*.72);c.beginPath();c.ellipse(bq.x+bq.w/2,bq.y+bq.h/2,bq.w/2,bq.h/2,0,0,7);c.fillStyle='#eceeee';c.fill();c.strokeStyle='#c6cbcf';c.stroke();break}
      case 'shower':{rr(c,q,.03*s,'#e6e9ea');rr(c,inset(q,.05*s),.03*s,null,'#c4c9cc',1);const [X,Y]=[q.x+q.w*.3,q.y+q.h*.6];circ(c,X,Y,.035*s,'#9aa0a4');break}
      case 'bed':{shadow(.08);rr(c,q,.04*s,'#5e6166');noSh();const m=inset(q,.05*s);rr(c,m,.04*s,'#e4e0d8');
        const hb=strip(q,bd,.1*s);rr(c,hb,.03*s,'#8e9298');
        const pz=strip(m,bd,depth*.2);const pa=fd[0]?[{x:pz.x,y:pz.y+pz.h*.06,w:pz.w,h:pz.h*.4},{x:pz.x,y:pz.y+pz.h*.54,w:pz.w,h:pz.h*.4}]:[{x:pz.x+pz.w*.06,y:pz.y,w:pz.w*.4,h:pz.h},{x:pz.x+pz.w*.54,y:pz.y,w:pz.w*.4,h:pz.h}];
        for(const p of pa)rr(c,inset(p,.03*s),.05*s,'#f1eee8','#cfc9be',1);
        const du=strip(m,fd,depth*.7);rr(c,du,.05*s,'#2e5d5a');c.strokeStyle='rgba(180,220,210,.18)';c.lineWidth=1;for(let i=1;i<6;i++){c.beginPath();if(fd[0]){const X=du.x+du.w*i/6;c.moveTo(X,du.y);c.lineTo(X,du.y+du.h)}else{const Y=du.y+du.h*i/6;c.moveTo(du.x,Y);c.lineTo(du.x+du.w,Y)}c.stroke()}break}
      case 'rack':{rr(c,q,.01*s,'rgba(235,235,235,.85)');const R2=rnd(7),n=Math.round(len/(.05*s));for(let i=1;i<n-1;i++){c.strokeStyle=`hsl(${R2()*360},${20+R2()*25}%,${25+R2()*35}%)`;c.lineWidth=Math.max(1,.03*s);c.beginPath();
          if(fd[0]){const Y=q.y+q.h*i/n;c.moveTo(q.x+q.w*.15,Y);c.lineTo(q.x+q.w*.85,Y)}else{const X=q.x+q.w*i/n;c.moveTo(X,q.y+q.h*.15);c.lineTo(X,q.y+q.h*.85)}c.stroke()}break}
      case 'lounge':{shadow(.06);rr(c,q,.05*s,'#3d4046');noSh();c.strokeStyle='rgba(255,255,255,.12)';c.lineWidth=1;const R3=rnd(3);for(let i=0;i<9;i++){c.beginPath();const x0=q.x+R3()*q.w,y0=q.y+R3()*q.h;c.moveTo(x0,y0);c.quadraticCurveTo(x0+R3()*20-10,y0+R3()*20-10,x0+R3()*30-15,y0+R3()*30-15);c.stroke()}break}
    }
    c.restore();
  }
}

function labelPill(c,t,x,y,fs){const w=c.measureText(t).width;c.fillStyle='rgba(11,12,16,.72)';c.beginPath();c.roundRect?c.roundRect(x-5,y-3,w+10,fs+6,(fs+6)/2):c.rect(x-5,y-3,w+10,fs+6);c.fill();c.fillStyle='#eef0f4';c.fillText(t,x,y)}
// Pflanzen, die sich auf dem Bildschirm überlappen, werden zu einer Gruppe mit Zahl zusammengefasst
function groupPlants(v,list,r){const g=[];
  for(const [id,p] of list){const [X,Y]=v.P(p.x,p.y);let best=null,bd=r*2.1;for(const q of g){const d=Math.hypot(q.X-X,q.Y-Y);if(d<bd){bd=d;best=q}}
    if(best){best.items.push([id,p]);const n=best.items.length;best.X+=(X-best.X)/n;best.Y+=(Y-best.Y)/n}else g.push({X,Y,items:[[id,p]]})}
  // zweiter Durchgang: Gruppen, die nach dem Verschieben noch überlappen, zusammenlegen
  for(let i=0;i<g.length;i++)for(let j=g.length-1;j>i;j--)if(Math.hypot(g[i].X-g[j].X,g[i].Y-g[j].Y)<r*2.1){g[i].items.push(...g[j].items);g.splice(j,1)}
  return g}
function drawPlants(c,v,list,r,opt){opt=opt||{};const g=groupPlants(v,list,r),placed=(opt.avoid||[]).slice();
  for(const q of g){placed.push({x:q.X-r-4,y:q.Y-r-4,w:2*r+8,h:2*r+8})}
  for(const q of g){
    if(q.items.length===1){const [id,p]=q.items[0];plantDot(c,v,p,id,{r,at:[q.X,q.Y]})}
    else{const n=q.items.length;q.items.slice(0,3).reverse().forEach(([id,p],k,arr)=>{const off=(arr.length-1-k)*r*.45;plantDot(c,v,p,id,{r,at:[q.X-off,q.Y]})});
      const bx=q.X+r*.85,by=q.Y-r*.85,bad=q.items.some(([,p])=>p.ok&&p.ok!=='ok');circ(c,bx,by,9,'#0b0c10');circ(c,bx,by,7.5,bad?'#ff7a66':'#eef0f4');
      c.fillStyle='#0b0c10';c.font='800 10px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(String(n),bx,by+.5)}
    if(opt.labels){const t=q.items.length>1?`${q.items.length} Pflanzen`:(q.items[0][1].n.length>14?q.items[0][1].n.slice(0,13)+'…':q.items[0][1].n);
      c.font='500 11px system-ui,sans-serif';const tw=c.measureText(t).width+12,th=17;
      const cand=[[q.X-tw/2,q.Y+r+4],[q.X-tw/2,q.Y-r-4-th],[q.X+r+4,q.Y-th/2],[q.X-r-4-tw,q.Y-th/2]];
      const hit=a=>placed.some(b=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y)||a.x<2||a.y<2||a.x+a.w>opt.w-2||a.y+a.h>opt.h-2;
      for(const [lx,ly] of cand){const a={x:lx,y:ly,w:tw,h:th};if(hit(a))continue;placed.push(a);
        c.fillStyle='rgba(11,12,16,.78)';c.beginPath();c.roundRect?c.roundRect(a.x,a.y,a.w,a.h,8):c.rect(a.x,a.y,a.w,a.h);c.fill();c.fillStyle='#eef0f4';c.textAlign='left';c.textBaseline='middle';c.fillText(t,a.x+6,a.y+th/2+.5);break}}}
  return g}
function hitGroup(g,sx,sy,r){let hit=null,bd=r+10;for(const q of g||[]){const d=Math.hypot(q.X-sx,q.Y-sy);if(d<bd){bd=d;hit=q}}return hit}
// Auswahl, wenn mehrere Pflanzen an einer Stelle stehen
function openPick(q,x,y){const el=$('#pick');
  el.innerHTML=`<div class="pt">${q.items.length} Pflanzen hier</div>`+q.items.map(([id,p])=>`<button class="pi" data-pick="${id}">${thumbHTML(p)}<span><b>${esc(p.n)}</b><small>${badgeHTML(p)}</small></span></button>`).join('');
  show(el);const W=Math.min(280,innerWidth-24),H=el.offsetHeight;el.style.width=W+'px';
  el.style.left=Math.max(12,Math.min(innerWidth-W-12,x-W/2))+'px';el.style.top=Math.max(12,Math.min(innerHeight-H-12,y+16))+'px';el.style.transformOrigin=`${x-el.offsetLeft}px ${y-el.offsetTop}px`;
  el.onclick=e=>{const b=e.target.closest('[data-pick]');if(!b)return;closePick();openCard(b.dataset.pick,b.querySelector('.thumb'))}}
function closePick(){const el=$('#pick');if(el&&!el.hidden){hide(el);return true}return false}
document.addEventListener('pointerdown',e=>{const el=$('#pick');if(el&&!el.hidden&&!el.contains(e.target))setTimeout(closePick,0)},true);
let flatG=null,roomG=null;
/* ---------- Wohnung (Draufsicht gesamt) ---------- */
let flatV=null;
function drawFlat(){
  const cv=$('#flat');const {c,w,h}=fitCanvas(cv);c.clearRect(0,0,w,h);if(w<10||h<10)return;
  const v=flatV=makeView(FLAT_B,w,h,20,ROT());drawStructure(c,v);
  c.textAlign='center';c.textBaseline='middle';
  c.textAlign='left';c.textBaseline='top';
  const plist=Object.entries(S.plants).filter(([,p])=>p.room),occ=groupPlants(v,plist,11).map(q=>({x:q.X-11-4-(q.items.length>1?11:0),y:q.Y-11-10,w:22+8+(q.items.length>1?22:0),h:22+14}));
  for(const r of ROOMS){const L=r.lab,sp=(L?[[L[0],L[1]],[L[2],L[1]],[L[2],L[3]],[L[0],L[3]]]:r.poly).map(q=>v.P(q[0],q[1])),b=bboxOf(sp),bw=b[2]-b[0]-12;
    let fs=13;c.font=`500 ${fs}px system-ui,sans-serif`;while(c.measureText(r.name).width>bw&&fs>8){fs--;c.font=`500 ${fs}px system-ui,sans-serif`}
    if(c.measureText(r.name).width>bw){ // schmaler Raum: senkrecht beschriften
      const bh=b[3]-b[1]-12;fs=12;c.font=`500 ${fs}px system-ui,sans-serif`;if(c.measureText(r.name).width>bh||bw<10)continue;
      c.save();c.translate(b[0]+(b[2]-b[0])/2-fs/2,b[3]-8);c.rotate(-Math.PI/2);labelPill(c,r.name,0,0,fs);c.restore();continue}
    // Beschriftung in eine Ecke des Raums, die nicht von Pflanzen belegt ist
    const tw=c.measureText(r.name).width+10,th=fs+6,pad=r.outdoor?7:9;
    const cand=[[b[0]+8,b[1]+pad],[b[2]-8-tw+5,b[1]+pad],[b[0]+8,b[3]-pad-th+3],[b[2]-8-tw+5,b[3]-pad-th+3]];
    for(const fy of [.5,.25,.75,0,1])for(const fx of [.5,0,1])cand.push([b[0]+8+(b[2]-b[0]-11-tw)*fx,b[1]+pad+(b[3]-b[1]-2*pad-th+3)*fy]);
    const free=([x,y])=>!occ.some(o=>x-5<o.x+o.w&&x-5+tw>o.x&&y-3<o.y+o.h&&y-3+th>o.y);
    const pos=cand.find(free);if(pos)labelPill(c,r.name,pos[0],pos[1],fs);else{c.globalAlpha=.85;labelPill(c,r.name,cand[0][0],cand[0][1],fs);c.globalAlpha=1}}
  flatG=drawPlants(c,v,plist,11);
  drawNorth(c,v,w-28,30);
}
function tapFlat(e){
  const r=$('#flat').getBoundingClientRect(),sx=e.clientX-r.left,sy=e.clientY-r.top;if(!flatV)return;
  const q=hitGroup(flatG,sx,sy,11);
  if(q){if(q.items.length===1)openCard(q.items[0][0],null,{x:e.clientX,y:e.clientY});else openPick(q,e.clientX,e.clientY);return}
  const [x,y]=flatV.inv(sx,sy);const room=ROOMS.find(o=>SUN.inPoly([x,y],o.poly));
  if(room){setOrigin(e.clientX,e.clientY);openRoom(room.id,{})}
}


/* ---------- Raum mit Sonnensimulation ---------- */
// Im Vordergrund steht die Lichtverteilung eines Monats (heatImage). Der Sonnenlauf (RS.sun) liegt nur auf Wunsch dezent darüber.
const MONTHS=['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
const RS={room:null,month:new Date().getMonth(),min:720,play:null,sun:false,heatCache:{},place:null,mark:null,sugg:null,onPlace:null};
function simDate(){return new Date(new Date().getFullYear(),RS.month,15,0,RS.min)} // Monatsmitte steht für den Monat
function roomBox(r){const b=bboxOf(r.poly);const m=r.outdoor?.5:1.1;return [b[0]-m,b[1]-m,b[2]+m,b[3]+m]}
let roomV=null;
const ROOMC={};const OFF={};function offCanvas(k,w,h){let o=OFF[k];if(!o){o=OFF[k]=document.createElement('canvas')}if(o.width!==w||o.height!==h){o.width=w;o.height=h}const x=o.getContext('2d');x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,w,h);return {o,x}}
// Plan-Raster (i = x, j = y) → Bildschirm als affine Abbildung, damit ein kleines Bild weich hochskaliert werden kann
function gridTransform(c,v,x0,y0,cell){const P0=v.P(x0,y0),PX=v.P(x0+cell,y0),PY=v.P(x0,y0+cell);c.transform(PX[0]-P0[0],PX[1]-P0[1],PY[0]-P0[0],PY[1]-P0[1],P0[0],P0[1])}
// Lichtverteilung: mittlere Sonnenstunden je 20-cm-Feld, als kleines Bild berechnet und weich gezeichnet.
// Feste Skala über alle Monate, damit man sie vergleichen kann; die Legende (#sLeg) nutzt dieselben Farben.
const RAMP=[[0,[16,20,40,.62]],[.5,[74,46,48,.62]],[1.5,[158,84,34,.68]],[3,[232,142,38,.76]],[4.5,[255,200,72,.84]],[6,[255,240,178,.9]]];
$('#sLeg').style.background=`linear-gradient(90deg,${RAMP.map(([h,c])=>`rgb(${c.slice(0,3)}) ${h/6*100}%`).join(',')})`;
function heatImage(r,z,month){
  const ops=SUN.lights(PLAN,r.id),md=SUN.monthDirs(PLAN,new Date().getFullYear(),month);let max=0;
  const b=bboxOf(r.poly),cell=.2,nx=Math.ceil((b[2]-b[0])/cell)+2,ny=Math.ceil((b[3]-b[1])/cell)+2,x0=b[0]-cell,y0=b[1]-cell;
  const val=new Float32Array(nx*ny).fill(-1);
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){const pt=[x0+(i+.5)*cell,y0+(j+.5)*cell,z];if(!SUN.inPoly(pt,r.poly))continue;max=Math.max(max,val[j*nx+i]=SUN.monthSun(PLAN,r,ops,pt,md))}
  // Felder außerhalb mit dem nächsten Nachbarn füllen, damit der Rand beim Hochskalieren nicht dunkel ausfranst
  for(let it=0;it<3;it++){const cp=val.slice();for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){if(cp[j*nx+i]>=0)continue;let s=0,n=0;
    for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=i+di,bb=j+dj;if(a<0||bb<0||a>=nx||bb>=ny)continue;const q=cp[bb*nx+a];if(q>=0){s+=q;n++}}if(n)val[j*nx+i]=s/n}}
  const {o,x}=offCanvas('heat'+r.id+z,nx,ny),id=x.createImageData(nx,ny);
  for(let k=0;k<nx*ny;k++){const h=Math.max(0,val[k]);let A=RAMP[0],B=RAMP[RAMP.length-1];for(let q=0;q<RAMP.length-1;q++)if(h>=RAMP[q][0]&&h<=RAMP[q+1][0]){A=RAMP[q];B=RAMP[q+1];break}
    const t=h>=B[0]?1:(h-A[0])/(B[0]-A[0]||1),m=(u,w)=>u+(w-u)*t,ix=k*4;id.data[ix]=m(A[1][0],B[1][0]);id.data[ix+1]=m(A[1][1],B[1][1]);id.data[ix+2]=m(A[1][2],B[1][2]);id.data[ix+3]=255*m(A[1][3],B[1][3])}
  x.putImageData(id,0,0);const im=document.createElement('canvas');im.width=nx;im.height=ny;im.getContext('2d').drawImage(o,0,0);
  return {im,x0,y0,cell,max}}
// Sonnenflecken exakt: jedes Fenster wird entlang der Sonnenrichtung auf die gewählte Höhe projiziert.
// Das Fenster wird in kleine Streifen geteilt, damit der Balkon darüber und der Sichtschutz Schatten werfen.
function sunPatches(x,v,r,d,z,k){
  const col=f=>`rgba(255,255,255,${Math.min(1,f*k).toFixed(3)})`;
  const proj=(wx,wy,wz)=>{const t=(wz-z)/d[2];return v.P(wx-d[0]*t,wy-d[1]*t)};
  const quad=(pts,f)=>{x.fillStyle=col(f);x.strokeStyle=x.fillStyle;x.lineWidth=1;x.beginPath();pts.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]));x.closePath();x.fill();x.stroke()};
  if(r.outdoor){if(d[0]<=.02)return;
    polyPath(x,v,r.poly);x.fillStyle=col(1);x.fill();
    x.globalCompositeOperation='destination-out';
    for(const o of PLAN.obstacles||[]){let pts;
      if(o.h!=null){if(o.h<=z)continue;const t=(o.h-z)/d[2];pts=[[o.x0,o.y0],[o.x1,o.y0],[o.x1,o.y1],[o.x0,o.y1]].map(q=>v.P(q[0]-d[0]*t,q[1]-d[1]*t))}
      else{const zl=Math.max(o.z0,z);if(zl>=o.z1)continue;pts=[[o.x0,zl],[o.x1,zl],[o.x1,o.z1],[o.x0,o.z1]].map(q=>proj(q[0],o.vy,q[1]))}
      quad(pts,1-o.tr)}
    x.globalCompositeOperation='source-over';return}
  const ops=SUN.lights(PLAN,r.id),NU=24,NV=16;
  for(const o of ops){const n=o._n||(o._n=SUN.outward(o,r));if(d[0]*n[0]+d[1]*n[1]<=.02)continue;
    const zl=Math.max(o.z0,z+.01);if(zl>=o.z1)continue;
    const W=(u,wz)=>[o.a[0]+(o.b[0]-o.a[0])*u,o.a[1]+(o.b[1]-o.a[1])*u,wz];
    for(let i=0;i<NU;i++){const u0=i/NU,u1=(i+1)/NU;let run=null;
      const flush=(zb)=>{if(run&&run.f>.02){const A=W(u0,run.z),B=W(u1,run.z),C=W(u1,zb),D=W(u0,zb);quad([proj(...A),proj(...B),proj(...C),proj(...D)],run.f)}};
      for(let j=0;j<NV;j++){const za=zl+(o.z1-zl)*j/NV,zc=za+(o.z1-zl)/NV/2,w=W((u0+u1)/2,zc);
        const f=Math.round(SUN.obst([w[0]+n[0]*.02,w[1]+n[1]*.02,zc],d,PLAN.obstacles)*20)/20;
        if(!run||run.f!==f){flush(za);run={z:za,f}}}
      flush(o.z1)}}
}
function drawRoom(){
  const r=RID[RS.room];if(!r)return;const cv=$('#rcv');const {c,w,h}=fitCanvas(cv);c.clearRect(0,0,w,h);if(w<10||h<10)return;
  const dpr=cv.width/w;
  const v=roomV=makeView(roomBox(r),w,h-(RS.place?36:0),16,ROT(),52);
  const t=simDate(),s=SUN.pos(t,PLAN.meta.lat,PLAN.meta.lon),d=SUN.dir(s,PLAN.meta.north),ops=SUN.lights(PLAN,r.id),up=RS.sun&&s.alt>0;
  const z=RS.place?HEIGHTS[RS.place.h].z:.05,k=.55*Math.min(1,s.alt/20+.35);
  // Sonne weit weg am Bildrand, in ihrer Himmelsrichtung
  const sd=v.D(d[0],d[1]),L=Math.hypot(sd[0],sd[1])||1,ux=sd[0]/L,uy=sd[1]/L,cx=w/2,cy=h/2,m=20;
  const tx=ux?((ux>0?w-m:m)-cx)/ux:1e9,ty=uy?((uy>0?h-m:64)-cy)/uy:1e9,tt=Math.min(Math.abs(tx),Math.abs(ty)),sx=cx+ux*tt,sy=cy+uy*tt;
  // Alles, was sich beim Sonnenlauf nicht ändert, liegt fertig in zwei Bildern: unter und über dem Sonnenschleier
  const hk=r.id+RS.month+z,hm=RS.heatCache[hk]||(RS.heatCache[hk]=heatImage(r,z,RS.month)),k0=[hk,cv.width,cv.height,!!RS.place].join();
  if(ROOMC.k!==k0){ROOMC.k=k0;
    const {o:un,x:u}=offCanvas('unter',cv.width,cv.height);u.setTransform(dpr,0,0,dpr,0,0);u.fillStyle='#0d0f14';u.fillRect(0,0,w,h);
    // Böden und Möbel wie in echt; Nachbarräume stark, der Raum selbst leicht abgedunkelt (Schatten)
    drawFloors(u,v);drawFurniture(u,v);
    for(const q of ROOMS){polyPath(u,v,q.poly);u.fillStyle=q.id===r.id?'rgba(6,8,18,.45)':'rgba(11,12,16,.5)';u.fill()}
    u.save();polyPath(u,v,r.poly);u.clip();gridTransform(u,v,hm.x0,hm.y0,hm.cell);u.imageSmoothingEnabled=true;u.imageSmoothingQuality='high';u.drawImage(hm.im,0,0);u.restore();
    // Wände, Türen, Fenster; der Rest der Wohnung blendet mit Abstand zum Raum fast ganz aus
    const {o:ub,x:b}=offCanvas('ueber',cv.width,cv.height);b.setTransform(dpr,0,0,dpr,0,0);drawStructure(b,v,{room:r.id,noFill:true});
    const {o:fo,x:fx}=offCanvas('fade',cv.width,cv.height);fx.setTransform(dpr,0,0,dpr,0,0);fx.fillStyle='rgba(11,12,16,.96)';fx.fillRect(0,0,w,h);
    fx.globalCompositeOperation='destination-out';fx.lineJoin='round';const wall=Math.max(6,.3*v.s);
    for(let i=24;i>=1;i--){polyPath(fx,v,r.poly);fx.lineWidth=wall*2+i*i*.15;fx.strokeStyle='rgba(0,0,0,.075)';fx.stroke()}
    polyPath(fx,v,r.poly);fx.lineWidth=wall*2;fx.strokeStyle='#000';fx.stroke();fx.fillStyle='#000';fx.fill();fx.globalCompositeOperation='source-over';
    b.setTransform(1,0,0,1,0,0);b.drawImage(fo,0,0);ROOMC.un=un;ROOMC.ub=ub}
  const lege=im=>{c.save();c.setTransform(1,0,0,1,0,0);c.drawImage(im,0,0);c.restore()};
  lege(ROOMC.un);
  // Sonnenlauf: nur ein heller Schleier dort, wo die Sonne gerade hinfällt
  if(up){const {o:mk,x}=offCanvas('sun',cv.width,cv.height);x.setTransform(dpr,0,0,dpr,0,0);
    x.save();polyPath(x,v,r.poly);x.clip();sunPatches(x,v,r,d,z,1);x.restore();
    c.save();c.setTransform(1,0,0,1,0,0);c.globalAlpha=.3;c.drawImage(mk,0,0);c.restore()}
  lege(ROOMC.ub);
  // Kleine Sonne am Rand zeigt, woher das Licht kommt
  if(up){const y=Math.hypot(sx-w+30,sy-82)<38?122:sy;circ(c,sx,y,11,'rgba(255,207,74,.22)');circ(c,sx,y,5,'#ffe9a8')} // nicht auf den Kompass
  roomG=drawPlants(c,v,Object.entries(S.plants).filter(([id,p])=>p.room===r.id&&!(RS.place&&RS.place.id===id)),14,{labels:true,w,h,avoid:[{x:0,y:0,w,h:56},{x:w*.15,y:h-40,w:w*.7,h:40},{x:w-64,y:54,w:64,h:56}]});
  if(RS.sugg&&RS.sugg.room===r.id){const [X,Y]=v.P(RS.sugg.x,RS.sugg.y);c.strokeStyle='#5fd38d';c.lineWidth=2;c.setLineDash([4,4]);c.beginPath();c.arc(X,Y,18,0,7);c.stroke();c.setLineDash([]);c.fillStyle='#5fd38d';c.font='700 11px system-ui,sans-serif';c.textAlign='center';c.textBaseline='alphabetic';c.fillText('Vorschlag',X,Y-24)}
  if(RS.mark){const [X,Y]=v.P(RS.mark.x,RS.mark.y);c.save();c.shadowColor='rgba(0,0,0,.6)';c.shadowBlur=8;c.fillStyle='#5fd38d';c.beginPath();c.arc(X,Y,13,0,7);c.fill();c.restore();c.strokeStyle='#fff';c.lineWidth=2.5;c.beginPath();c.arc(X,Y,13,0,7);c.stroke();
    c.fillStyle='#06170d';c.beginPath();c.arc(X,Y,4,0,7);c.fill()}
  drawNorth(c,v,w-30,82);
  $('#tTxt').textContent=pad(Math.floor(RS.min/60))+':'+pad(RS.min%60);
  const none=hm.max<.05;$('#sLegW').hidden=none;$('#sNone').hidden=!none;
  if(none)$('#sNone').textContent=r.outdoor||ops.length?`Im ${MONTHS[RS.month]} keine direkte Sonne`:'Ohne Fenster, keine direkte Sonne';
}
function compass(az){return ['Norden','Nordosten','Osten','Südosten','Süden','Südwesten','Westen','Nordwesten'][Math.round(az/45)%8]}
function setMonth(m){RS.month=(m+12)%12;$('#mName').textContent=MONTHS[RS.month];$('#mNow').hidden=RS.month!==new Date().getMonth();setSunRange();drawRoom()}
// Regler nur von Sonnenauf- bis Sonnenuntergang des Monats
function setSunRange(){const t=simDate(),a=sunrise(t),b=sunset(t),e=$('#tRange');e.min=a;e.max=b;RS.min=Math.min(b,Math.max(a,RS.min));e.value=RS.min}
function showSun(on){stopPlay();RS.sun=on;$('#sunOpen').hidden=on;$('#sunRow').hidden=!on}
function openRoom(id,opt){
  RS.room=id;showSun(false);RS.sugg=opt.sugg||null;RS.place=opt.place||null;RS.mark=opt.mark||null;RS.onPlace=opt.onPlace||null;
  RS.min=720;
  $('#rT').textContent=RID[id].name;$('#verdictBox').innerHTML=opt.verdict||'';
  $('#hSeg').hidden=!RS.place;$('#placeHint').hidden=!RS.place;$('#roomFoot').hidden=!RS.place;
  if(RS.place){document.querySelectorAll('#hSeg button').forEach(b=>b.classList.toggle('on',+b.dataset.h===RS.place.h))}
  else{const ph=$('#placeHint');ph.textContent='Nochmal auf den Raum tippen zum Verlassen';ph.hidden=false;clearTimeout(RS.hintT);RS.hintT=setTimeout(()=>{if(!RS.place)ph.hidden=true},2600)}
  setMonth(new Date().getMonth());showLayer('room');requestAnimationFrame(drawRoom);
}
function stopPlay(){if(RS.play){clearInterval(RS.play);RS.play=null;$('#play').innerHTML='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5v14l12-7z"/></svg>';$('#play').setAttribute('aria-label','Sonnenlauf abspielen')}}
function startPlay(){showSun(true);
  const e=$('#tRange');if(RS.min>=+e.max-10)RS.min=+e.min; // am Ende von vorn, sonst weiter ab der gewählten Uhrzeit
  $('#play').innerHTML='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';$('#play').setAttribute('aria-label','Pause');
  RS.play=setInterval(()=>{RS.min=Math.min(+e.max,RS.min+10);e.value=RS.min;drawRoom();if(RS.min>=+e.max)stopPlay()},90);
}
function sunrise(t){for(let m=0;m<1440;m+=5){const d=new Date(t);d.setHours(0,m,0,0);if(SUN.pos(d,PLAN.meta.lat,PLAN.meta.lon).alt>0)return m}return 360}
function sunset(t){for(let m=1435;m>0;m-=5){const d=new Date(t);d.setHours(0,m,0,0);if(SUN.pos(d,PLAN.meta.lat,PLAN.meta.lon).alt>0)return m}return 1200}
function tapRoom(e){
  if(!roomV)return;
  if(!RS.place){const rc=$('#rcv').getBoundingClientRect(),sx=e.clientX-rc.left,sy=e.clientY-rc.top;const q=hitGroup(roomG,sx,sy,14);
    if(q){if(q.items.length===1)openCard(q.items[0][0],null,{x:e.clientX,y:e.clientY});else openPick(q,e.clientX,e.clientY);return}
    stopPlay();hideLayer('room');return}if(RS.play)stopPlay();const r=$('#rcv').getBoundingClientRect();const [x,y]=roomV.inv(e.clientX-r.left,e.clientY-r.top);
  const room=RID[RS.room];if(!SUN.inPoly([x,y],room.poly)){toast('Bitte innerhalb des Raums tippen');return}
  RS.mark={x:num(x,-20,20),y:num(y,-20,20)};haptic(8);$('#hSeg').hidden=false;$('#rfMain').disabled=false;$('#placeHint').textContent='Platz gesetzt – antippen zum Verschieben';$('#rfMain').hidden=false;$('#roomFoot').hidden=false;$('#rfMain').textContent='Standort prüfen';$('#rfMain').dataset.mode='check';$('#rfMain').classList.add('acc');$('#verdictBox').innerHTML='';drawRoom();
}

/* ---------- Ebenen-Stapel ---------- */
const STACK=[];let lastO={x:innerWidth/2,y:innerHeight};
function setOrigin(x,y){lastO={x,y}}
const scrollMem={};
function showLayer(name){
  const el=$('#L-'+name);if(!el)return;
  if(STACK.includes(name)){STACK.splice(STACK.indexOf(name),1)}
  STACK.push(name);
  document.querySelectorAll('.layer.bye').forEach(e=>e.style.zIndex=29);STACK.forEach((n,i)=>{$('#L-'+n).style.zIndex=30+i});
  if(el.hidden){const hdr=$('#hdr').getBoundingClientRect().height;el.style.setProperty('--ox',lastO.x+'px');el.style.setProperty('--oy',(lastO.y-hdr)+'px');
    el.classList.add('enter');show(el);requestAnimationFrame(()=>requestAnimationFrame(()=>el.classList.remove('enter')));
    const lb=el.querySelector('.lb');if(lb&&scrollMem[name])lb.scrollTop=scrollMem[name]}
  tabState();
}
function hideLayer(name,ohne){ // ohne = Ebene ist schon aus dem Bild geschoben
  const el=$('#L-'+name);if(!el||el.hidden)return;const lb=el.querySelector('.lb');if(lb)scrollMem[name]=lb.scrollTop;
  if(ohne)el.hidden=true;else hide(el);const i=STACK.indexOf(name);if(i>=0)STACK.splice(i,1);if(name==='room'){stopPlay();RS.place=null;RS.mark=null;RS.sugg=null}tabState()}
function topLayer(){if(!$('#roomDlg').hidden)return 'dlg';if(CARD)return 'card';return STACK[STACK.length-1]||null}
function goBack(ohne){if(closePick())return;const t=topLayer();
  if(t==='dlg'){hide($('#roomDlg'));return}
  if(t==='card'){if($('#flip').classList.contains('turned')){$('#flip').classList.remove('turned');cardHint()}else closeCard()}
  else if(t==='scan'){stopIdentify();if(SC.step===1&&SC.img&&!SC.edit){SC.img=null;SC.thumb=null;renderScan()}else if(SC.step>1&&SC.step<5&&!SC.edit){SC.step--;renderScan()}else hideLayer('scan',ohne)}
  else if(t)hideLayer(t,ohne);
}
function closeAllLayers(){hide($('#roomDlg'));if(CARD)closeCard();[...STACK].forEach(hideLayer)}
function tabGlide(){const t=[...document.querySelectorAll('.tabbar .tb')],i=t.findIndex(b=>b.classList.contains('on')&&!b.classList.contains('tbscan')),ind=$('.tabbar .tbi');
  ind.style.opacity=i<0?'0':'1';if(i>=0)ind.style.setProperty('--i',i)}
function tabState(){const base=STACK.filter(n=>['list','water','opts','scan'].includes(n)).pop()||null;
  const m={tHome:!base,tList:base==='list'||base==='scan'&&!!SC.edit,tWater:base==='water',tOpts:base==='opts',tScan:base==='scan'&&!SC.edit};
  for(const [id,on] of Object.entries(m))$('#'+id).classList.toggle('on',on);tileState();tabGlide();$('#hdN').textContent=STACK.includes('room')&&RID[RS.room]?RID[RS.room].name:'Wohnung'}
// Titel im Kopf: Übersicht der Räume. Beim Festlegen eines Platzes wechselt sie den Raum dafür.
function openRooms(){const place=STACK.includes('room')&&RS.place,cur=STACK.includes('room')?RS.room:'';
  const n=id=>Object.values(S.plants).filter(p=>p.room===id).length,z=k=>k?`${k} ${k===1?'Pflanze':'Pflanzen'}`:'keine Pflanzen';
  $('#rdL').innerHTML=(place?'':`<button class="all${cur?'':' on'}" data-goroom="">Ganze Wohnung<small>${z(Object.keys(S.plants).length)}</small></button>`)
    +ROOMS.map(r=>`<button data-goroom="${r.id}" class="${cur===r.id?'on':''}">${esc(r.name)}<small>${z(n(r.id))}</small></button>`).join('');
  show($('#roomDlg'))}
function goRoom(id){const place=STACK.includes('room')&&RS.place;hide($('#roomDlg'));
  if(place){if(id!==RS.room)placeInRoom(id);return}
  if(!id){closeAllLayers();return}
  const b=$('#hdT').getBoundingClientRect();setOrigin(b.left+40,b.bottom);[...STACK].filter(l=>l!=='room').forEach(l=>hideLayer(l));openRoom(id,{})}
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
function tileState(){document.querySelectorAll('.money button').forEach(b=>b.classList.toggle('on',STACK.includes('list')&&b.dataset.lv===LVF))}
function renderHead(){
  const ps=Object.values(S.plants),tot=ps.length,due=ps.filter(isDue).length,bad=ps.filter(p=>p.ok&&p.ok!=='ok').length,fine=tot-due;
  const pct=tot?Math.round(fine/tot*100):0;
  $('#cnt').textContent=fine;$('#tot').textContent=tot;$('#pct').textContent=tot?pct+' %':'';
  $('#pg').style.setProperty('--p',pct/100);$('#pg').classList.toggle('full',tot>0&&fine===tot);$('#pg').setAttribute('aria-valuenow',pct);
  $('#kAll').textContent=tot;$('#kDue').textContent=due;$('#kDue').className=due?'due':'';$('#kBad').textContent=bad;$('#kBad').className=bad?'warn':'';
  tileState();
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
  $('#lvList').innerHTML=ids.length?ids.map(id=>{const p=S.plants[id];return `<div class="li" data-id="${id}">${thumbHTML(p)}<button class="t" data-open="${id}"><b>${esc(p.n)}</b><span class="rb">${esc(RID[p.room]?RID[p.room].name:'ohne Platz')} ${badgeHTML(p)}</span></button><span class="p" style="color:${isDue(p)?'#9fd0ff':'var(--mute)'}">${esc(dueTxt(p))}</span></div>`}).join('')
    :`<div class="empty"><b>${Object.keys(S.plants).length?'Nichts gefunden':'Noch keine Pflanzen'}</b>${Object.keys(S.plants).length?'Suche ändern oder oben auf „Pflanzen“ tippen.':'Tippe unten auf den grünen Knopf, um die erste Pflanze anzulegen.'}</div>`;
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
  const push=S.push.on&&!S.push.sub?`<div class="status err">Die Gieß-Mitteilungen sind nicht mehr verbunden. <button class="ib" id="goPush" style="margin-top:6px;width:100%">In den Optionen neu verbinden</button></div>`:'';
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
let CARD=null,SEQ=[],closeT=0; // SEQ = Reihenfolge zum Blättern, so wie die Liste sie gerade zeigt
function cardRect(){const oben=parseFloat(getComputedStyle($('#hdr')).paddingTop)+56, // Platz für den ×-Knopf unter dem sicheren Rand
  W=Math.min(innerWidth-32,420),H=Math.min(innerHeight-oben-90,600);return {l:(innerWidth-W)/2,t:Math.max(oben,(innerHeight-H-56)/2),w:W,h:H}}
function cardHint(){const f=$('#flip'),h=$('#fHint'),R=cardRect(),show=!!CARD&&!f.classList.contains('turned');h.style.top=(R.t+R.h+14)+'px';h.classList.toggle('on',show)}
function put(f,R){Object.assign(f.style,{left:R.l+'px',top:R.t+'px',width:R.w+'px',height:R.h+'px'})}
let cardPt=null;const zu=(r,R)=>`translate(${r.left-R.l}px,${r.top-R.t}px) scale(${r.width/R.w},${r.height/R.h})`;
// Von wo die Karte wächst und wohin sie zurückgeht: Vorschaubild in der offenen Liste, sonst die angetippte Stelle
function cardHome(id){const n=STACK[STACK.length-1],el=(n==='list'||n==='water')&&$(`#L-${n} .li[data-id="${id}"] .thumb`);if(el){const r=el.getBoundingClientRect();if(r.bottom>0&&r.top<innerHeight)return r}
  return cardPt&&cardPt.id===id?cardPt:null}
function openCard(id,fromEl,pt){
  if(!S.plants[id])return;clearTimeout(closeT);swStill();CARD=id;const f=$('#flip'),R=cardRect();
  const l=fromEl&&fromEl.closest('#lvList,#wBody');SEQ=l?[...l.querySelectorAll('.li')].map(e=>e.dataset.id):Object.keys(S.plants);
  const src=fromEl?fromEl.getBoundingClientRect():{left:(pt?pt.x:innerWidth/2)-20,top:(pt?pt.y:innerHeight/2)-20,width:40,height:40};
  cardPt={id,left:src.left,top:src.top,width:src.width,height:src.height};
  renderCard();f.classList.remove('turned','bye');put(f,R);f.style.transition='none';f.style.opacity='';f.style.transform=RM()?'none':zu(src,R);
  f.hidden=false;$('#ov').hidden=false;$('#ovx').hidden=false;
  requestAnimationFrame(()=>requestAnimationFrame(()=>{if(CARD!==id)return;f.style.transition='';f.style.transform='none';$('#ov').classList.add('on')}));
  cardHint();LS.set('last',id);
}
function closeCard(){if(!CARD)return;const f=$('#flip'),R=cardRect();if(swGo)swTake();swStill();const r=cardHome(CARD);CARD=null;
  f.classList.add('bye');f.classList.remove('turned');$('#ov').classList.remove('on');$('#ovx').hidden=true;cardHint();void f.offsetWidth;f.style.transition='';
  if(RM())f.style.opacity='0';else if(r)f.style.transform=zu(r,R);else{f.style.transform=`translate(${R.w*.2}px,${R.h*.2}px) scale(.6)`;f.style.opacity='0'}
  clearTimeout(closeT);closeT=setTimeout(()=>{f.hidden=true;$('#ov').hidden=true;f.style.opacity=''},RM()?180:430)}
function frontHTML(id){const p=S.plants[id];
  return `<div class="ph" ${p.img?`style="background-image:url('${p.img}')"`:''}>${p.img?'':ICON.leaf}</div><div class="cap"><b>${esc(p.n)}</b><span>${esc(RID[p.room]?RID[p.room].name:'ohne Platz')} · ${esc(dueTxt(p))}</span></div>`}
function backHTML(id){const p=S.plants[id],L=x=>LVL[x];
  return `<h3>${esc(p.n)}</h3><div class="sub">${esc(p.sci||'Art unbekannt')}</div>${badgeHTML(p)} ${isDue(p)?'<span class="badge b-w">heute gießen</span>':''}
    <div class="boxes"><div><span>Gießen</span><b>alle ${interval(p)} T.</b></div><div><span>Sonne (März)</span><b>${p.sunH.toFixed(1).replace('.',',')} h</b></div><div><span>Nächstes Mal</span><b>${isDue(p)?'Heute':esc(dFmt.format(parseDay(nextDay(p))))}</b></div></div>
    <dl class="kv"><dt>Platz</dt><dd>${esc(RID[p.room]?RID[p.room].name:'–')}, ${esc(HEIGHTS[p.h].n)}</dd><dt>Mag</dt><dd>${esc(L(p.l[0]))}${p.l[1]!==p.l[0]?' bis '+esc(L(p.l[1])):''}</dd>
    <dt>Gießabstand</dt><dd>Sommer ${p.w[0]} Tage, Winter ${p.w[1]} Tage</dd><dt>Zuletzt</dt><dd>${p.last?esc(dFmt.format(parseDay(p.last))):'noch nie'}</dd>${p.fam?`<dt>Familie</dt><dd>${esc(p.fam)}</dd>`:''}</dl>
    <p class="hint">${esc(p.t)}</p>
    <div class="acts"><button class="ib acc" data-c="water">${p.last===today()?'Heute gegossen ✓':'Gegossen'}</button><button class="ib" data-c="sim">Sonne ansehen</button><button class="ib" data-c="move">Platz ändern</button><button class="ib" data-c="edit">Werte anpassen</button></div>
    <div class="dz"><button class="ib wide danger hold" data-del>Halten: Pflanze löschen</button><p class="hint">Löscht die Pflanze und ihre Erinnerung. Du kannst es danach kurz rückgängig machen.</p></div>`}
function renderCard(){
  const id=CARD,p=S.plants[id];if(!p)return;
  $('#fFront').innerHTML=frontHTML(id);$('#fBack').innerHTML=backHTML(id);
  PIX.get(id).then(u=>{if(u&&CARD===id){const ph=$('#fFront .ph');if(ph)ph.style.backgroundImage=`url("${u}")`}});
  holdBtn($('#fBack [data-del]'),'Zum Löschen gedrückt halten',()=>{const bak=S.plants[id];closeCard();delete S.plants[id];dropPix(id);change('p:'+id);
    toastAct(`${bak.n} gelöscht`,'Rückgängig',()=>{S.plants[id]=bak;change('p:'+id)})});
}
/* Wischen auf der Karte: hängt am Finger, nimmt Schwung mit, federt am Ende und lässt sich mitten in der Bewegung greifen.
   Links und rechts liegen die Nachbarkarten (#gPrev, #gNext) außerhalb des Bildes bereit. */
let swX=0,swD=0,swStop=null,swGo=0,swJust=-1e4;
const nb=d=>{const i=SEQ.indexOf(CARD);if(i<0)return null;for(let k=i+d;k>=0&&k<SEQ.length;k+=d)if(S.plants[SEQ[k]])return SEQ[k];return null};
function swPos(x){swX=x;for(const [q,o] of [['#flip',0],['#gPrev',-swD],['#gNext',swD]]){const e=$(q);e.style.transition='none';e.style.transform=`translateX(${x+o}px)`}}
function swReady(){const R=cardRect(),turned=$('#flip').classList.contains('turned');swD=Math.max(R.w+16,(innerWidth+R.w)/2+16);
  for(const [q,d] of [['#gPrev',-1],['#gNext',1]]){const g=$(q),id=nb(d);g.hidden=!id;if(!id)continue;put(g,R);
    g.innerHTML=turned?`<div class="face back" style="transform:none">${backHTML(id)}</div>`:`<div class="face front">${frontHTML(id)}</div>`}}
function swStill(){if(swStop)swStop();swStop=null;swGo=0;swX=0;$('#gPrev').hidden=$('#gNext').hidden=true;$('#flip').classList.remove('sw')}
function swTake(){const id=nb(swGo);swGo=0;if(!id)return;CARD=id;renderCard();$('#fBack').scrollTop=0;cardHint();LS.set('last',id)}
// Laufende Bewegung anhalten und an der sichtbaren Stelle übernehmen
function swGrab(){if(swStop){swStop();swStop=null}if(swGo){const d=swGo;swTake();swX+=d*swD}swReady();swPos(swX)}
function swipeCard(dir,v){if(dir)haptic(8);swGo=dir;let fertig=false; // bei reduzierter Bewegung ist glide() sofort fertig, dann nichts zum Anhalten merken
  const halt=glide(swX,-dir*swD,v,swPos,()=>{fertig=true;swStop=null;if(!CARD)return;if(dir)swTake();swStill();$('#flip').style.transform='none'});if(!fertig)swStop=halt}
function jumpCard(d){if(!nb(d))return;swStill();$('#flip').style.transition='none';$('#flip').style.transform='none';swGo=d;swTake()} // Pfeiltasten: ohne Bewegung
{let g=null;const f=$('#flip'),fang=e=>{g.h=true;f.classList.add('sw');try{f.setPointerCapture(e.pointerId)}catch(x){}};
  const down=e=>{if(!e.isPrimary||e.button||!CARD||e.target.closest('.hold'))return;g={id:e.pointerId,x:e.clientX,y:e.clientY,x0:0,h:false,sp:speedo()};
    if(swStop){swGrab();g.x0=swX;fang(e)}};
  const move=e=>{if(!g||g.id!==e.pointerId)return;const dx=e.clientX-g.x,dy=e.clientY-g.y;
    if(!g.h){if(Math.abs(dx)<10&&Math.abs(dy)<10)return;if(Math.abs(dx)<=Math.abs(dy)){g=null;return}swGrab();g.x=e.clientX;g.x0=swX;fang(e);g.sp.add(e.clientX);return}
    g.sp.add(e.clientX);let x=g.x0+dx;if((x<0&&!nb(1))||(x>0&&!nb(-1)))x=rubber(x,innerWidth);swPos(x)};
  const up=e=>{if(!g||g.id!==e.pointerId)return;const o=g;g=null;
    if(!o.h){if(e.type==='pointerup'&&!e.target.closest('button')){ohneKlick();if(e.target.id==='ov')closeCard();else if(!f.classList.contains('turned')){f.classList.add('turned');cardHint()}}return}
    swJust=performance.now();if(!CARD)return;
    const v=e.type==='pointerup'?o.sp.get():0,to=swX+fling(v),dir=to<-swD/2&&swX<o.x0?1:to>swD/2&&swX>o.x0?-1:0;swipeCard(dir&&nb(dir)?dir:0,v)};
  for(const q of ['#flip','#ov']){const e=$(q);e.addEventListener('pointerdown',down);e.addEventListener('pointermove',move);e.addEventListener('pointerup',up);e.addEventListener('pointercancel',up)}
  // Antippen zählt schon beim Loslassen: kurz nach einem Wisch liefert der Browser keinen Klick. Ein Klick, der doch noch folgt, zählt nicht.
  const ohneKlick=()=>{swJust=performance.now()+240};document.addEventListener('pointerdown',()=>{swJust=-1e4},true); // ein neuer Tipp zählt wieder
  $('#ovx').addEventListener('pointerup',e=>{if(e.isPrimary&&!e.button){ohneKlick();goBack()}});
  document.addEventListener('click',e=>{if(performance.now()-swJust<60){e.stopPropagation();e.preventDefault()}},true)}
function cardAct(a){const id=CARD,p=S.plants[id];if(!p)return;
  if(a==='water'){water(id);renderCard();return}
  closeCard();
  if(a==='sim'&&!RID[p.room]){toast('Lege zuerst einen Platz fest');a='move'}
  if(a==='sim'){const as=assess(p.room,p.x,p.y,p.h,p.l);openRoom(p.room,{mark:{x:p.x,y:p.y},verdict:verdictHTML(as,p,false)})}
  if(a==='move'){startScan({edit:id,step:3})}
  if(a==='edit'){startScan({edit:id,step:6})}
}
/* ---------- Fotos in voller Größe: nur auf diesem Handy (IndexedDB), nicht im Sync ---------- */
const PIX=(()=>{let dbp=null;
  const open=()=>dbp||(dbp=new Promise((res,rej)=>{const r=indexedDB.open('pp-fotos',1);r.onupgradeneeded=()=>r.result.createObjectStore('f');r.onsuccess=()=>res(r.result);r.onerror=()=>{dbp=null;rej(r.error)}}));
  const tx=async(mode,fn)=>{const db=await open();return new Promise((res,rej)=>{const t=db.transaction('f',mode),q=fn(t.objectStore('f'));t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error)})};
  const okBig=u=>typeof u==='string'&&u.length<4e6&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(u);
  return {get:async id=>{try{const u=await tx('readonly',st=>st.get(id));return okBig(u)?u:''}catch(e){return ''}},
    set:(id,u)=>okBig(u)?tx('readwrite',st=>st.put(u,id)).catch(()=>{}):Promise.resolve(),
    del:id=>tx('readwrite',st=>st.delete(id)).catch(()=>{})}})();

// Fotos gelöschter Pflanzen entfernen, sobald „Rückgängig“ vorbei ist (spätestens beim nächsten Start)
function sweepPix(){const l=LS.get('delpix',[]);if(!Array.isArray(l)||!l.length)return;l.forEach(id=>{if(!S.plants[id])PIX.del(id)});LS.del('delpix')}
let sweepT=null;function dropPix(id){LS.set('delpix',[...LS.get('delpix',[]),id]);clearTimeout(sweepT);sweepT=setTimeout(sweepPix,9000)}

/* ---------- Scannen & Anlegen ---------- */
const SC={step:1,img:null,thumb:null,organ:'auto',res:null,pick:null,room:null,h:1,x:null,y:null,as:null,sugg:null,edit:null,busy:false,err:''};
let scanRun=0,scanAbort=null;function stopIdentify(){scanRun++;SC.busy=false;if(scanAbort){scanAbort.abort();scanAbort=null}}
function startScan(o){
  stopIdentify();
  o=o||{};Object.assign(SC,{step:o.step||1,img:null,thumb:null,organ:'auto',res:null,pick:null,room:null,h:1,x:null,y:null,as:null,sugg:null,edit:o.edit||null,busy:false,err:''});
  if(SC.edit){const p=S.plants[SC.edit];SC.pick={n:p.n,sci:p.sci,gen:p.gen,fam:p.fam,l:[...p.l],w:[...p.w],t:p.t};SC.room=p.room;SC.h=p.h;SC.x=p.x;SC.y=p.y;SC.thumb=p.img}
  closeAllLayers();
  if(SC.step===3&&SC.room){renderScan();showLayer('scan');placeInRoom(SC.room);return}
  renderScan();showLayer('scan');
}
function stepsHTML(){const k=SC.step===1?(SC.img?2:1):Math.min(SC.step+1,5);return `<div class="steps" aria-hidden="true">${[1,2,3,4,5].map(i=>`<i class="${i<=k?'on':''}"></i>`).join('')}</div><div class="stn">Schritt ${k} von 5</div>`}
function renderScan(){
  const B=$('#scBody'),F=$('#scFoot');F.innerHTML='';F.hidden=false;
  $('#scT').textContent=SC.edit?(SC.step===6?'Werte anpassen':'Platz ändern'):'Neue Pflanze';
  if(SC.step===1&&!SC.img){
    // Schritt 1: nur das Foto
    B.innerHTML=stepsHTML()+`<div class="scw">
      <button class="shot" id="scShot" aria-label="Foto aufnehmen"><span class="ph0"><span class="ico">${ICON.cam}</span><b>Pflanze fotografieren</b><span>Ein Blatt oder die Blüte formatfüllend, bei gutem Licht</span></span></button>
      <div class="src2"><button class="ib" id="scCam">${ICON.cam}Kamera</button><button class="ib" id="scPick">${ICON.pic}Mediathek</button></div>
      <div class="err">${esc(SC.err)}</div>
      <button class="lnk" id="scHand">Ohne Foto: Namen selbst eingeben</button></div>`;
    F.hidden=true;
  }else if(SC.step===1){
    // Schritt 2: Was ist auf dem Foto?
    const why=!CFG.pnKey?'Für die Erkennung fehlt der Pl@ntNet-Schlüssel (Optionen). Du kannst den Namen auch von Hand eingeben.':'';
    const OPT=[['auto','Ganze Pflanze','Die Pflanze ist komplett oder größtenteils zu sehen',ICON.leaf],['leaf','Blatt','Ein einzelnes Blatt füllt das Bild',ICON.leafOne],['flower','Blüte','Eine Blüte ist deutlich zu sehen',ICON.flower]];
    B.innerHTML=stepsHTML()+`<div class="scw">
      <div class="phrow"><img class="phs" src="${SC.img}" alt="Dein Foto"><div><b>Was ist auf dem Foto?</b><p class="hint" style="margin:4px 0 0">Damit erkennt Pl@ntNet die Pflanze sicherer.</p></div></div>
      <div class="orgs" role="radiogroup" aria-label="Was ist auf dem Foto">${OPT.map(([k,n,d,ic])=>`<button role="radio" aria-checked="${SC.organ===k}" data-organ="${k}" class="org${SC.organ===k?' on':''}"><span class="oi">${ic}</span><span class="ot"><b>${n}</b><small>${d}</small></span><span class="ock">${ICON.check}</span></button>`).join('')}</div>
      <div class="err">${esc(SC.err)}</div>
      <button class="lnk" id="scRe">Anderes Foto wählen</button>
      <p class="hint" style="text-align:center">Das Foto geht zur Erkennung an Pl@ntNet und bleibt sonst auf diesem Handy. Nur ein kleines Vorschaubild wird mit dem privaten Daten-Repo synchronisiert.</p></div>`;
    F.innerHTML=`<div class="fcol">${why?`<div class="why">${esc(why)}</div>`:''}<button class="ib acc wide" id="scGo" ${why?'disabled':''}>Weiter: Pflanze erkennen</button>${why||SC.err?'<button class="ib wide" id="scHand">Namen selbst eingeben</button>':''}</div>`;
  }else if(SC.step===2){
    if(SC.busy){B.innerHTML=stepsHTML()+`<div class="campre"><img class="prev" src="${SC.img}" alt="Dein Foto"><div class="row"><span class="spin"></span> Pl@ntNet erkennt die Pflanze …</div></div>`;F.hidden=true;return}
    const list=(SC.res||[]).map((r,i)=>{const c=careFor(r.sci,r.gen,r.fam);return `<button class="li" data-res="${i}" style="border-left:0;border-right:0;border-top:0;background:none;text-align:left"><span class="thumb">${ICON.leaf}</span><span class="t"><b>${esc(r.common||(c?c.n:r.sci))}</b><span>${esc(r.sci)}${c?'':' · keine Pflegedaten, Standardwerte'}</span></span><span class="badge ${r.score>=.5?'b-ok':r.score>=.2?'b-mid':'b-n'}">${Math.round(r.score*100)} %</span></button>`}).join('');
    B.innerHTML=stepsHTML()+(SC.img?`<div class="scw"><img class="prev sm" src="${SC.img}" alt="Dein Foto"></div>`:'')
      +(SC.res?`<p class="hint">Welche ist es? Die Prozentzahl zeigt, wie sicher sich Pl@ntNet ist.</p>${list||'<div class="empty"><b>Keine Pflanze erkannt</b>Versuche ein schärferes Foto von einem einzelnen Blatt oder gib den Namen von Hand ein.</div>'}`:'')
      +`<label class="f" for="scName">Name von Hand (z. B. Monstera, Efeutute)</label><input id="scName" maxlength="60" list="careList" autocomplete="off"><datalist id="careList">${[...new Set(Object.values(CARE).map(c=>c.n))].sort().map(n=>`<option value="${esc(n)}">`).join('')}</datalist><div class="err" id="scNameErr"></div>`;
    F.innerHTML=`<button class="ib" id="scBack1">Zurück</button><button class="ib acc" id="scNameGo">Mit diesem Namen weiter</button>`;
  }else if(SC.step===3){
    B.innerHTML=stepsHTML()+`<p class="hint">Wo steht ${esc(SC.pick?SC.pick.n:'die Pflanze')}? Wähle den Raum, danach tippst du den genauen Platz an.</p><div class="rooms">${ROOMS.map(r=>`<button data-room="${r.id}" class="${SC.room===r.id?'on':''}">${esc(r.name)}<small>${esc(roomHint(r))}</small></button>`).join('')}</div>`;
    F.hidden=true;
  }else if(SC.step===4){
    B.innerHTML=stepsHTML()+`<div class="campre"><span class="spin"></span><b>Sonne wird simuliert …</b><p>Ich rechne aus, wie viel Licht der Platz im Frühjahr, Sommer und Winter bekommt.</p></div>`;F.hidden=true;
  }else if(SC.step===5){
    B.innerHTML=`<div class="okmark">${ICON.check.replace('stroke-width="3"','stroke-width="3.2"')}</div><h2 style="text-align:center;margin:4px 0">${esc(SC.pick.n)} ist angelegt</h2>
      <p class="hint" style="text-align:center;margin:6px auto">Gießen alle ${interval(S.plants[SC.saved])} Tage. Nächstes Mal: ${esc(dFmt.format(parseDay(nextDay(S.plants[SC.saved]))).replace(/\.$/,''))}.${S.push.sub?' Du bekommst dann eine Mitteilung.':''}</p>
      <label class="f">Wann wurde zuletzt gegossen?</label><div class="seg" id="lastSeg">${[['0','Heute'],['3','Vor 3 Tagen'],['x','Weiß nicht']].map(([k,n])=>`<button data-last="${k}" class="${(SC.lastSel||'0')===k?'on':''}">${n}</button>`).join('')}</div>`;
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
    const mk=(max,q)=>{const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas'),x=c.getContext('2d');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);x.imageSmoothingQuality='high';x.drawImage(im,0,0,c.width,c.height);return c.toDataURL('image/jpeg',q)};
    const sq=()=>{const s=Math.min(im.width,im.height),c=document.createElement('canvas'),x=c.getContext('2d');c.width=c.height=240;x.imageSmoothingQuality='high';x.drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,240,240);let u=c.toDataURL('image/jpeg',.82);if(u.length>=60000)u=c.toDataURL('image/jpeg',.6);return u};
    return {big:mk(1600,.88),thumb:sq()};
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
  SC.step=2;SC.err='';SC.busy=true;SC.res=null;renderScan();
  const run=++scanRun,ac=scanAbort=new AbortController();let zuLang=false;const tm=setTimeout(()=>{zuLang=true;ac.abort()},25000);
  try{const bin=atob(SC.img.split(',')[1]);const blob=new Blob([Uint8Array.from(bin,c=>c.charCodeAt(0))],{type:'image/jpeg'});const fd=new FormData();fd.append('images',blob,'pflanze.jpg');fd.append('organs',SC.organ);
    const r=await fetch(`https://my-api.plantnet.org/v2/identify/all?api-key=${encodeURIComponent(CFG.pnKey)}&lang=de&nb-results=5`,{method:'POST',body:fd,signal:ac.signal,referrerPolicy:'strict-origin'});
    if(run!==scanRun)return;SC.busy=false;
    if(r.status===404){SC.res=[];renderScan();return}
    if(r.status===401||r.status===403){SC.step=1;SC.err='Pl@ntNet lehnt den Schlüssel ab. Prüfe ihn in den Optionen. Bei Pl@ntNet müssen „Expose my API key“ angehakt und https://benediktcohaupt.github.io als „Authorized domain“ eingetragen sein.';renderScan();return}
    if(r.status===429){SC.step=1;SC.err='Das Tageskontingent von Pl@ntNet ist aufgebraucht (500 pro Tag). Morgen geht es wieder, bis dahin Namen von Hand eingeben.';renderScan();return}
    if(!r.ok){SC.step=1;SC.err='Pl@ntNet antwortet gerade nicht (Fehler '+r.status+'). Versuche es gleich noch einmal.';renderScan();return}
    const j=await r.json();if(run!==scanRun)return;SC.res=cleanRes(j);renderScan();
  }catch(e){if(run!==scanRun)return;SC.busy=false;SC.step=1;SC.err=zuLang?'Pl@ntNet antwortet nicht. Versuche es später noch einmal oder gib den Namen von Hand ein.':'Keine Verbindung zu Pl@ntNet. Bist du online? Falls ja: Bei Pl@ntNet „Expose my API key“ anhaken und https://benediktcohaupt.github.io als „Authorized domain“ eintragen.';renderScan()}
  finally{clearTimeout(tm)}
}
function pickFrom(r){const c=careFor(r.sci,r.gen,r.fam)||CARE_DEF;SC.pick={n:r.common?cap(r.common):c.n,sci:r.sci,gen:r.gen,fam:r.fam,l:[...c.l],w:[...c.w],t:c.t};SC.step=3;renderScan()}
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
function pickName(){const v=$('#scName').value.trim().slice(0,60);if(!v){$('#scNameErr').textContent='Gib einen Namen ein, z. B. „Monstera“.';return}
  const nv=normS(v);const hit=Object.entries(CARE).find(([k,c])=>normS(c.n)===nv||normS(k)===nv)||Object.entries(CARE).find(([k,c])=>normS(c.n).includes(nv)||nv.includes(normS(k)));
  const c=hit?hit[1]:CARE_DEF;SC.pick={n:cap(v),sci:hit&&hit[0].includes(' ')?cap(hit[0]):'',gen:hit?cap(hit[0].split(' ')[0]):'',fam:'',l:[...c.l],w:[...c.w],t:c.t};
  if(!hit)toast('Keine Pflegedaten gefunden – Standardwerte, später anpassbar');SC.step=3;renderScan()}
function placeInRoom(id){SC.room=id;
  openRoom(id,{place:{h:SC.h,id:SC.edit},mark:SC.x!=null&&SC.room===id&&S.plants[SC.edit]&&S.plants[SC.edit].room===id?{x:SC.x,y:SC.y}:null});
  $('#rfMain').disabled=!RS.mark;$('#placeHint').textContent=RS.mark?'Aktueller Platz – antippen zum Verschieben':'Tippe auf den Platz der Pflanze';
  $('#rfMain').hidden=false;$('#roomFoot').hidden=false;$('#rfMain').textContent='Standort prüfen';$('#rfMain').dataset.mode='check';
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
  btn.classList.toggle('acc',SC.as.ok==='ok');btn.hidden=!!(SC.sugg&&SC.as.ok!=='ok');$('#roomFoot').hidden=btn.hidden;const sb=$('#vSugg');if(sb)sb.classList.add('acc');
  drawRoom();
}
function verdictHTML(a,p,withSugg,sugg){
  const f=x=>x.toFixed(1).replace('.',','),ok=a.ok==='ok';
  let h=`<div class="verdict ${ok?'ok':'bad'}"><div class="vh"><span class="vi">${ok?ICON.check:'!'}</span><h3>${ok?'Guter Platz':a.ok==='dunkel'?'Zu dunkel':'Zu viel Sonne'}</h3>
    <span class="vsun" title="Stunden direkte Sonne">${ICON.sun}${f(a.eq.sunH)} h im März</span></div>
    <div class="vs">${esc(verdictText(a,p))}${a.winterLow&&ok?' Im Winter wird es knapp, dann näher ans Fenster rücken.':''}</div>
    <details class="vd"><summary>Sonne im Jahresverlauf ›</summary><div>März ${f(a.eq.sunH)} h · Juni ${f(a.su.sunH)} h · Dez. ${f(a.wi.sunH)} h direkte Sonne, im März Ø ${Math.round(a.eq.lux/100)*100} Lux</div></details>`;
  if(withSugg&&!ok){h+=sugg?`<div class="vsug">Besser: <b>${esc(RID[sugg.room].name)}</b>, dort ${esc(LVL[sugg.a.lv])}${sugg.room===RS.room?' (grüner Kreis)':''}</div><div class="vacts"><button class="ib" id="vKeep">Hier lassen</button><button class="ib" id="vSugg">Vorschlag nehmen</button></div><button class="lnk" id="vOther">Anderen Raum wählen</button>`:'<div class="vsug">Einen besseren Platz habe ich nicht gefunden. Eine Pflanzenlampe könnte helfen.</div>'}
  return h+'</div>';
}
function savePlant(){
  const p=SC.pick,a=SC.as;const id=SC.edit||uid();const old=S.plants[id]||{};
  S.plants[id]=cleanP({...old,n:p.n,sci:p.sci,gen:p.gen,fam:p.fam,l:p.l,w:p.w,t:p.t,room:SC.room,x:SC.x,y:SC.y,h:SC.h,ok:a?a.ok:old.ok,sunH:a?a.eq.sunH:old.sunH,lux:a?a.eq.lux:old.lux,
    img:SC.thumb||old.img||'',add:old.add||today(),last:old.last||today()});
  if(SC.img)PIX.set(id,SC.img);
  change('p:'+id);SC.saved=id;
  hideLayer('room');
  if(SC.edit){hideLayer('scan');toast('Platz gespeichert');openCard(id);return}
  SC.step=5;SC.lastSel='0';renderScan();showLayer('scan');haptic(20);
}

/* ---------- Optionen ---------- */
function isStandalone(){return matchMedia('(display-mode: standalone)').matches||navigator.standalone===true}
const pushOK=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
function renderOpts(){
  const st=S.push.sub?`<small id="oPushInfo">${pushHere()?'Eingeschaltet auf diesem Gerät':'Eingeschaltet auf einem anderen Gerät'}</small>`:S.push.on?'<small class="er">Verbindung zum Handy verloren, bitte unten neu verbinden</small>':'<small>Ausgeschaltet</small>';
  const need=!isStandalone()?'<div class="status">Mitteilungen gehen nur, wenn die App vom Home-Bildschirm gestartet wird: Safari → Share → „Add to Home Screen“.</div>':!pushOK()?'<div class="status err">Dieses Gerät unterstützt keine Web-Mitteilungen (iOS 16.4 oder neuer nötig).</div>':'';
  $('#oBody').innerHTML=`
  <h3>Synchronisierung</h3>
  <div class="og"><div class="rw"><span class="sync ${syncState.cls}" id="oSync"><i></i><span>${esc(syncState.txt)}</span></span></div>
  <details><summary>Mit privatem Daten-Repo verbinden</summary>
    <p class="hint">Die Pflanzen liegen im privaten Repo, damit der tägliche Zeitplan weiß, was zu gießen ist. Ohne Verbindung speichert die App nur auf diesem Gerät.</p>
    <label class="f" for="ghUser">GitHub-Benutzer</label><input id="ghUser" maxlength="39" autocomplete="off" value="${esc(CFG.user||'BenediktCohaupt')}">
    <label class="f" for="ghRepo">Daten-Repository</label><input id="ghRepo" maxlength="100" autocomplete="off" value="${esc(CFG.repo||'pflanzenplan-daten')}">
    <label class="f" for="ghTok">Zugangsschlüssel (beginnt mit github_pat_)</label><input id="ghTok" type="password" maxlength="255" autocomplete="off" placeholder="github_pat_…" value="${esc(CFG.tok||'')}">
    <div class="err" id="ghErr"></div>
    <button class="ib wide${connected()?'':' acc'}" id="btnConnect" style="margin-top:10px">Verbinden</button>
    ${connected()?'<div class="dz"><button class="ib wide danger hold" id="btnDisconnect">Halten: Trennen</button><p class="hint">Entfernt den Zugangsschlüssel von diesem Gerät. Die Pflanzen bleiben erhalten.</p></div>':''}
  </details></div>

  <h3>Pflanzenerkennung (Pl@ntNet)</h3>
  <div class="og"><div class="rw"><span><b>${CFG.pnKey?'Bereit':'Noch kein Schlüssel'}</b><small>${CFG.pnKey?'Schlüssel ist eingetragen':'Ohne ihn kannst du Namen von Hand eingeben'}</small></span></div>
  <details><summary>Schlüssel eintragen</summary>
    <ol class="st"><li>Auf my.plantnet.org anmelden → Settings → API key.</li><li>Häkchen bei „Expose my API key“ setzen.</li><li>Bei „Authorized domains“ <code>https://benediktcohaupt.github.io</code> eintragen und speichern.</li><li>Schlüssel kopieren und hier einfügen.</li></ol>
    <label class="f" for="oPn">API-Schlüssel</label><input id="oPn" type="password" maxlength="64" autocomplete="off" value="${esc(CFG.pnKey||'')}"><div class="err" id="oPnErr"></div>
    <button class="ib wide" id="oPnSave" style="margin-top:8px">Schlüssel speichern</button></details></div>

  <h3>Gieß-Mitteilungen</h3><div class="og"><div class="rw"><span><b id="oSwL">Ans Gießen erinnern</b>${st}</span><button class="swt" id="oSw" role="switch" title="Gieß-Mitteilungen" aria-checked="${S.push.on}" aria-labelledby="oSwL"><i></i></button></div>
  <details id="oPushD"><summary>Einstellungen</summary>
  ${S.push.sub?'':need}
  <label class="f" for="oHour">Mitteilung frühestens um</label><select id="oHour">${Array.from({length:18},(_,i)=>i+5).map(h=>`<option value="${h}" ${S.push.hour===h?'selected':''}>${h}:00 Uhr</option>`).join('')}</select>
  <p class="hint">Den Zeitplan startet GitHub kostenlos, aber unpünktlich: Die Mitteilung kommt oft ein bis zweieinhalb Stunden später. Dafür muss auch die Synchronisierung unten verbunden sein.</p>
  <label class="f" for="oPub">Öffentlicher Push-Schlüssel (VAPID)</label><input id="oPub" maxlength="100" autocomplete="off" value="${esc(S.push.pub)}" placeholder="B…"><div class="err" id="oPubErr"></div>
  ${S.push.on?`<div class="row" style="margin-top:12px"><button class="ib" id="oPush" style="flex:1">Neu verbinden</button>${pushHere()?'<button class="ib" id="oTest" style="flex:1">Test senden</button>':''}</div>`:''}
  </details>
  <details><summary>Push-Schlüssel erzeugen (einmalig)</summary>
    <ol class="st"><li>Auf „Schlüsselpaar erzeugen“ tippen.</li><li>Den <b>privaten</b> Schlüssel im Daten-Repo als Secret <code>VAPID_PRIVATE_KEY</code> speichern (Settings → Secrets and variables → Actions → New repository secret).</li><li>Den öffentlichen Schlüssel ebenso als <code>VAPID_PUBLIC_KEY</code>. Er steht danach auch oben im Feld.</li></ol>
    <button class="ib wide" id="oGen">Schlüsselpaar erzeugen</button>
    <div id="oKeys" hidden><label class="f" for="oPriv">Privater Schlüssel (nur einmal sichtbar, nirgends sonst speichern)</label><textarea id="oPriv" rows="2" readonly></textarea><button class="ib wide" id="oCopyPriv" style="margin-top:6px">Privaten Schlüssel kopieren</button>
    <label class="f" for="oPubN">Öffentlicher Schlüssel</label><textarea id="oPubN" rows="3" readonly></textarea><button class="ib wide" id="oCopyPub" style="margin-top:6px">Öffentlichen Schlüssel kopieren</button></div>
  </details></div>

  <h3>Sonstiges</h3><div class="og"><details><summary>Datensicherung, Quellen & Technik</summary>
    <div class="row"><button class="ib" id="bkCopy" style="flex:1">Sicherung kopieren</button><button class="ib" id="bkPaste" style="flex:1">Sicherung einfügen</button></div>
    <textarea id="bkTxt" rows="3" maxlength="2000000" placeholder="Sicherung hier einfügen" hidden style="margin-top:8px"></textarea><button class="ib wide hold" id="bkApply" hidden style="margin-top:6px">Halten: Sicherung übernehmen</button>
    <p class="hint">Grundriss: magicplan-Scan vom 19.12.2026 (Wände, 8 Fenster, 9 Türen). Ausrichtung: Balkon 100° (Osten). Sonnenstand: NOAA-Näherung für Dortmund. Darüber liegender Balkon (4 × 1 m) und Sichtschutz sind in der Verschattung berücksichtigt. Erkennung: Pl@ntNet (500 Erkennungen pro Tag kostenlos). Pflegewerte: eingebaute Tabelle für gängige Zimmerpflanzen, je Pflanze anpassbar.</p>
  </details></div>`;
  bindOpts();pushCheck();
}
const b64u=buf=>btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const ub64=s=>{s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';return Uint8Array.from(atob(s),c=>c.charCodeAt(0))};
function bindOpts(){
  $('#oHour').onchange=e=>{S.push.hour=int(e.target.value,5,22);change('push');toast(`Mitteilung frühestens um ${S.push.hour}:00 Uhr`)};
  $('#oPub').oninput=e=>{const v=e.target.value.trim();$('#oPubErr').textContent=v&&!okB64u(v,80,100)?'Der Schlüssel ist 87 Zeichen lang und beginnt meist mit „B“.':''};
  if($('#oPush'))$('#oPush').onclick=enablePush;
  $('#oSw').onclick=()=>{if(S.push.on)pushOff();else{$('#oPushD').open=true;enablePush()}};
  if($('#oTest'))$('#oTest').onclick=async()=>{const reg=await navigator.serviceWorker.ready;reg.showNotification('Pflanzenplan',{body:'So sehen die Gieß-Mitteilungen aus.',icon:'icon-192.png',tag:'test'})};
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
    if($('#ghErr').textContent)return;CFG={...CFG,user:u,repo:r,tok:t};LS.set('cfg',CFG);photoUp=new Set();LS.del('fotos');pullState().then(renderOpts)};
  if($('#btnDisconnect'))holdBtn($('#btnDisconnect'),'Zum Trennen gedrückt halten',()=>{const k=CFG.pnKey;CFG={pnKey:k};LS.set('cfg',CFG);syncUI('',LOKAL);renderOpts();toast('Getrennt – speichert nur noch auf diesem Gerät')});
  $('#bkCopy').onclick=async()=>{try{await navigator.clipboard.writeText(JSON.stringify(S));toast('Sicherung kopiert')}catch(e){toast('Kopieren nicht erlaubt')}};
  $('#bkPaste').onclick=()=>{$('#bkTxt').hidden=false;$('#bkApply').hidden=false;$('#bkTxt').focus()};
  holdBtn($('#bkApply'),'Zum Übernehmen gedrückt halten',()=>{let j;try{j=JSON.parse($('#bkTxt').value)}catch(e){toast('Das ist keine gültige Sicherung');return}
    const bak=S;S=cleanS(j);Object.keys(S.plants).forEach(id=>mark('p:'+id));Object.keys(bak.plants).forEach(id=>mark('p:'+id));mark('push');saveLocal();renderAll();schedulePush();
    toastAct(`Sicherung übernommen (${Object.keys(S.plants).length} Pflanzen)`,'Rückgängig',()=>{[...Object.keys(S.plants),...Object.keys(bak.plants)].forEach(id=>mark('p:'+id));mark('push');S=bak;saveLocal();renderAll();schedulePush()})});
}
async function pushOff(){const hier=pushHere();S.push.on=false;S.push.sub=null;S.push.subPub='';LS.del('pushEp');change('push');renderOpts();toast('Mitteilungen ausgeschaltet');
    if(hier)try{const reg=await navigator.serviceWorker.ready;const s=await reg.pushManager.getSubscription();if(s)await s.unsubscribe()}catch(e){}}
async function enablePush(){
  const pub=$('#oPub').value.trim();
  if(!isStandalone()){toast('Bitte zuerst zum Home-Bildschirm hinzufügen und von dort öffnen');return}
  if(!pushOK()){toast('Dieses Gerät unterstützt keine Web-Mitteilungen');return}
  if(!okB64u(pub,80,100)){$('#oPubErr').textContent='Zuerst den öffentlichen Push-Schlüssel eintragen oder unten erzeugen.';return}
  $('#oSw').disabled=true;
  try{
    const perm=await Notification.requestPermission();
    if(perm!=='granted'){toast('Mitteilungen wurden nicht erlaubt. In den iPhone-Einstellungen → Notifications → Pflanzenplan einschalten.');renderOpts();return}
    const reg=await navigator.serviceWorker.ready;let s=await reg.pushManager.getSubscription();
    if(s&&S.push.subPub!==pub){await s.unsubscribe();s=null}
    if(!s)s=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:ub64(pub)});
    const j=s.toJSON();S.push=cleanPush({...S.push,on:true,pub,subPub:pub,sub:{endpoint:j.endpoint,keys:j.keys}});
    if(!S.push.sub){toast('Unerwartete Antwort vom Gerät – bitte erneut versuchen');renderOpts();return}
    LS.set('pushEp',S.push.sub.endpoint);change('push');renderOpts();toast(connected()?'Mitteilungen eingeschaltet':'Mitteilungen eingeschaltet – jetzt noch die Synchronisierung verbinden');
  }catch(e){toast('Einschalten fehlgeschlagen: '+(e&&e.message||'unbekannt').slice(0,80));renderOpts()}
}
// Abo beim Start prüfen (iOS erneuert es manchmal). Nur auf dem Gerät, das die Mitteilungen bekommt,
// sonst würde ein zweites Gerät ohne eigenes Abo die Mitteilungen abschalten.
const pushHere=()=>!!S.push.sub&&LS.get('pushEp','')===S.push.sub.endpoint;
async function refreshSub(){if(!pushHere()||!pushOK())return;try{const reg=await navigator.serviceWorker.ready;const s=await reg.pushManager.getSubscription();
  if(!pushHere())return;
  if(!s){S.push.sub=null;LS.del('pushEp');change('push');return}
  const j=s.toJSON();if(j.endpoint!==S.push.sub.endpoint){S.push=cleanPush({...S.push,sub:{endpoint:j.endpoint,keys:j.keys}});if(S.push.sub)LS.set('pushEp',S.push.sub.endpoint);change('push')}}catch(e){}}
// Rückmeldung des Zeitplans (sent.json), damit „eingeschaltet“ nicht mehr verspricht als ankommt
async function pushCheck(){if(!S.push.sub||!connected())return;let d;try{const f=await readFile('sent.json');d=f&&f.data}catch(e){return}
  const e=$('#oPushInfo');if(!e||!d||typeof d!=='object')return;
  if(d.err==='schluessel'){e.className='er';e.textContent='Es kommt noch nichts an: Im Daten-Repo fehlen die beiden Push-Schlüssel (siehe „Push-Schlüssel erzeugen“).'}
  else if(d.gone===true){e.className='er';e.textContent='Die Verbindung zum Handy ist abgelaufen. Tippe unten auf „Neu verbinden“.'}
  else if(okDate(d.date))e.textContent+=` · zuletzt geprüft: ${dFmt.format(parseDay(d.date))}`}

/* ---------- Gesamt ---------- */
function renderAll(){renderHead();drawFlat();if(!$('#L-list').hidden)renderList();if(!$('#L-water').hidden)renderWater();if(!$('#L-room').hidden)drawRoom();if(CARD&&S.plants[CARD])renderCard()}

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
  const gr=t.closest('[data-goroom]');if(gr){goRoom(gr.dataset.goroom);return}
  const c=t.closest('[data-c]');if(c){cardAct(c.dataset.c);return}
  // Scan-Schritte
  if(t.closest('#scRe')){SC.img=null;SC.thumb=null;SC.err='';renderScan();return}
  if(t.closest('#scCam')||t.closest('#scShot')){$('#fCam').value='';$('#fCam').click();return}
  if(t.closest('#scPick')){$('#fPick').value='';$('#fPick').click();return}
  if(t.closest('#scHand')){SC.step=2;SC.res=null;renderScan();setTimeout(()=>$('#scName')&&$('#scName').focus(),50);return}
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
    const q=S.plants[id];Object.assign(q,cleanP({...q,n,l:[l0,l1],w:[w0,w1],t:$('#eT').value}));if(RID[q.room]){const a=assess(q.room,q.x,q.y,q.h,q.l);q.ok=a.ok;q.sunH=num(a.eq.sunH,0,24,1);q.lux=int(a.eq.lux,0,200000)}
    change('p:'+id);hideLayer('scan');toast('Gespeichert');openCard(id);return}
  if(t.closest('#vOther')){hideLayer('room');SC.step=3;renderScan();return}
  if(t.closest('#vKeep')){if(SC.as)savePlant();return}
  if(t.closest('#vSugg')){const s=SC.sugg;if(!s)return;SC.room=s.room;SC.x=s.x;SC.y=s.y;SC.as=s.a;RS.mark={x:s.x,y:s.y};
    if(RS.room!==s.room){openRoom(s.room,{place:{h:SC.h,id:SC.edit},mark:{x:s.x,y:s.y}})}RS.sugg=null;
    $('#verdictBox').innerHTML=verdictHTML(s.a,SC.pick,false);$('#rfMain').hidden=false;$('#roomFoot').hidden=false;$('#rfMain').textContent='Speichern';$('#rfMain').dataset.mode='save';$('#rfMain').classList.add('acc');$('#rfMain').disabled=false;drawRoom();return}
});
$('#fCam').onchange=e=>onPhoto(e.target.files[0]);$('#fPick').onchange=e=>onPhoto(e.target.files[0]);
$('#rfMain').onclick=()=>{if($('#rfMain').dataset.mode==='save'){savePlant()}else checkSpot()};
$('#rfBack').onclick=()=>{hideLayer('room');SC.step=3;renderScan()};
document.querySelectorAll('#hSeg button').forEach(b=>b.onclick=()=>{if(!RS.place)return;RS.place.h=+b.dataset.h;SC.h=RS.place.h;document.querySelectorAll('#hSeg button').forEach(x=>x.classList.toggle('on',x===b));
  $('#rfMain').hidden=false;$('#roomFoot').hidden=false;$('#rfMain').textContent='Standort prüfen';$('#rfMain').dataset.mode='check';$('#rfMain').classList.add('acc');$('#verdictBox').innerHTML='';drawRoom()});
$('#mPrev').onclick=()=>{stopPlay();setMonth(RS.month-1)};$('#mNext').onclick=()=>{stopPlay();setMonth(RS.month+1)};
$('#tRange').oninput=e=>{stopPlay();RS.min=+e.target.value;drawRoom()};
$('#play').onclick=()=>{if(RS.play)stopPlay();else startPlay()};
$('#sunOpen').onclick=()=>{if(RM()){showSun(true);drawRoom()}else{RS.min=+$('#tRange').min;startPlay()}};
$('#sunHide').onclick=()=>{showSun(false);drawRoom()};
$('#flip').addEventListener('click',e=>{if(e.target.closest('button'))return;if(!$('#flip').classList.contains('turned')){$('#flip').classList.add('turned');cardHint()}});
$('#ov').onclick=closeCard;$('#ovx').onclick=()=>goBack();$('#hdT').onclick=openRooms;$('#roomDlg').onclick=e=>{if(e.target.id==='roomDlg')goBack()};
document.querySelectorAll('.layer .lb').forEach(lb=>lb.addEventListener('scroll',()=>{const b=lb.parentNode.querySelector('.totop');if(b)b.classList.toggle('on',lb.scrollTop>400)},{passive:true}));
addEventListener('keydown',e=>{if(e.key==='Escape')goBack();else if(CARD&&topLayer()==='card'&&(e.key==='ArrowLeft'||e.key==='ArrowRight'))jumpCard(e.key==='ArrowLeft'?-1:1)});
/* Vom linken Rand nach rechts wischen = zurück: die Ebene hängt am Finger, nimmt Schwung mit und lässt sich wieder greifen.
   Touch- statt Pointer-Events, weil erst beim Ziehen feststeht, ob gescrollt oder gewischt wird. */
{let g=null,run=null; // run = Ebene, die gerade ausläuft
  const ebene=()=>{const t=topLayer();if(!t||t==='card'||t==='dlg')return null;return t==='scan'&&!SC.edit&&SC.step<5&&(SC.step>1||SC.img)?$('#scBody'):$('#L-'+t)}; // im Ablauf geht es nur einen Schritt zurück
  const zieh=(el,x)=>{el.style.transition='none';el.style.transform=`translateX(${x}px)`};
  const frei=el=>{el.style.transform='';el.classList.remove('edge');void el.offsetWidth;el.style.transition=''};
  const ende=()=>{document.removeEventListener('touchmove',move);const o=g;g=null;return o};
  const move=e=>{if(!g||e.touches.length!==1)return;const p=e.touches[0],dx=p.clientX-g.sx,dy=p.clientY-g.sy;
    if(!g.on){if(Math.abs(dx)<10&&Math.abs(dy)<10)return;if(dx<=Math.abs(dy)){ende();return}
      g.on=true;g.sx=p.clientX;g.el.classList.add('edge');g.sp.add(p.clientX);if(e.cancelable)e.preventDefault();return}
    if(e.cancelable)e.preventDefault();g.sp.add(p.clientX);g.x=Math.max(0,g.x0+dx);zieh(g.el,g.x)};
  const aus=(el,x,v,back)=>{const o=run={el,x,stop:null};
    o.stop=glide(x,back?innerWidth:0,v,y=>{o.x=y;zieh(el,y)},()=>{if(run===o)run=null;if(back)goBack(true);frei(el)})};
  document.addEventListener('touchstart',e=>{
    if(e.touches.length!==1){const o=ende();if(o&&o.on)aus(o.el,o.x,0,false);return}
    const p=e.touches[0];
    if(run){const o=run;run=null;o.stop();g={el:o.el,sx:p.clientX,sy:p.clientY,x0:o.x,x:o.x,on:true,sp:speedo()}}
    else{const el=p.clientX<22&&ebene();if(!el)return;g={el,sx:p.clientX,sy:p.clientY,x0:0,x:0,on:false,sp:speedo()}}
    document.addEventListener('touchmove',move,{passive:false})},{passive:true});
  const los=e=>{const o=ende();if(!o||!o.on)return;const v=e.type==='touchend'?o.sp.get():0;aus(o.el,o.x,v,e.type==='touchend'&&o.x+fling(v)>innerWidth/2)};
  document.addEventListener('touchend',los,{passive:true});document.addEventListener('touchcancel',los,{passive:true})}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){renderAll();if(connected())pullState();checkUpdate()}});

addEventListener('online',()=>{if(connected())pullState()});
/* ---------- Höhen messen, iPhone-Höhe ---------- */
let lastK='';
function fixH(erst){document.documentElement.style.setProperty('--app-h',(document.documentElement.clientHeight||innerHeight)+'px');
  document.documentElement.style.setProperty('--hdr',$('#hdr').getBoundingClientRect().height+'px');
  // iOS meldet Größen mehrfach: nur neu zeichnen, wenn sich etwas geändert hat
  const k=['#flatW','#rcvW'].map(q=>$(q).clientWidth+'x'+$(q).clientHeight).join()+devicePixelRatio;if(k===lastK)return;lastK=k;
  if(!erst)drawFlat();if(!$('#L-room').hidden)drawRoom()}
addEventListener('resize',()=>fixH());
// iOS meldet die sicheren Ränder teils erst nach dem Start, ohne resize-Ereignis
const ro=new ResizeObserver(()=>requestAnimationFrame(()=>fixH()));['#hdr','#flatW','#rcvW'].forEach(q=>ro.observe($(q)));
addEventListener('orientationchange',()=>setTimeout(()=>fixH(),300));

/* ---------- Updates ---------- */
let swReg=null;function checkUpdate(){if(swReg)swReg.update().catch(()=>{})}
if('serviceWorker' in navigator){navigator.serviceWorker.register('sw.js').then(r=>{swReg=r;refreshSub()}).catch(()=>{});
  let reloaded=false;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(reloaded||STACK.length)return;reloaded=true;location.reload()})}

/* ---------- Start ---------- */
if(upgradeCare())saveLocal();
fixH(true);renderAll();tabState();sweepPix();
if(connected())pullState();
const qp=new URLSearchParams(location.search);if(qp.get('tab')==='water'){renderWater();showLayer('water')}
