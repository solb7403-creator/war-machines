"""Session 6B-V1, A (owner brief docs/conquest/audit/SESSION_06BV1_BRIEF.md): Hull Plating is drawn as real plates, in the real game.
Shipped client (index.html), real renderer, the real Meshy models:
 1. every chassis (9) x every tier (6): FRONT, LEFT and RIGHT plates stand on that chassis's manifest sockets (meta.plateSockets),
    LEFT and RIGHT mirror each other, and no plate stands further outside the model's own box than its own thickness
 2. every weapon (10, the Moonbeam included) x every tier: a TURRET cheek plate on each side, over the manifest's cheek anchors
 3. nothing moved: the tank's sockets (ty, cores, team), track and muzzle tips are identical with and without plates
 4. one draw per part (hull plates, turret plates) on HIGH and on LOW, drawn by the tank's own shader program (no new program);
    LOW's glow is static, HIGH's Moonheart core pulses; only tiers 3-6 carry a lit accent
 5. each tier wears its own mineral look, and a full Selenite / Moonheart set wears the set face; a look can be swapped per plate
    without new geometry (M3.plates.relook: UVs only)
 6. a full 3v3 in Moonheart sets: two plate draws per tank, the shader program list does not grow, HIGH and LOW
 7. mounting a plate seats it with a short highlight (the garage stage), then it rests exactly where an unanimated plate stands
 8. the code-built fallback tank (Meshy off): plates on every chassis, one draw per part on LOW
 9. Conquest (the world tank and the hub tank) wears the pilot's plates          [--conquest, slower]
Software GL: behaviour only. Run: python3 dev/tests/plates-browser.py [--conquest] [--only 1,2,...]"""
import os,sys,json,asyncio,argparse,pathlib
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from harness import open_game,start_dev,CHROME_ARGS
import shutil
from playwright.async_api import async_playwright
from urllib.parse import urlparse
ap=argparse.ArgumentParser();ap.add_argument('--conquest',action='store_true');ap.add_argument('--only',default='');A=ap.parse_args()
ONLY=set(A.only.split(',')) if A.only else None
ROOT=pathlib.Path(__file__).resolve().parents[2]
N=0
def ok(c,m,*d):
    global N;N+=1
    if not c:raise AssertionError(m+(' :: '+json.dumps(d)[:900] if d else ''))
# helpers that live in the page for the whole test
LIB=r"""()=>{
 const CLS=['scout','vanguard','titan'],ARCH=['pulse','twin','siege'];
 window.PT={CLS,ARCH,
  spec:s=>Object.assign({fits:undefined,cls:'vanguard',ct:1,arch:'pulse',wt:1,paint:'stock',lunar:false,team:TC[0],gems:'',boss:false,ghost:false,vl:0,vt:0,ap:null},s),
  mk:s=>buildTank(PT.spec(s),artR().mats),
  async load(){if(!Meshy3D.enabled)return [];const need=[];for(const c of CLS)for(let t=0;t<3;t++)need.push(Meshy3D.itemId.chassis(c,t));for(const a of ARCH)for(let t=0;t<3;t++)need.push(Meshy3D.itemId.weapon(a,t));need.push(Meshy3D.itemId.weapon('moon',2));
   for(const id of need)Meshy3D.request(id,'light');for(let i=0;i<900;i++){if(need.every(id=>{const e=Meshy3D.store.get(id+'|light');return e&&e.state!=='loading';}))break;await new Promise(r=>setTimeout(r,100));}
   return need.map(id=>(Meshy3D.store.get(id+'|light')||{}).state);},
  // bounds of a mesh's vertices [v0,v1) in the space of `ref` (an Object3D), optionally only one side of z
  box(m,ref,v0,v1,side){const P=m.geometry.attributes.position,V=new THREE.Vector3(),inv=new THREE.Matrix4();m.updateWorldMatrix(true,false);ref.updateWorldMatrix(true,false);inv.copy(ref.matrixWorld).invert();
   const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9],c=[0,0,0];let n=0;for(let i=v0||0;i<(v1||P.count);i++){V.fromBufferAttribute(P,i).applyMatrix4(m.matrixWorld).applyMatrix4(inv);if(side&&V.z*side<=0)continue;const a=[V.x,V.y,V.z];for(let k=0;k<3;k++){if(a[k]<lo[k])lo[k]=a[k];if(a[k]>hi[k])hi[k]=a[k];c[k]+=a[k];}n++;}
   return {lo,hi,c:c.map(v=>v/Math.max(1,n)),n};},
  plates(root){const out=[];root.traverse(o=>{if(o.isMesh&&o.userData.plate)out.push(o);else if(o.userData.plate&&o.userData.plate.kit)o.traverse(c=>{if(c.isMesh)out.push(c);});});return out;},
  model(root,kinds){let m=null;root.traverse(o=>{if(o.isMesh&&o.userData.meshy&&kinds.includes(o.userData.meshy.kind))m=o;});return m;},
  key:m=>m.material.customProgramCacheKey?m.material.customProgramCacheKey():'',
  meta:T=>JSON.stringify([T.meta.ty,T.meta.sockets,T.meta.track,T.meta.halos,T.wmeta.tips,T.wmeta.halos,T.tur.position.toArray(),T.ws]),
 };return true;}"""
