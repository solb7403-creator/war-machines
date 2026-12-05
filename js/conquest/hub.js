/* Conquest Command hub (Session 5 Phase 3): Conquest's own page, not just a mode button. One cinematic live 3D hero (your tank
   and base on the Moon, Earth on the horizon, the Neon Frontline warfront glowing beyond), one status column (warfront, your
   base with the Daily Base Yield meter and running timers, live events) and four actions (deploy, fast travel, base,
   research placeholder for Session 6). Fast first paint: the page and the last known status draw at once; the 3D hero and
   the live status load after it. Presentation only: the status is the Worker's own session state. Session 7 adds ladders,
   squad wars and the daily warfront event here. */
(function(root){
'use strict';
let H=null;
const CACHE='lunar-conquest-hub-v1';
const fmt=n=>typeof fmtNum==='function'?fmtNum(n):String(n);
const t2=ms=>{const v=Math.max(0,Math.ceil(ms/1000));return v>=3600?Math.floor(v/3600)+'h '+String(Math.floor(v%3600/60)).padStart(2,'0')+'m':Math.floor(v/60)+':'+String(v%60).padStart(2,'0');};
function render(panel,o){close();const {el,button}=o;panel.className='cq cq-hub cq-command';
 H={panel,o,raf:0,disposed:false,state:null};
 const top=el('div','cq-top',null,panel);top.append(button('← RETURN TO ARCADE',o.exit));
 // Session 6: one scroller holds the hero and the status cards; the actions sit below it and never cover card text
 const scroll=el('div','cq-hub-scroll',null,panel);scroll.prepend(top);/* RETURN rides the scroller (over the hero art at the top) and scrolls away with it: never over card text */const hero=el('div','cq-hub-hero',null,scroll);H.hero=hero;const art=el('div','cq-hub-art',null,hero);art.setAttribute('aria-hidden','true');
 const copy=el('div','cq-hub-copy',null,hero);el('p','cq-kicker','LUNAR / CONQUEST COMMAND',copy);el('h1','','CONQUEST',copy);el('p','cq-premise','EARTH HAS FALLEN.\nWE HOLD THE MOON.',copy);
 {const L=typeof myLoadout==='function'?myLoadout():null;if(L&&typeof powerOf==='function'&&root.ConquestRating){let pw=null;try{pw=powerOf(L);}catch(_){}if(pw)root.ConquestRating.chip(el,copy,{key:'power',label:'POWER',value:pw,title:'Your tank\'s gear rating: plating and research mods included'});}}   // Session 6B: the POWER chip
 const col=el('div','cq-hub-status',null,scroll);H.col=col;   // not a live region: it refreshes every second
 const acts=el('div','cq-hub-actions',null,panel);
 const deploy=button('ENTER CONQUEST',()=>o.enter(),'cq-enter cq-hub-deploy');acts.append(deploy);
 acts.append(button('FAST TRAVEL',()=>o.enter('travel'),'cq-hub-act'),button('MY BASE',()=>o.enter('base'),'cq-hub-act'));
 const rs=button('RESEARCH',()=>o.research?o.research():o.enter('research'),'cq-hub-act cq-hub-research');rs.title='The Science Lab: research new tank mods from the parts you find';acts.append(rs);   // Session 6B: live
 el('div','cq-hub-foot',null,panel).append(button('WORLD INTEL',()=>o.map(),'cq-secondary'));
 let cached=null;try{cached=JSON.parse(localStorage.getItem(CACHE)||'null');}catch(e){}status(cached,true);
 // after first paint: live status, then the 3D hero
 const later=root.requestIdleCallback?f=>root.requestIdleCallback(f,{timeout:400}):f=>setTimeout(f,60),me=H;
 later(()=>{if(H!==me||me.disposed)return;live(me);hero3d(me);});}
// today's earned research part (owner, Nov 17: one a day per account; after it a found part becomes a fragment), on both base cards
function partDay(card,s,now){const L=root.ConquestLoot;if(!L||!s?.inv)return;const D=L.partDay(s,now),left=Math.ceil((864e5-now%864e5)/36e5),txt='RESEARCH PART '+D.n+'/'+D.of+' TODAY'+(D.n>=D.of?' · NEXT IN '+left+'H':''),t=H.o.el('small','cq-hub-part-day'+(D.n>=D.of?' cq-hub-part-done':''),txt,card);t.title=L.limitText();
 // UX critic round 1: the card can sit below the fold on a phone, so the always-visible RESEARCH button carries it too
 const rb=H.panel?.querySelector('.cq-hub-research');if(rb){let sm=rb.querySelector('small');if(!sm){sm=document.createElement('small');rb.append(sm);}sm.textContent='PART '+D.n+'/'+D.of+' TODAY';rb.classList.toggle('cq-part-done',D.n>=D.of);rb.setAttribute('aria-label','Research. '+txt+'. '+L.limitText());}}
function status(s,stale){if(!H)return;const {el}=H.o,col=H.col;col.replaceChildren();const now=Date.now(),C=root.ConquestCombat;
 const card=(title,cls)=>{const c=el('section','cq-hub-card '+(cls||''),null,col);el('h3','',title,c);return c;};
 if(s)root.ConquestTownUI?.welcome?.(col,s,{el,now});   // Session 7T-P decision 4: a return after 14+ days away comes first
 root.ConquestStanding?.card(col,{el,button:H.o.button,now});   // Session 7C: the airdrop standing, the trust line and the BOARDS (js/conquest/standing.js)
 // warfront
 const terr=s?.territory||{},secs=(root.ConquestWorld?.sectors||[]).map(x=>x.id),held=secs.filter(id=>terr[id]?.owner==='humanity').length,total=secs.length||6,alerts=Object.entries(terr).filter(([,t])=>t?.status==='defense-alert'||t?.status==='contested');
 const w=card('WARFRONT');if(s?.war&&root.ConquestWarMap)root.ConquestWarMap.hubLines(w,s,{el});else el('p','cq-hub-big',held+' / '+total+' SECTORS HELD',w);const bar=el('progress','cq-hub-bar',null,w);bar.max=total;bar.value=held;bar.setAttribute('aria-label','Frontline sectors held');if(H.o.war)w.append(H.warBtn||(H.warBtn=H.o.button('OPEN WAR MAP',()=>H.o.war(),'cq-hub-war')));   // Session 7: the Moon and the Frontline side by side; the War Map opens from its card (one persistent node, like OPEN HANGAR: the cards rebuild every second), so the hub keeps its four actions
 el('small','',s?.warfront?.stage?'Stage '+s.warfront.stage+' of the shared warfront'+(s.warfront.name?' · '+s.warfront.name:''):'Every operation you win pushes the shared warfront.',w);
 root.ConquestWarEffort?.lines(w,s,{el,now});   // Session 7C: the weekly War Effort bar (js/conquest/wareffort.js)
 // your base
 if(root.ConquestHangar&&s){const bc=card('BATTALION','cq-hub-battalion');root.ConquestHangar.hubCard(bc,s,{el:H.o.el,button:H.o.button,now,btn:H.o.hangar?(H.hangarBtn||(H.hangarBtn=H.o.button('OPEN HANGAR',()=>H.o.hangar(),'cq-hub-hangar'))):null});}   /* one OPEN HANGAR node for the hub's life: status() rebuilds the cards every second */
 const b=card('YOUR BASE');const p=s?.plot,base=s?.base;
 if(base?.tier&&p){const PL=root.ConquestPlot;el('p','cq-hub-big',(p.nm||(PL?.SITES[p.site]?.name||'')+' TOWN')+' · CC'+p.cc,b);el('small','','TOWN SCORE '+fmt(p.power||0)+(p.def?' · DEFENSE RATING '+fmt(p.def):''),b);if(PL?.wallCapOf)el('small','','WALLS '+(p.wn??Object.keys(p.w||{}).length)+' / '+PL.wallCapOf(p)+' · TURRETS '+(p.tn??PL.turretCount(p))+' / '+PL.TURRET_CAP[(p.cc||1)-1]+(p.log?.[0]?' · LAST DRILL '+String(p.log[0].outcome).toUpperCase():' · run a Defense Drill'),b);
  if(C?.baseYield){const y=C.baseYield(base,s.reputation,now),m=el('progress','cq-hub-bar cq-hub-yield',null,b);m.max=1;m.value=Math.round(y.fill*1000)/1000;m.setAttribute('aria-label','Daily Base Yield');el('small','','DAILY BASE YIELD '+Math.floor(y.fill*100)+'%'+(y.fill>=1?' · FULL, COLLECT AT YOUR BASE':' · +'+fmt(y.cp)+' CP so far'),b);}
  {const st=p.st||{},got=[['alloy','ALLOY'],['biomass','BIOMASS'],['helium','HELIUM-3']].filter(([k])=>Math.floor(st[k]||0)>0).map(([k,l])=>'+'+Math.floor(st[k])+' '+l);if(got.length)el('p','cq-hub-left','WAITING AT YOUR TOWN · '+got.join(' · ')+' since you left',b);}   // Session 6 (Decision 10a): production x3, Storage x2
  if(typeof cqYieldUnlock==='function'){const Y=cqYieldUnlock(s.airdrop?.yd,Math.floor(now/86400000));el('small','','YIELD POINTS '+Math.round(Y.u*100)+'%'+(Y.toGo?' · '+Y.toGo+' operation'+(Y.toGo>1?'s':'')+' to go today':' · all unlocked today'),b);}
  {const ln=root.ConquestLab?.line(s,now);if(ln)el('small','cq-hub-research-line',ln,b);}   // Session 6B: what the Science Lab is doing
  {const cd=root.ConquestHangar?.chipDay(s,now);if(cd){const c=el('small','cq-hub-chip-day'+(cd.n?' cq-hub-part-done':''),cd.text,b);c.title=cd.rule;}}   // Session 6C: beside the research line
  partDay(b,s,now);
  const j=p.job;el('small','',j?'BUILDER · '+(j.t==='cc'?'CC'+(j.l||''):(root.ConquestPlot?.BUILDINGS[j.t]?.n||j.t).toUpperCase()+' '+(j.l||''))+' · '+(j.ready>now?t2(j.ready-now):'READY'):'BUILDER FREE · open MY BASE to build',b);
  root.ConquestTownUI?.hubLines(b,s,{el,button:H.o.button,now,act:townAct,repair:()=>H.o.enter?.('town-repair'),replay:()=>H.o.enter?.('town-replay'),defend:id=>H.o.enter?.('town-defend:'+id)});}   // Session 7T: town attacks, raided while away, the shield, the Peace Ward
 else{el('p','cq-hub-big','NO BASE YET',b);partDay(b,s,now);const D=C?.baseDefinition,L=s?.ledger;el('small','',D&&L?'Claim your town: '+fmt(Math.min(L.cp,D.recipe.cp))+' / '+fmt(D.recipe.cp)+' CP. Seven sites, from crater rim to ash field; it grows with your Command Center.':'Win operations, bank salvage, then claim your own town.',b);el('small','cq-hub-where','⌂ Your base gate is next to the Refuge, about 90 m west. Tap MY BASE: the gold arrow takes you there.',b);}
 // Session 6C: your battalion (pilots, FORCE, the day's command chip, the RECRUIT job) and the HANGAR
 // War Orders (Session 6, spec §6.1): today's three and this week's one
 if(root.ConquestOrders){const o=card('WAR ORDERS','cq-hub-orders');root.ConquestOrders.card(o,s,{el});}
 // events
 const e=card('LIVE EVENTS');const M=C?.meteorStrike?.(now);if(s){root.ConquestTownUI?.streakLine(e,s,{el,now});root.ConquestTownUI?.beaconLine(e,s,{el,button:H.o.button,now,act:townAct,go:()=>H.o.enter?.('beacon')});}   // Session 7T: the return streak (one line) and the Strike Beacon
 root.ConquestTitanUI?.hubLine(e,{el,now});   // Session 7C: the Hive Titan's slot (js/conquest/titanui.js)
 if(M&&M.phase!=='idle')el('p','cq-hub-big cq-hub-meteor','☄ METEOR STRIKE · '+M.site.name+' · '+(M.phase==='telegraph'?'IMPACT IN '+t2(M.impactAt-now):'OPEN · '+t2(M.closesAt-now)+' LEFT'),e);
 else if(M){const next=Math.ceil(now/7200000)*7200000;el('p','cq-hub-big','☄ NEXT METEOR STRIKE IN '+t2(next-now),e);}
 for(const [id] of alerts.slice(0,2))el('small','cq-hub-alert','⚠ INVASION · '+((root.ConquestWorld?.sectors||[]).find(x=>x.id===id)?.name||id.toUpperCase())+' NEEDS DEFENDERS',e);
 if(!alerts.length)el('small','','No invasions right now.',e);
 if(stale&&s)el('small','cq-hub-stale','Last known status · updating…',col);if(!s)el('small','cq-hub-stale',typeof ACCOUNT_OK!=='undefined'&&ACCOUNT_OK?'Connecting to Conquest Command…':'Sign in to keep your Conquest progress.',col);}
async function live(me){if(!H||H!==me||typeof apiFetch!=='function'||typeof ACCOUNT_OK==='undefined'||!ACCOUNT_OK)return;try{const r=await apiFetch('/api/conquest/session',{tz:-new Date().getTimezoneOffset()}),j=await r.json();if(!H||H!==me||H.disposed||!r.ok||!j.state)return;H.state=j.state;
  const keep={territory:j.state.territory,warfront:j.state.warfront?{stage:j.state.warfront.stage,name:j.state.warfront.name}:null,base:j.state.base,plot:j.state.plot?{cc:j.state.plot.cc,site:j.state.plot.site,power:j.state.plot.power,def:j.state.plot.def|0,nm:j.state.plot.nm||'',job:j.state.plot.job,banner:j.state.plot.banner,w:{},b:{},log:(j.state.plot.log||[]).slice(0,1),wn:Object.keys(j.state.plot.w||{}).length,tn:root.ConquestPlot?.turretCount(j.state.plot)||0}:null,reputation:j.state.reputation,ledger:{cp:j.state.ledger?.cp||0},wo:j.state.wo||null,airdrop:{yd:j.state.airdrop?.yd||null},rs:j.state.rs||null,inv:{pt:j.state.inv?.pt||{},pd:j.state.inv?.pd||null},war:j.state.war?{v:1,o:j.state.war.o,ev:j.state.war.ev,go:j.state.war.go,f:j.state.war.f,k:j.state.war.k,t0:j.state.war.t0,log:[],en:{},sc:j.state.war.sc,por:j.state.war.por}:null};if(keep.plot)keep.plot.st=j.state.plot.st||null;
  try{localStorage.setItem(CACHE,JSON.stringify(keep));}catch(e){}status(j.state,false);H.tick=setInterval(()=>{if(H&&!H.disposed)status(H.state,false);},1000);if(H.o.warReport&&!H.reported&&root.ConquestWarMap?.shouldReport(j.state)){H.reported=true;H.o.warReport(j.state);}H.rebuild?.(j.state);}catch(e){}}

// ------------------------------------------------------------------------- cinematic hero ---------------------------
async function hero3d(me){if(!H||H!==me||H.disposed)return;const gfx=typeof gfxMode==='function'?gfxMode():'auto';if(gfx==='2d'||root.LUNAR_HUB_STATIC)return;try{await H.o.three();}catch(e){return;}if(!H||H!==me||H.disposed||!root.THREE)return;
 const T=root.THREE,host=H.hero,low=gfx==='low',reduce=root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;let renderer;try{renderer=new T.WebGLRenderer({antialias:!low,alpha:true,powerPreference:'low-power'});}catch(e){return;}
 renderer.setPixelRatio(typeof GraphicsResolution!=='undefined'?GraphicsResolution.cap(low?'low':'high'):Math.min(root.devicePixelRatio||1,low?1:1.75));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;const cv=renderer.domElement;cv.className='cq-hub-canvas';cv.setAttribute('aria-hidden','true');host.prepend(cv);
 const sc=new T.Scene();sc.fog=new T.Fog(0x05070d,120,900);const cam=new T.PerspectiveCamera(42,1,.3,4000);
 sc.add(new T.HemisphereLight(0x5a7abc,0x1a1620,1.6));const key=new T.PointLight(0x7fe8ff,60,40,1.6);key.position.set(6,8,8);sc.add(key);const sun=new T.DirectionalLight(0xfff1dd,2.8);sun.position.set(260,160,420);sc.add(sun);const rim=new T.DirectionalLight(0x52c6ff,1.4);rim.position.set(200,80,300);sc.add(rim);
 // stars
 {const n=low?500:1400,pos=new Float32Array(n*3);let seed=7;const r=()=>(seed=(Math.imul(seed,1664525)+1013904223)|0,(seed>>>0)/4294967296);for(let i=0;i<n;i++){let x,y,z;do{x=r()*2-1;y=r();z=r()*2-1;}while(x*x+y*y+z*z>1);const l=Math.hypot(x,y,z)||1;pos.set([x/l*1800,y/l*1800+40,z/l*1800],i*3);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));sc.add(new T.Points(g,new T.PointsMaterial({color:0xcfe6ff,size:low?2.2:1.6,sizeAttenuation:false,fog:false})));}
 // the Moon: a huge sphere so the horizon curves, grey regolith with darker maria and crater pocks (vertex colours)
 {const g=new T.SphereGeometry(1200,low?96:160,low?48:80,0,Math.PI*2,0,Math.PI/5);g.translate(0,-1200,0);const p=g.attributes.position,c=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),n=Math.sin(x*.021)*Math.cos(z*.017)+.5*Math.sin(x*.07+z*.05)+.25*Math.sin(x*.19-z*.23),k=.07+.03*n+(Math.sin(x*.4)*Math.cos(z*.37)>.92?-.03:0);c.set([k,k,k*1.06],i*3);p.setY(i,p.getY(i)+n*.9);}
  g.setAttribute('color',new T.BufferAttribute(c,3));g.computeVertexNormals();sc.add(new T.Mesh(g,new T.MeshPhongMaterial({vertexColors:true,shininess:4,flatShading:true})));}
 // Earth on the horizon, with its thin blue atmosphere
 const earth=new T.Group();{const g=new T.SphereGeometry(150,low?32:64,low?16:32),p=g.attributes.position,c=new Float32Array(p.count*3);for(let i=0;i<p.count;i++){const x=p.getX(i)/150,y=p.getY(i)/150,z=p.getZ(i)/150,land=Math.sin(x*4.1+z*2.3)*Math.cos(y*3.7-x*1.9)+.4*Math.sin(z*9+y*5)>.35,ice=Math.abs(y)>.86;c.set(ice?[.85,.9,.95]:land?[.16,.3,.12]:[.03,.12,.34],i*3);}
  g.setAttribute('color',new T.BufferAttribute(c,3));earth.add(new T.Mesh(g,new T.MeshPhongMaterial({vertexColors:true,shininess:30,emissive:0x061428,fog:false})));
  earth.add(new T.Mesh(new T.SphereGeometry(158,low?24:48,low?12:24),new T.MeshBasicMaterial({color:0x4fb4ff,transparent:true,opacity:.18,side:T.BackSide,depthWrite:false,fog:false})));}
 earth.position.set(170,150,-1100);sc.add(earth);
 // the warfront glowing on the far horizon (the one Parasite red, ConquestWorldKit.PAR), and the pilot's base and tank in front
 const glow=new T.MeshBasicMaterial({color:root.ConquestWorldKit?.PAR.red??0xff3a1c,fog:false}),cyan=new T.MeshBasicMaterial({color:0x22e6ff}),amber=new T.MeshBasicMaterial({color:0xffb347});
 for(let i=0;i<(low?6:12);i++){const m=new T.Mesh(new T.OctahedronGeometry(2+i%3,0),glow);m.position.set(-500+i*90+(i%2)*30,-6-(i%3)*4,-760-(i%4)*40);sc.add(m);}
 const pad=new T.Mesh(new T.RingGeometry(6.2,6.7,64),cyan);pad.rotation.x=-Math.PI/2;pad.position.y=.06;sc.add(pad);
 const baseG=new T.Group();sc.add(baseG);const steel=new T.MeshPhongMaterial({color:0x4a5664,shininess:20,flatShading:true}),dark=new T.MeshPhongMaterial({color:0x222932,shininess:10,flatShading:true});
 // Session 5C: once the live state has the town, the hero shows the pilot's actual town (CC height by level, walls in their
 // blends, turrets, homes, banner) from the shared town kit, drawn with simple lit vertex colours in this renderer.
 // 5D: the town model is built over frames (townkit dioramaGen stepped in the hero loop, ~6 ms a frame) and attached when done:
 // the real kit on HIGH (CC1 and CC5 read as towns, not blocks), stand-ins on LOW. Nothing heavy runs in the hub's open task
 const townFinish=d=>{const mat=H.townMat||(H.townMat=new T.MeshPhongMaterial({vertexColors:true,shininess:12,flatShading:true}));d.traverse(o=>{if(!o.isMesh)return;const g=o.geometry,a=g.attributes.aCol;if(!a||!g.attributes.normal){o.visible=false;return;}
    if(!g.attributes.color){const c=new Float32Array(a.count*3);for(let i=0;i<a.count;i++){const e=1.25+Math.max(0,a.getW(i)-.32)*.9;c[i*3]=Math.min(1,a.getX(i)*e);c[i*3+1]=Math.min(1,a.getY(i)*e);c[i*3+2]=Math.min(1,a.getZ(i)*e);}g.setAttribute('color',new T.BufferAttribute(c,3));}o.material=mat;});
   d.position.y=1.2+d.userData.lift;const ped=new T.Mesh(new T.CylinderGeometry(19.5,21,1.2,8),dark);ped.position.y=.6;const g2=new T.Group();g2.add(ped,d);const rim=new T.Mesh(new T.TorusGeometry(19.6,.12,6,48),cyan);rim.rotation.x=Math.PI/2;rim.position.y=1.22;g2.add(rim);g2.rotation.x=.14;H.town=Object.assign({},d.userData.counts,{kit:d.userData.kit});return g2;};   /* tilted a little toward the hero camera, so the town's plan reads, not only its skyline */
 let townGen=null,townFor=null;
 const townStart=(p,g)=>{const TKit=root.ConquestTownKit,CS=root.ConquestStyle,PL=root.ConquestPlot;townGen=null;if(!TKit||!CS||!PL||!p?.b?.cc||!p.w)return false;try{H.cs=H.cs||CS.create(T,{low:true});const half=(PL.townH(p.cc)+2.5)*PL.GRID.cell,sc=(30+10*Math.min(1,(p.cc-1)/9))/(2*half),opts={low,scale:sc,vy:1,bv:2.85,wv:1.5};   /* owner gate: walls x1.5, buildings x2.85 */
   townGen=TKit.dioramaGen?TKit.dioramaGen(H.cs,p,opts):(function*(){return TKit.diorama(H.cs,p,opts);})();townFor=g;return true;}catch(e){H.townError=String(e&&e.message||e);return false;}};
 const townStep=()=>{if(!townGen)return;try{const t0=performance.now();let r;do{r=townGen.next();}while(!r.done&&performance.now()-t0<6);if(!r.done)return;townGen=null;const g2=townFinish(r.value);if(townFor&&townFor.parent!==null)townFor.add(g2);}catch(e){townGen=null;H.townError=String(e&&e.message||e);}};
 H.rebuild=s=>{baseG.clear();const p=s?.plot,cc=p?.cc||0;baseG.position.set(-13,0,-30);baseG.rotation.y=.5;
  if(townStart(p,baseG)){baseG.position.set(9,0,-21);baseG.rotation.y=.5;return;}   /* a little right of the title so the skyline is not all under the copy; the model arrives over the next frames */
  if(!cc){const ring=new T.Mesh(new T.RingGeometry(10,10.6,64),amber);ring.rotation.x=-Math.PI/2;ring.position.y=.1;baseG.add(ring);return;}
  let y=0;for(let k=0;k<Math.min(10,cc);k++){const r=7-k*.5,h=1.8+(k%2)*.6,m=new T.Mesh(new T.CylinderGeometry(r*.96,r,h,8),k%2?steel:dark);m.position.y=y+h/2;baseG.add(m);const ringM=new T.Mesh(new T.TorusGeometry(r*.97,.09,6,32),cyan);ringM.rotation.x=Math.PI/2;ringM.position.y=y+h;baseG.add(ringM);y+=h;}
  const beacon=new T.Mesh(new T.OctahedronGeometry(.8,0),cc>=9?new T.MeshBasicMaterial({color:0xffd36b}):cyan);beacon.position.y=y+3;baseG.add(beacon);
  for(const [x,z,w,h,d] of [[-14,4,8,5,10],[13,6,9,6,8],[-6,16,6,3,6]]){const m=new T.Mesh(new T.BoxGeometry(w,h,d),steel);m.position.set(x,h/2,z);baseG.add(m);const strip=new T.Mesh(new T.BoxGeometry(w*1.01,.18,.18),cyan);strip.position.set(x,h*.8,z+d/2);baseG.add(strip);}
  if(p?.banner){const pole=new T.Mesh(new T.BoxGeometry(.25,9,.25),dark);pole.position.set(9,4.5,-6);baseG.add(pole);const flag=new T.Mesh(new T.BoxGeometry(4,2.6,.1),new T.MeshBasicMaterial({color:p.banner.colors[0]}));flag.position.set(11,7.6,-6);baseG.add(flag);const st=new T.Mesh(new T.BoxGeometry(4,.5,.12),new T.MeshBasicMaterial({color:p.banner.colors[1]}));st.position.set(11,7.6,-6);baseG.add(st);}};
 H.rebuild(H.state||(()=>{try{return JSON.parse(localStorage.getItem(CACHE)||'null');}catch(e){return null;}})());
 // Your tank, built from your equipped loadout with the shared 3D kit. It is the pilot's CURRENT tank or nothing (owner, Nov 20-21;
 // js/meshy3d.js tankShow): while the server's loadout or the tank's model files are still on their way the pad stands empty
 // with a scan ring climbing over it; a failed download gives the code-built version of the same chassis and weapon.
 // tank.userData.tankId says what stands on the pad. The scan ring reuses the pad's material: no shader program of its own.
 const tank=new T.Group();tank.scale.setScalar(2.3);sc.add(tank);H.tank=tank;
 const scan=new T.Mesh(new T.RingGeometry(5.5,5.86,64),cyan);scan.rotation.x=-Math.PI/2;scan.visible=false;scan.userData.tankWait=true;sc.add(scan);
 let tankKey=null,tankGen=-1,tankDue=0;
 const tankClear=()=>{if(typeof Equipment3D!=='undefined')Equipment3D.releaseTree(tank);tank.traverse(o=>{if(o.geometry&&!o.geometry.userData.hfShared)o.geometry.dispose();});tank.clear();delete tank.userData.tankId;};
 const tankSync=now=>{const gen=typeof Meshy3D!=='undefined'?Meshy3D.generation:0;if(gen===tankGen&&now<tankDue)return;tankGen=gen;tankDue=now+400;
  const K3=typeof M3!=='undefined'?M3:null,L=typeof myLoadout==='function'?myLoadout():null;if(!K3||!L)return;
  const show=typeof tankShow==='function'?tankShow(L,3,true):'kit',key=JSON.stringify([show,L.c,L.w,L.cores,L.paint,L.skin,L.ap,typeof Equipment3D!=='undefined'&&Equipment3D.enabled?Equipment3D.generation:0]);if(key===tankKey)return;tankKey=key;
  tankClear();scan.visible=show==='wait';if(show==='wait')return;
  try{const proc=f=>show==='kit'&&typeof Meshy3D!=='undefined'?Meshy3D.withDetail('none',f):f(),mats=H.tankMats||(H.tankMats={lit:new T.MeshPhongMaterial({vertexColors:true,shininess:45}),shine:new T.MeshPhongMaterial({vertexColors:true,shininess:65}),glow:new T.MeshBasicMaterial({vertexColors:true})}),P=(typeof PAINTS!=='undefined'&&PAINTS[L.paint])||(typeof PAINTS!=='undefined'?PAINTS.stock:null);
   const body=new T.Group();body.rotation.y=-Math.PI/2;tank.add(body);const HK=proc(()=>K3.chassisKit(L.c.c,L.c.t,P,'#88cbdc',L.cores,L.skin==='lunar'));const hullB=K3.bake(HK.k);body.add(K3.meshOf(hullB,null,mats));for(const a of HK.anims||[]){const m=K3.meshOf(K3.bake(a.k),null,mats);m.position.set(...a.p);body.add(m);}
   const gun=new T.Group();gun.position.y=HK.meta.ty;body.add(gun);const W=proc(()=>K3.weaponKit(L.w.a,L.w.t,P,'#88cbdc',L.skin==='lunar',L.c.c,L.c.t));gun.scale.setScalar(W.meta.scale||K3.weaponScale(L.w.a,L.c.c));const gunB=K3.bake(W.k);gun.add(K3.meshOf(gunB,null,mats));for(const a of W.anims||[]){const m=K3.meshOf(K3.bake(a.k),null,mats);m.position.set(...a.p);gun.add(m);}
   if(K3.plates)K3.plates.on({ap:L.ap,paint:L.paint,cls:L.c.c,ct:L.c.t,arch:L.w.a,wt:L.w.t,low:typeof gfxMode==='function'&&gfxMode()==='low'},hullB,gunB,body,gun,mats);   // Hull Plating, as in every other view
   if(typeof Meshy3D!=='undefined')tank.userData.tankId=Meshy3D.label(L,HK.meta.meshy&&W.meta.meshy?'meshy':'kit');delete H.tankError;}catch(e){H.tankError=String(e&&e.message||e);tankClear();}};
 tankSync(performance.now());
 const resize=()=>{const w=host.clientWidth||390,h=host.clientHeight||380;renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();};resize();H.resize=resize;root.addEventListener('resize',resize);
 let t=0,last=performance.now();const loop=now=>{if(!H||H.disposed)return;const dt=Math.min(.05,(now-last)/1000);last=now;townStep();tankSync(now);if(!document.hidden){t+=reduce?0:dt;if(scan.visible){const k=reduce?.5:(now*.00042)%1;scan.position.y=.12+k*4.3;scan.scale.setScalar(1-.16*k);}const a=Math.sin(t*.05)*.18;cam.position.set(6+Math.sin(a)*8,8+Math.sin(t*.11)*.4,13+Math.cos(a)*2);cam.lookAt(0,1.6,-17);earth.rotation.y=t*.02;tank.rotation.y=Math.sin(t*.2)*.12+.55;renderer.render(sc,cam);H.info={calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,programs:renderer.info.programs?.length||0};}H.raf=requestAnimationFrame(loop);};
 H.renderer=renderer;H.scene=sc;cv.style.opacity='0';sc.background=new T.Color(0x03050a);H.raf=requestAnimationFrame(n=>{loop(n);cv.style.transition='opacity .6s';cv.style.opacity='1';const art=host.querySelector('.cq-hub-art');if(art){art.style.transition='opacity .6s';art.style.opacity='0';}});}