# 1 + 3 + 4 + 5 for one quality: every chassis x tier
CHASSIS=r"""async(q)=>{
 const out=[];
 for(const c of PT.CLS)for(let t=0;t<3;t++){const bare=PT.mk({cls:c,ct:t}),bareMeta=PT.meta(bare),hull0=PT.model(bare.body,['chassis']);
  for(let tier=1;tier<=6;tier++){const T=PT.mk({cls:c,ct:t,ap:[tier,tier,tier,tier]}),hull=PT.model(T.body,['chassis']),pl=PT.plates(T.body).filter(m=>m.userData.plate.part==='body'),row={c,t,tier,meshes:pl.length,same:PT.meta(T)===bareMeta,hullSame:!!hull&&!!hull0&&hull.geometry===hull0.geometry};
   if(hull&&pl.length===1){const m=pl[0],G=m.geometry.userData.plate,hb=PT.box(hull,T.body),L=M3.plates.LOOK[tier],tile=M3.plates.lookTile(tier,tier>=5),uv=m.geometry.attributes.uv,A=M3.plates.state;
    row.S=hull.userData.meshy.asset.info.meta.plateSockets;row.hb=hb;row.th=L.th;row.keySame=PT.key(m)===PT.key(hull)&&PT.key(m)!=='';row.lambert=!!m.material.isMeshLambertMaterial;row.set=G.set;row.tile=tile;
    // a slot's plates are one or more sheets, each cut into segments (G.ranges, in slot order): the slot's box is the union of
    // its segments; every segment's UVs lie in its look's tile (the long-strip drawing of the same look for a track guard)
    row.r=[0,1,2].map(slot=>{const R=G.ranges.filter(r=>r.slot===slot),lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9],c=[0,0,0];let n=0,uvOk=true,strips=0;
     for(const r of R){const b=PT.box(m,T.body,r.v0,r.v1),ti=tile+(r.strip?8:0),tx=ti%A.cols,ty=Math.floor(ti/A.cols);strips+=r.strip?1:0;for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],b.lo[k]);hi[k]=Math.max(hi[k],b.hi[k]);c[k]+=b.c[k]*b.n;}n+=b.n;
      for(let i=r.v0;i<r.v1;i++){const u=uv.getX(i)*A.cols,v=uv.getY(i)*A.rows;if(u<tx-1e-5||u>tx+1+1e-5||v<ty-1e-5||v>ty+1+1e-5)uvOk=false;}}
     return {slot,segs:R.length,strips,tiers:[...new Set(R.map(r=>r.tier))],lo,hi,c:c.map(v=>v/Math.max(1,n)),n,uvOk};});
    row.order=G.ranges.map(r=>r.slot);
    const U=m.userData.meshy.U;row.gain=U.uGlowGain.value;row.anim=[U.uGlowAnim.value.x,U.uGlowAnim.value.y];}
   out.push(row);}}
 return out;}"""
WEAPONS=r"""async()=>{
 const out=[];
 for(const [a,t] of [...PT.ARCH.flatMap(a=>[0,1,2].map(t=>[a,t])),['moon',2]]){const sp={arch:a,wt:t,ct:a==='moon'?2:1},bare=PT.mk(sp),bareMeta=PT.meta(bare);
  for(let tier=1;tier<=6;tier++){const T=PT.mk(Object.assign({ap:[0,0,0,tier]},sp)),gun=PT.model(T.wg,['weapon','moon']),pl=PT.plates(T.wg),row={a,t,tier,meshes:pl.length,bodyPlates:PT.plates(T.body).length-pl.length,same:PT.meta(T)===bareMeta};
   if(gun&&pl.length===1){const m=pl[0],id=gun.userData.meshy.asset.info.id;row.id=id;row.C=Meshy3D.manifest.items[id].meta.cheeks;row.gb=PT.box(gun,T.wg);row.L=PT.box(m,T.wg,0,0,-1);row.R=PT.box(m,T.wg,0,0,1);row.th=M3.plates.LOOK[tier].th;row.keySame=PT.key(m)===PT.key(gun)&&PT.key(m)!=='';}
   out.push(row);}}
 return out;}"""