// Session 7T: a town action from the hub (read the raid log, a Peace Ward, call the Strike Beacon): one Conquest action, then the cards
async function townAct(action,fields){if(!H||!H.state||typeof apiFetch!=='function')return false;const me=H;try{const body={seq:H.state.seq+1,action,...(action.startsWith('town-')&&fields&&Object.keys(fields).length?{town:fields}:{})},r=await apiFetch('/api/conquest/action',body),j=await r.json();if(H!==me||H.disposed)return false;if(r.ok&&j.state){H.state=j.state;status(j.state,false);return true;}if(j.state)H.state=j.state;status(H.state,false);return false;}catch(_){return false;}}
function close(){if(!H)return;H.disposed=true;cancelAnimationFrame(H.raf);clearInterval(H.tick);if(H.resize)root.removeEventListener('resize',H.resize);if(H.tank&&typeof Equipment3D!=='undefined')Equipment3D.releaseTree(H.tank);/* the tank's Meshy models are shared: hand them back before the scene is torn down */Object.values(H.tankMats||{}).forEach(m=>m.dispose());if(H.scene)H.scene.traverse(o=>{o.geometry?.dispose?.();const m=o.material;if(m)(Array.isArray(m)?m:[m]).forEach(x=>x.dispose?.());});if(H.renderer){H.renderer.dispose();H.renderer.forceContextLoss?.();H.renderer.domElement.remove();}H=null;}
root.ConquestHub=Object.freeze({render,close,get state(){return H;}});
})(globalThis);