# the atlas: which tiers carry a lit accent (the mask's green channel), and that the six looks differ
ATLAS=r"""()=>{const S=M3.plates.state,at=M3.plates.atlas();for(let t=0;t<16;t++)M3.plates.paint(t);const mask=at.mask.image,base=at.base.image,W=mask.width,tw=W/S.cols,th=mask.height/S.rows,out=[];
 for(let t=0;t<16;t++){const cx=(t%S.cols)*tw,cy=Math.floor(t/S.cols)*th;let g=0,r=0,gg=0,b=0,n=0;for(let y=4;y<th-4;y+=2)for(let x=4;x<tw-4;x+=2){const i=((cy+y)*W+cx+x)*4;g=Math.max(g,mask.data[i+1]);r+=base.data[i];gg+=base.data[i+1];b+=base.data[i+2];n++;}out.push({glow:g,rgb:[r/n,gg/n,b/n]});}
 return {out,tiles:[1,2,3,4,5,6].map(t=>[M3.plates.lookTile(t,false),M3.plates.lookTile(t,true)])};}"""
PULSE=r"""async()=>{const T=PT.mk({ap:[6,6,6,6]}),m=PT.plates(T.body)[0],U=m.userData.meshy.U,mo=Meshy3D.motion(T.g),v=[];
 for(const t of [0,.4,.8,1.2,1.6,2.0]){if(mo&&mo.step)mo.step({left:0,right:0,shots:0,charge:0,phase:t},.4,false);v.push(+U.uCh.value[Meshy3D.CH.pulse].toFixed(4));}return {v,hasStep:!!(mo&&mo.step),keys:mo?Object.keys(mo):[]};}"""
RELOOK=r"""()=>{const T=PT.mk({ap:[3,3,3,0]}),m=PT.plates(T.body)[0],g=m.geometry.clone();g.userData.plate=JSON.parse(JSON.stringify(m.geometry.userData.plate));const M={geometry:g},P0=Array.from(g.attributes.position.array),U0=Array.from(g.attributes.uv.array);
 const done=M3.plates.relook(M,1,M3.plates.lookTile(6,false)),R=g.userData.plate.ranges.filter(x=>x.slot===1),uv=g.attributes.uv;let moved=0,other=0,range=0;for(const r of R)range+=r.v1-r.v0;for(let i=0;i<uv.count;i++){const d=Math.abs(uv.getX(i)-U0[i*2])+Math.abs(uv.getY(i)-U0[i*2+1]);if(d>1e-6){if(R.some(r=>i>=r.v0&&i<r.v1))moved++;else other++;}}
 return {done,moved,range,other,pos:Array.from(g.attributes.position.array).every((v,i)=>v===P0[i]),bad:M3.plates.relook(M,3,0)};}"""
MATCH=r"""async([ap,paints])=>{const rnd0=Math.random;let sd=20261205;Math.random=()=>{sd=(Math.imul(sd,1664525)+1013904223)>>>0;return sd/4294967296;};   // the matches compared below are the same match (same spawns, bots and shots): only the plates and finishes differ
 try{closeAll();save.welcomed=true;save.mp=5;save.gtype='arena';save.mode='3v3';save.map='classic';store();prepareMatch();startMatch();document.body.classList.add('battle');fit();
 units.forEach((u,i)=>{u.ap=ap?ap.slice():null;if(paints)u.paint=paints[i%paints.length];});
 for(let i=0;i<24;i++){update(1/30);fxTick(1/30);drawBattle();await new Promise(r=>setTimeout(r,30));}
 const per=[];let lit=0;
 RS.traverse(o=>{if(o.isMesh&&o.userData.plate)per.push(o.userData.plate.part);else if(o.isMesh&&o.userData.meshy&&o.userData.meshy.U.uLive&&o.userData.meshy.U.uLive.value.x>0)lit++;});
 const r={calls:R3.calls,progs:RR.info.programs.map(p=>p.cacheKey.slice(0,60)).sort(),units:units.length,plates:per.length,body:per.filter(p=>p==='body').length,mount:per.filter(p=>p==='mount').length,lit,q:R3.q};
 state='menu';document.body.classList.remove('battle');exitBattle();return r;}finally{Math.random=rnd0;}}"""
# a look painted a few rows at a time (M3.plates.rows, as the idle warm-up does) is byte for byte the look painted in one go
SLICED=r"""()=>{const P=M3.plates,S=P.state,at=P.atlas(),maps=['base','normal','orm','mask'],snap=()=>maps.map(k=>at[k].image.data.slice());
 for(let t=0;t<16;t++)P.paint(t);const whole=snap();let slices=0;
 for(const t of [0,5,7,13]){S.done.delete(t);const T=S.size,W=T*S.cols,ox=(t%S.cols)*T,oy=Math.floor(t/S.cols)*T;
  for(const k of maps){const d=at[k].image.data;for(let j=0;j<T;j++)for(let i=0;i<T;i++){const q=((oy+j)*W+ox+i)*4;d[q]=d[q+1]=d[q+2]=7;}}   // wiped first: a painter that did nothing cannot pass
  let n=0;while(!P.rows(t,()=>(++n%3)===0)){if(++slices>1e6)break;}}   // interrupted before every third row
 const now=snap();let diff=0,wiped=0;for(let m=0;m<4;m++)for(let i=0;i<now[m].length;i++)if(now[m][i]!==whole[m][i])diff++;
 P.paint(0);return {diff,slices,done:S.done.size,jobs:S.jobs.size,size:S.size};}"""
SEAT=r"""async()=>{
 let now=1000;M3.plates.clock(()=>now);
 const shot=(sp,o)=>{const cv=document.createElement('canvas');cv.width=260;cv.height=200;const x=cv.getContext('2d');artTank(x,260,200,PT.spec(sp),3,Object.assign({az:.95,el:.6,t:1.3},o));return x.getImageData(0,0,260,200).data;};
 const diff=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>24)n++;return n;};
 const base={cls:'vanguard',ct:1},S=M3.plates.state;
 shot(Object.assign({ap:[1,0,0,0],seat:'t'},base));const st0=JSON.parse(JSON.stringify(S.seat.get('t|body')));
 now=2000;const lifted=shot(Object.assign({ap:[2,0,0,0],seat:'t'},base));const st1=JSON.parse(JSON.stringify(S.seat.get('t|body')));
 now=2000+S.SEAT_MS*.45;const flash=shot(Object.assign({ap:[2,0,0,0],seat:'t'},base));
 now=2000+S.SEAT_MS+50;const rest=shot(Object.assign({ap:[2,0,0,0],seat:'t'},base));const st2=JSON.parse(JSON.stringify(S.seat.get('t|body')));
 const plain=shot(Object.assign({ap:[2,0,0,0]},base));
 // a view that never names a seat (battle, other pilots) never animates; a downgrade or two slots at once is not a mount
 now=5000;shot(Object.assign({ap:[2,2,0,0],seat:'t'},base));const st3=JSON.parse(JSON.stringify(S.seat.get('t|body')));
 now=9000;shot(Object.assign({ap:[4,4,0,0],seat:'t'},base));const st4=JSON.parse(JSON.stringify(S.seat.get('t|body')));
 M3.plates.clock(()=>performance.now());
 return {st0,st1,st2,st3,st4,lifted:diff(lifted,rest),flash:diff(flash,rest),settled:diff(rest,plain),ms:S.SEAT_MS};}"""
STAGE=r"""async()=>{
 const el=document.createElement('div');el.style.cssText='position:fixed;left:0;top:0;width:320px;height:240px;z-index:99999';document.body.appendChild(el);
 let now=1000;M3.plates.clock(()=>now);const wait=ms=>new Promise(r=>setTimeout(r,ms)),SM=M3.plates.state.SEAT_MS;
 const L=myLoadout(),S=new LunarShowroom(el,{idleMs:66,settleMs:8000});S.setContext('garage');
 S.setLoadout(Object.assign({},L,{ap:[0,0,0,0]}));await wait(300);const bare=PT.plates(S.scene).length;now=1400;S.setLoadout(Object.assign({},L,{ap:[0,1,0,0]}));await wait(200);const first=M3.plates.state.seat.get('garage|body');const firstAnim=first&&first.anim?{slot:first.anim.slot,tier:first.anim.tier}:null;
 S.setLoadout(Object.assign({},L,{ap:[2,1,1,0]}));await wait(400);const a=PT.plates(S.scene).map(m=>m.userData.plate.part);
 now=2000;S.setLoadout(Object.assign({},L,{ap:[3,1,1,0]}));await wait(400);
 const read=()=>{const hull=PT.model(S.scene,['chassis']),pl=PT.plates(S.scene).find(m=>m.userData.plate.part==='body');return {lift:+pl.userData.meshy.U.uCh.value[0].toFixed(4),flash:+hull.userData.meshy.U.uFlash.value.toFixed(4)};};
 const t0=read(),st=M3.plates.state.seat.get('garage|body');now=2000+SM*.45;await wait(400);const t1=read();now=2000+SM+60;await wait(400);const t2=read();
 now=4000;S.setLoadout(Object.assign({},L,{ap:[3,1,1,3]}));await wait(300);const b=PT.plates(S.scene).map(m=>m.userData.plate.part),sm=M3.plates.state.seat.get('garage|mount');
 const r={bare,firstAnim,a,b,t0,t1,t2,front:st&&st.anim?{slot:st.anim.slot,tier:st.anim.tier}:null,anim:sm&&sm.anim?{slot:sm.anim.slot,tier:sm.anim.tier}:null};S.dispose();el.remove();M3.plates.clock(()=>performance.now());return r;}"""
ART=r"""()=>{save.ap=[4,4,4,4];const a=mySpec().ap;save.ap=[0,0,0,0];const b=mySpec().ap;return {a,b};}"""
FALLBACK=r"""async(q)=>{const out=[];
 for(const c of PT.CLS)for(let t=0;t<3;t++){const bare=PT.mk({cls:c,ct:t,arch:PT.ARCH[t],wt:t}),T=PT.mk({cls:c,ct:t,arch:PT.ARCH[t],wt:t,ap:[6,5,3,4]});
  const body=PT.plates(T.body),gun=PT.plates(T.wg),all=new Set(body);out.push({c,t,body:body.filter(m=>!gun.includes(m)).length,gun:gun.length,same:PT.meta(T)===PT.meta(bare),meshy:!!T.meta.meshy,
   tris:body.reduce((n,m)=>n+m.geometry.attributes.position.count/3,0)});}
 return out;}"""
def near(a,b,e):return abs(a-b)<=e
def check_chassis(rows,q):
    ok(len(rows)==54,q+': 9 chassis x 6 tiers built',len(rows))
    for r in rows:
        tag='%s %s %d tier %d'%(q,r['c'],r['t'],r['tier'])
        ok(r['meshes']==1,tag+': the hull plates are ONE draw',r['meshes'])
        ok(r['same'],tag+': sockets (ty, cores, team), track and muzzle tips are unchanged by plates')
        ok(r['hullSame'],tag+': the hull model itself is the same geometry')
        ok(r['keySame'],tag+': drawn by the tank\'s own shader program')
        ok(r['lambert']==(q=='low'),tag+': LOW uses the LOW material',r['lambert'])
        ok(r['order']==sorted(r['order']) and set(r['order'])=={0,1,2},tag+': FRONT, LEFT and RIGHT are all there, laid slot by slot',r['order'])
        F,L,R=r['r'];S=r['S'];hb=r['hb'];th=r['th']
        ok(F['segs']>=1 and L['segs']>=1 and R['segs']==L['segs'] and R['strips']==L['strips'],tag+': plates per slot (LEFT and RIGHT the same)',F['segs'],L['segs'],R['segs'])
        ok(all(P['tiers']==[r['tier']] for P in (F,L,R)),tag+': every plate of a slot is its slot\'s tier')
        # on its sockets: the socket's place along and across the hull lies inside the slot's own span
        ok(F['lo'][0]-.03<=S['front'][0]<=F['hi'][0]+.13 and abs(F['c'][2])<.02 and F['c'][0]>hb['c'][0],tag+': FRONT sits on the nose socket, centred',F,S['front'])
        for P,k,sd in ((L,'left',-1),(R,'right',1)):
            ok(P['lo'][0]<=S[k][0]<=P['hi'][0],tag+': '+k+' spans its socket along the hull',P,S[k])
            outer=max(abs(P['lo'][2]),abs(P['hi'][2]));ok(P['c'][2]*sd>0 and abs(outer-abs(S[k][2]))<.2,tag+': '+k+' stands on its own side at the socket\'s width',outer,S[k])
        ok(all(near(L['c'][i],R['c'][i]*(-1 if i==2 else 1),.02) for i in range(3)),tag+': LEFT and RIGHT mirror each other',L['c'],R['c'])
        # inside the silhouette: a plate seated on the outermost face stands its own thickness proud, never more
        for P in (F,L,R):
            out=max(max(hb['lo'][i]-P['lo'][i],P['hi'][i]-hb['hi'][i]) for i in range(3))
            ok(out<=th+.006,tag+': slot %d stays inside the hull\'s outline (at most its own thickness %.3f proud)'%(P['slot'],th),round(out,4))
            ok(P['lo'][1]>=-.01,tag+': no plate below the ground')
        # the look: every UV of the slot lies in its tier's tile (the set face for a full Selenite / Moonheart set)
        ok(r['set']==(r['tier'] if r['tier']>=5 else 0),tag+': set flag',r['set'])
        for P in (F,L,R):ok(P['uvOk'],tag+': slot %d wears its tier\'s look tile'%P['slot'],r['tile'])
        ok(r['anim'][1]==(.55 if r['tier']>=5 else 0),tag+': only a full top-tier set breathes as one',r['anim'])
def check_weapons(rows,q):
    ok(len(rows)==60,q+': 10 weapons x 6 tiers',len(rows))
    for r in rows:
        tag='%s %s %d tier %d'%(q,r['a'],r['t'],r['tier'])
        ok(r['meshes']==1 and r['bodyPlates']==0,tag+': the TURRET plates are ONE draw, and nothing on the hull',r['meshes'],r['bodyPlates'])
        ok(r['same'],tag+': muzzle tips and sockets unchanged');ok(r['keySame'],tag+': the weapon\'s own shader program')
        C=r['C'];L=r['L'];R=r['R'];gb=r['gb'];th=r['th']
        ok(len(C)==2 and C[0][2]<0<C[1][2],tag+': the manifest names a cheek on each side',C)
        ok(L['n']>=16 and L['n']==R['n'],tag+': a plate on each cheek, the same plate on both',L['n'],R['n'])
        for P,c in ((L,C[0]),(R,C[1])):
            ok(P['lo'][0]-.02<=c[0]<=P['hi'][0]+.02 and P['lo'][1]-.02<=c[1]<=P['hi'][1]+.02,tag+': the cheek plate covers its manifest anchor',P,c)
            out=max(max(gb['lo'][i]-P['lo'][i],P['hi'][i]-gb['hi'][i]) for i in range(3))
            ok(out<=th+.006,tag+': the cheek stays inside the weapon\'s outline',round(out,4))
        # each cheek seats on its own side's surface, and a Meshy weapon is not mirrored to the millimetre: the pair agrees within 6 cm
        ok(all(near(L['c'][i],R['c'][i]*(-1 if i==2 else 1),.06) for i in range(3)),tag+': the cheeks are a pair',L['c'],R['c'])
async def game(p,w=390,h=844,init=''):
    # the local Chromium if there is one, else the browser Playwright installed (CI)
    path=os.environ.get('CHROMIUM_PATH') or shutil.which('chromium') or ('/opt/pw-browsers/chromium' if os.path.exists('/opt/pw-browsers/chromium') else None)
    br=await p.chromium.launch(args=CHROME_ARGS+['--enable-unsafe-swiftshader'],**({'executable_path':path} if path else {}))
    b,pg,errs=await open_game(p,w,h,scale=1,init="window.LUNAR_NO_AUTOGFX=1;"+init,browser=br)
    await pg.wait_for_function("()=>typeof R3!=='undefined'&&(R3.ready||R3.failed)",timeout=30000)
    await pg.evaluate("()=>{save.welcomed=true;save.mp=5;store();closeAll();}");await pg.evaluate(LIB);return b,pg,errs
want=lambda k:ONLY is None or k in ONLY
async def main():
    start_dev()
    async with async_playwright() as p:
        if want('meshy'):
            for q in ('high','low'):
                b,pg,errs=await game(p)   # a fresh page per quality: the program list is counted per page
                await pg.evaluate("(g)=>setGfx(g)",q);await pg.wait_for_timeout(500)
                st=await pg.evaluate("()=>PT.load()");ok(len(st)==19 and all(s=='ready' for s in st),q+': the 19 Meshy tank models loaded',st)
                check_chassis(await pg.evaluate(CHASSIS,q),q);print('plates-browser: %s chassis x tiers OK'%q,flush=True)
                check_weapons(await pg.evaluate(WEAPONS),q);print('plates-browser: %s weapons x tiers OK'%q,flush=True)
                pu=await pg.evaluate(PULSE);ok(pu['hasStep'],'the tank motion drives the plates\' channels',pu['keys'])
                if q=='high':ok(max(pu['v'])-min(pu['v'])>.2,'HIGH: the Moonheart core pulses',pu['v'])
                else:ok(max(pu['v'])-min(pu['v'])<1e-6 and pu['v'][0]>.5,'LOW: the glow is static and lit',pu['v'])
                if q=='high':
                    at=await pg.evaluate(ATLAS);ga=[x['glow'] for x in at['out']];g=ga[:8]
                    sl=await pg.evaluate(SLICED);ok(sl['diff']==0 and sl['slices']>100 and sl['done']==16 and sl['jobs']==0,'a look painted a few rows at a time is byte for byte the look painted in one go',sl)
                    ok(g[0]==0 and g[1]==0,'Ferrite and Ilmenite carry no lit accent',g);ok(all(v>120 for i,v in enumerate(g) if i>=2 and i!=4),'Armalcolite, Tranquillityite and Moonheart (and both set faces) carry one',g);ok(30<g[4]<g[6],'a lone Selenite plate is glass with a faint lit facet edge; the full set lights its frame',g)
                    ok(len(ga)==16 and all((ga[i]>60)==(ga[i+8]>60) for i in range(8)),'each look\'s long-strip drawing (the track guards) is lit, or unlit, as its panel is',ga);rgb=[x['rgb'] for x in at['out'][:6]];ok(all(sum(abs(rgb[i][k]-rgb[j][k]) for k in range(3))>18 for i in range(6) for j in range(i)),'the six mineral looks are six different plates',rgb)
                    ok(rgb[0][0]>rgb[0][2]*1.5,'Ferrite reads rust',rgb[0]);ok(max(rgb[1])<70 and max(rgb[5])<60,'Ilmenite and Moonheart read black',rgb[1],rgb[5]);ok(rgb[4][2]>rgb[4][1] and min(rgb[4])>110,'Selenite reads pale silver-violet',rgb[4])
                    ok([t[0] for t in at['tiles']]==[0,1,2,3,4,5] and at['tiles'][4][1]==6 and at['tiles'][5][1]==7 and at['tiles'][0][1]==0,'look tiles: one per mineral, a set face for Selenite and Moonheart',at['tiles'])
                    rl=await pg.evaluate(RELOOK);ok(rl['done'] and rl['moved']==rl['range'] and rl['other']==0 and rl['pos'] and rl['bad'] is False,'a plate\'s look changes by UVs alone: no new geometry (6B-V2 plate finishes)',rl)
                    se=await pg.evaluate(SEAT)
                    ok(se['st0']['anim'] is None,'the first sight of a tank is not a mount',se['st0']);ok(se['st1']['anim'] and se['st1']['anim']['slot']==0 and se['st1']['anim']['tier']==2,'one slot a tier higher = that plate seats',se['st1'])
                    ok(se['lifted']>150,'the seating plate starts lifted off the hull',se['lifted'])
                    ok(se['settled']<=8,'after %d ms the plate rests exactly where an unanimated plate stands'%se['ms'],se['settled'])
                    ok(se['st3']['anim'] and se['st3']['anim']['slot']==1,'the next single mount seats too',se['st3']);ok(se['st4']['anim'] is None or se['st4']['anim']['slot']==1,'two slots changing at once is not a mount (a loadout swap)',se['st4'])
                    sg=await pg.evaluate(STAGE);ok(sorted(sg['a'])==['body'] and sorted(sg['b'])==['body','mount'],'the garage stage wears the pilot\'s plates',sg)
                    ok(sg['bare']==0 and sg['firstAnim']=={'slot':1,'tier':1},'garage: the very first plate on a bare tank seats with the highlight too',sg);ok(sg['front']=={'slot':0,'tier':3} and sg['t0']['lift']>.9 and sg['t0']['flash']==0,'garage: the FRONT plate just mounted starts lifted off the hull',sg);ok(sg['t1']['lift']<.05 and sg['t1']['flash']>.03,'garage: it lands and the hull lights under it',sg);ok(sg['t2']=={'lift':0,'flash':0},'garage: then it rests, the highlight gone',sg);ok(sg['anim'] and sg['anim']['slot']==3 and sg['anim']['tier']==3,'mounting the TURRET plate in the garage seats it with the highlight',sg)
                    ar=await pg.evaluate(ART);ok(ar['a']==[4,4,4,4] and ar['b'] is None,'the pilot\'s own tank pictures wear their plates',ar)
                # a full 3v3: first without plates, then every tank in a Moonheart set
                m0=await pg.evaluate(MATCH,[None,None]);m1=await pg.evaluate(MATCH,[[6,6,6,6],None]);m2=await pg.evaluate(MATCH,[[6,6,6,6],['scorch_live','maglev_live','arc_live','vent_live','devil_live','grid_live']])
                ok(m0['units']==6 and m0['plates']==0,q+': a 3v3 without plates draws none',m0['plates'])
                ok(m1['body']==6 and m1['mount']==6,q+': every tank of a 3v3 in a Moonheart set = two plate draws per tank',m1['body'],m1['mount'])
                ok(set(m1['progs'])<=set(m0['progs']),q+': plates add no shader program',sorted(set(m1['progs'])-set(m0['progs'])))
                ok(m1['calls']-m0['calls']<=12,q+': at most two draws per tank on top of the bare match',m0['calls'],m1['calls'])
                # the brief's budget case: every tank in a Moonheart set AND a LIVE finish
                ok(m0['lit']==0 and m2['lit']>=12 and m2['body']==6 and m2['mount']==6 and set(m2['progs'])<=set(m0['progs']) and m2['calls']-m0['calls']<=12,q+': every tank in a Moonheart set and a LIVE finish: no program and at most two draws per tank on top of the bare match',m0['calls'],m2['calls'],sorted(set(m2['progs'])-set(m0['progs'])))
                print('plates-browser: %s match: %d draws bare, %d in six Moonheart sets, %d with a LIVE finish on every tank too, %d programs'%(q,m0['calls'],m1['calls'],m2['calls'],len(m2['progs'])),flush=True)
                ok(not errs,'no page errors',errs[:4]);await b.close()
        if want('fallback'):
            for q in ('high','low'):
                b,pg,errs=await game(p,init="window.LUNAR_MESHY=false;");await pg.evaluate("(g)=>setGfx(g)",q);await pg.wait_for_timeout(400)
                rows=await pg.evaluate(FALLBACK,q);ok(len(rows)==9,'nine code-built hulls')
                for r in rows:
                    tag='%s code-built %s %d'%(q,r['c'],r['t']);ok(not r['meshy'],tag+' is code-built');ok(r['same'],tag+': sockets and muzzle tips unchanged')
                    ok(r['body']==1 and r['gun']==1 if q=='low' else 1<=r['body']<=2 and 1<=r['gun']<=2,tag+': plates drawn, one draw per part on LOW (the lit accent is a second draw on HIGH)',r['body'],r['gun'])
                    ok(r['tris']>100,tag+': real plates, not slabs',r['tris'])
                ok(not errs,'no page errors',errs[:4]);await b.close();print('plates-browser: %s code-built fallback OK'%q,flush=True)
        if A.conquest and want('conquest'):
            path=os.environ.get('CHROMIUM_PATH') or shutil.which('chromium') or ('/opt/pw-browsers/chromium' if os.path.exists('/opt/pw-browsers/chromium') else None)
            b=await p.chromium.launch(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'],**({'executable_path':path} if path else {}))
            ctx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=1,has_touch=True,is_mobile=True,reduced_motion='reduce');page=await ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            await page.add_init_script('window.LUNAR_LOCAL_ECO=1;window.LUNAR_NO_CS=1;window.LUNAR_NO_PVP=1;window.LUNAR_NO_AUTOGFX=1;try{localStorage.setItem("lunar-conquest-onboarding-v1","1")}catch(e){}')
            async def route(r):
                u=urlparse(r.request.url);f=ROOT/u.path.lstrip('/')
                if u.netloc=='lunar.test' and f.is_file():return await r.fulfill(path=str(f))
                await r.abort()
            await page.route('**/*',route);await page.goto('https://lunar.test/index.html');await page.wait_for_function('typeof Conquest!=="undefined"&&typeof closeAll==="function"')
            await page.evaluate('closeAll();save.welcomed=true;save.gfx="high";save.ap=[6,5,4,3];uiDirty();');await page.locator('[data-act="conquest"]').click()
            await page.wait_for_function('!!document.querySelector(".cq-hub canvas, .cq-hub")',timeout=60000);await page.wait_for_timeout(2500)
            await page.get_by_role('button',name='ENTER CONQUEST',exact=True).click();await page.wait_for_function('typeof Conquest!=="undefined"&&!!Conquest.view',timeout=120000)
            if await page.locator('.cq-transmission').count():await page.locator('.cq-story-start').click()
            await page.wait_for_function('Conquest.view.pending===0&&!!Conquest.view.vehicle&&Conquest.view.vehicle.children.length>0',timeout=240000);await page.wait_for_timeout(1500)
            v=await page.evaluate('(()=>{const out=[];Conquest.view.vehicle.traverse(o=>{if(o.userData.plate&&(o.isMesh||o.userData.plate.kit))out.push({part:o.userData.plate.part,a:o.userData.plate.a});});return {out,ap:myLoadout().ap,id:Conquest.view.vehicle.userData.tankId||null};})()')
            ok(v['ap']==[6,5,4,3],'the pilot\'s plates are in the loadout',v['ap']);ok(sorted(x['part'] for x in v['out'])==['body','mount'] and all(x['a']==[6,5,4,3] for x in v['out']),'the Conquest tank wears the pilot\'s plates: one object for the hull, one for the turret',v)
            ok(not errors,'no page errors in Conquest',errors[:4]);await b.close();print('plates-browser: Conquest tank OK',flush=True)
    print('plates-browser: %d checks OK'%N)
asyncio.run(main())
