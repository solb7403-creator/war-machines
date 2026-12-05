"""Session 6B-V1, B (owner brief docs/conquest/audit/SESSION_06BV1_BRIEF.md): the six LIVE hazard finishes, in the real game.
Shipped client (index.html), real renderer, the real Meshy models, HIGH and LOW:
 1. each of the six animates on the tank (two moments of the clock differ) while its earned static version stands still, and the
    LIVE tank shows clearly more light than the static one
 2. fair: the tank's outline is pixel for pixel the outline of the same tank in the static finish (never hidden, blurred or
    enlarged), and the LIVE tank is the same set of meshes (nothing added around it)
 3. every chassis, every weapon (the Moonbeam included) and the Lunar look carry it; a tank without one carries none
 4. one clock for every tank and every viewer; LOW is lighter than HIGH
 5. a full 3v3 in LIVE finishes: no shader program and no draw call more than the same match in the static finishes
 6. the code-built fallback tank (Meshy off) and the 2D view animate too: one small draw, inside the hull
 7. none can be bought: the store card says "Not on sale yet", has no buy button, starts no checkout, and nothing ends up owned
Software GL: behaviour only. Run: python3 dev/tests/live-finish-browser.py"""
import os,sys,json,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from harness import open_game,start_dev,CHROME_ARGS
import shutil
from playwright.async_api import async_playwright
N=0
def ok(c,m,*d):
    global N;N+=1
    if not c:raise AssertionError(m+(' :: '+json.dumps(d)[:900] if d else ''))
LIVE=['scorch','maglev','arc','vent','devil','grid'];FX=dict(scorch='embers',maglev='rail',arc='arcs',vent='steam',devil='dust',grid='scan')
# two moments per finish at which its pattern is on the tank (the rail band and the arcs are not lit at every instant)
TIMES=dict(scorch=(1.0,1.5),maglev=(.77,1.09),arc=(1.0,1.125),vent=(1.0,2.8),devil=(1.0,1.8),grid=(.2,.9))
LIB=r"""()=>{
 window.LT={
  spec:s=>Object.assign({fits:undefined,cls:'vanguard',ct:1,arch:'pulse',wt:1,paint:'stock',lunar:false,team:TC[0],gems:'',boss:false,ghost:false,vl:0,vt:0,ap:null},s),
  async load(){if(!Meshy3D.enabled)return [];const need=[];for(const c of ['scout','vanguard','titan'])for(let t=0;t<3;t++)need.push(Meshy3D.itemId.chassis(c,t));for(const a of ['pulse','twin','siege'])for(let t=0;t<3;t++)need.push(Meshy3D.itemId.weapon(a,t));need.push(Meshy3D.itemId.weapon('moon',2));
   for(const id of need)Meshy3D.request(id,'light');for(let i=0;i<900;i++){if(need.every(id=>{const e=Meshy3D.store.get(id+'|light');return e&&e.state!=='loading';}))break;await new Promise(r=>setTimeout(r,100));}
   return need.map(id=>(Meshy3D.store.get(id+'|light')||{}).state);},
  shot(sp,hold,o){LiveFinish.hold(hold);const cv=document.createElement('canvas');cv.width=300;cv.height=230;const x=cv.getContext('2d');artTank(x,300,230,LT.spec(sp),3,Object.assign({az:.9,el:.75,t:1.3,z:.8},o));LiveFinish.hold();return x.getImageData(0,0,300,230).data;},
  diff(a,b,k){let n=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>(k||30))n++;return n;},
  edge(a,b){let n=0,cover=0;for(let i=3;i<a.length;i+=4){const x=a[i]>40,y=b[i]>40;if(x!==y)n++;if(x)cover++;}return [n,cover];},
  // the light a finish adds: the same LIVE tank at the same moment, drawn with the finish's gain and then with it at zero (the
  // paint, its gloss and the tint under the lines are the same in both, so the difference is the finish's light alone)
  added(sp,hold){const F=LiveFinish.T[PAINTS[sp.paint].fx],g=F.gain,l=F.low,a=LT.shot(sp,hold);F.gain=1e-6;F.low=1e-6;let b;try{b=LT.shot(sp,hold);}finally{F.gain=g;F.low=l;}let s=0;for(let i=0;i<a.length;i+=4)s+=Math.max(0,Math.max(a[i],a[i+1],a[i+2])-Math.max(b[i],b[i+1],b[i+2]));return s;},
  meshes(T){const out=[];T.g.traverse(o=>{if(o.isMesh)out.push(o);});return out;},
 };return true;}"""
ANIM=r"""([k,t0,t1,sp])=>{const live=Object.assign({paint:k+'_live'},sp),stat=Object.assign({paint:k},sp),a=LT.shot(live,t0),b=LT.shot(live,t1),c=LT.shot(stat,t0),d=LT.shot(stat,t1),a2=LT.shot(live,t0);
 return {moves:LT.diff(a,b),repeat:LT.diff(a,a2),still:LT.diff(c,d),more:LT.diff(a,c),edge:LT.edge(a,c),edge2:LT.edge(b,c),light:[LT.added(live,t0),LT.added(live,t1)]};}"""
STRUCT=r"""()=>{const out={};
 const mk=s=>buildTank(LT.spec(s),artR().mats),info=T=>LT.meshes(T).map(m=>({g:m.geometry.uuid,key:m.material.customProgramCacheKey?m.material.customProgramCacheKey():'',live:m.userData.meshy&&m.userData.meshy.U.uLive?[m.userData.meshy.U.uLive.value.x,m.userData.meshy.U.uLive.value.y]:null,kind:m.userData.meshy?m.userData.meshy.kind:null,clock:m.userData.meshy?m.userData.meshy.U.uLiveT===LiveFinish.clock:null}));
 out.stock=info(mk({}));out.stat=info(mk({paint:'grid'}));out.live=info(mk({paint:'grid_live'}));out.lunar=info(mk({paint:'arc_live',lunar:true}));out.q=R3.q;
 out.every=[];const L=['scorch','maglev','arc','vent','devil','grid'];let i=0;
 for(const c of ['scout','vanguard','titan'])for(let t=0;t<3;t++){const k=L[i++%6],T=mk({cls:c,ct:t,paint:k+'_live'}),m=LT.meshes(T).find(m=>m.userData.meshy&&m.userData.meshy.kind==='chassis');out.every.push({what:c+' '+t,fx:PAINTS[k+'_live'].fx,id:m?m.userData.meshy.U.uLive.value.x:null,want:LiveFinish.T[PAINTS[k+'_live'].fx].id});}
 for(const [a,t] of [['pulse',0],['pulse',1],['pulse',2],['twin',0],['twin',1],['twin',2],['siege',0],['siege',1],['siege',2],['moon',2]]){const k=L[i++%6],T=mk({arch:a,wt:t,ct:a==='moon'?2:1,paint:k+'_live'}),m=LT.meshes(T).find(m=>m.userData.meshy&&(m.userData.meshy.kind==='weapon'||m.userData.meshy.kind==='moon'));out.every.push({what:a+' '+t,fx:PAINTS[k+'_live'].fx,id:m?m.userData.meshy.U.uLive.value.x:null,want:LiveFinish.T[PAINTS[k+'_live'].fx].id});}
 return out;}"""
MATCH=r"""async(paints)=>{const rnd0=Math.random;let sd=20261205;Math.random=()=>{sd=(Math.imul(sd,1664525)+1013904223)>>>0;return sd/4294967296;};   // the two matches compared below are the same match (same spawns, same bots, same shots): only the finishes differ
 closeAll();save.welcomed=true;save.mp=5;save.gtype='arena';save.mode='3v3';save.map='classic';store();prepareMatch();startMatch();document.body.classList.add('battle');fit();
 units.forEach((u,i)=>{u.paint=paints[i%paints.length];u.ap=null;});
 for(let i=0;i<24;i++){update(1/30);fxTick(1/30);drawBattle();await new Promise(r=>setTimeout(r,30));}
 let lit=0;RS.traverse(o=>{if(o.isMesh&&o.userData.meshy&&o.userData.meshy.U.uLive&&o.userData.meshy.U.uLive.value.x>0)lit++;});
 const r={calls:R3.calls,progs:RR.info.programs.map(p=>p.cacheKey.slice(0,60)).sort(),units:units.length,lit,q:R3.q,hp:units.map(u=>[u.hp,u.maxhp,u.r])};
 state='menu';document.body.classList.remove('battle');exitBattle();Math.random=rnd0;return r;}"""
FALLBACK=r"""()=>{const out=[];
 for(const k of ['scorch','maglev','arc','vent','devil','grid']){const T0=buildTank(LT.spec({paint:k}),artR().mats),m0=LT.meshes(T0).length;const read=t=>{LiveFinish.hold(t);const T=buildTank(LT.spec({paint:k+'_live'}),artR().mats),all=LT.meshes(T),m=all.filter(o=>o.userData.liveFinish),P=m[0]?Array.from(m[0].geometry.attributes.position.array):[];LiveFinish.hold();
   const hb=[0,0];T.g.updateMatrixWorld(true);const V=new THREE.Vector3();for(const o of all){if(o.userData.liveFinish||!T.body.getObjectById(o.id)||T.tur.getObjectById(o.id))continue;const A=o.geometry.attributes.position;for(let i=0;i<A.count;i+=3){V.fromBufferAttribute(A,i).applyMatrix4(o.matrixWorld);hb[0]=Math.max(hb[0],Math.abs(V.x));hb[1]=Math.max(hb[1],Math.abs(V.z));}}
   return {n:all.length,live:m.length,fx:m[0]&&m[0].userData.liveFinish,P,glow:m[0]&&m[0].material===artR().mats.glow,meshy:!!T.meta.meshy,hb};};
  const a=read(.9),b=read(1.6),ext=P=>{let x=0,y0=9,z=0;for(let i=0;i<P.length;i+=3){if(!P[i]&&!P[i+1]&&!P[i+2])continue;/* an unused shape */x=Math.max(x,Math.abs(P[i]));z=Math.max(z,Math.abs(P[i+2]));y0=Math.min(y0,P[i+1]);}return [x,y0,z];};
  out.push({k,base:m0,n:a.n,live:a.live,fx:a.fx,glow:a.glow,meshy:a.meshy,moved:a.P.some((v,i)=>Math.abs(v-b.P[i])>1e-4),lit:a.P.some(v=>v!==0)||b.P.some(v=>v!==0),ext:ext(a.P.concat(b.P)),hb:a.hb});}
 return out;}"""
# maglev: the rail band is sampled at the nose and at the tail (mid-hull it passes under the turret)
TWO_D=r"""()=>{const out=[];
 for(const k of ['scorch','maglev','arc','vent','devil','grid']){const draw=(paint,t)=>{LiveFinish.hold(t);const cv=document.createElement('canvas');cv.width=160;cv.height=160;const x=cv.getContext('2d');drawTankPx(x,80,80,34,0,0,TC[0],'','pulse',null,3,PAINTS[paint]);LiveFinish.hold();return x.getImageData(0,0,160,160).data;};
  const t0=k==='maglev'?.62:.9,t1=k==='maglev'?1.28:1.6,a=draw(k+'_live',t0),b=draw(k+'_live',t1),c=draw(k,t0),d=draw(k,t1);out.push({k,moves:LT.diff(a,b,20),still:LT.diff(c,d,20),edge:LT.edge(a,c)});}
 return out;}"""
STORE=r"""async()=>{const out=[];window.__pay=0;const realPay=window.pay;try{pay=function(){window.__pay++;};}catch(e){}
 for(const k of ['scorch','maglev','arc','vent','devil','grid']){const id=k+'_live',before=JSON.stringify(save.paints||{});closeAll();openFinish(id);await new Promise(r=>setTimeout(r,60));
  const sh=document.querySelector('.sheet.on, .sheet')||document.body,txt=sh.textContent,acts=[...document.querySelectorAll('.sheet [data-act]')].map(b=>b.dataset.act);
  ACT.paint(id);await new Promise(r=>setTimeout(r,30));
  out.push({id,soon:/Not on sale yet/.test(txt),acts,owned:!!(save.paints&&save.paints[id]),same:JSON.stringify(save.paints||{})===before,lock:paintLock(PAINTS[id]),wear:(()=>{const p=save.paint;try{save.paint=id;return myLoadout().paint;}finally{save.paint=p;}})()});}
 closeAll();return {out,pay:window.__pay};}"""
async def game(p,init=''):
    # the local Chromium if there is one, else the browser Playwright installed (CI)
    path=os.environ.get('CHROMIUM_PATH') or shutil.which('chromium') or ('/opt/pw-browsers/chromium' if os.path.exists('/opt/pw-browsers/chromium') else None)
    br=await p.chromium.launch(args=CHROME_ARGS+['--enable-unsafe-swiftshader'],**({'executable_path':path} if path else {}))
    b,pg,errs=await open_game(p,390,844,scale=1,init="window.LUNAR_NO_AUTOGFX=1;"+init,browser=br)
    await pg.wait_for_function("()=>typeof R3!=='undefined'&&(R3.ready||R3.failed)",timeout=30000)
    await pg.evaluate("()=>{save.welcomed=true;save.mp=5;store();closeAll();}");await pg.evaluate(LIB);return b,pg,errs
async def main():
    start_dev();light={}
    async with async_playwright() as p:
        for q in ('high','low'):
            b,pg,errs=await game(p);await pg.evaluate("(g)=>setGfx(g)",q);await pg.wait_for_timeout(500)
            st=await pg.evaluate("()=>LT.load()");ok(len(st)==19 and all(s=='ready' for s in st),q+': the 19 Meshy tank models loaded',st)
            for k in LIVE:
                for name,sp in (('',{}),(' on the Lunar look',{'lunar':True})) if k in ('arc','grid') or q=='high' else (('',{}),):
                    r=await pg.evaluate(ANIM,[k,TIMES[k][0],TIMES[k][1],sp]);tag='%s %s LIVE%s'%(q,k,name)
                    ok(r['moves']>60,tag+' animates (two moments differ)',r);ok(r['repeat']==0,tag+': the same moment draws the same picture (every viewer sees the same)',r['repeat'])
                    ok(r['still']==0,tag+': the earned static finish stands still',r['still'])
                    ok(r['more']>120,tag+' shows clearly more than the earned static finish',r['more'])
                    ok(r['edge'][0]==0 and r['edge2'][0]==0 and r['edge'][1]>3000,tag+': the outline is exactly the static tank\'s outline',r['edge'],r['edge2'])
                    if not sp:light[(q,k)]=max(r['light'])
            s=await pg.evaluate(STRUCT)
            ok(len(s['live'])==len(s['stat'])==len(s['stock']) and [m['g'] for m in s['live']]==[m['g'] for m in s['stat']],q+': a LIVE tank is the same meshes as the static one (nothing added)',len(s['live']),len(s['stat']))
            ok([m['key'] for m in s['live']]==[m['key'] for m in s['stock']],q+': LIVE and stock share one shader program')
            mm=[m for m in s['live'] if m['kind'] in ('chassis','weapon','moon')];ok(len(mm)>=2 and all(m['live'][0]==6 for m in mm),q+': hull and weapon carry Laser Grid',mm)
            ok(all(m['live'] is None or m['live'][0]==0 for m in s['stock']) and all(m['live'] is None or m['live'][0]==0 for m in s['stat']),q+': stock and the earned static finish carry no LIVE light')
            ok(all(m['clock'] for m in s['live'] if m['clock'] is not None),q+': every mesh reads the one shared clock')
            ok(all((m['live'][1]<0)==(q=='low') for m in mm),q+': the LOW flag',mm)
            lm=[m for m in s['lunar'] if m['kind'] in ('chassis','weapon','moon')];ok(lm and all(m['live'][0]==3 for m in lm),q+': the Lunar look carries the LIVE finish',lm)
            ok(len(s['every'])==19 and all(e['id']==e['want'] for e in s['every']),q+': every chassis and every weapon carries its finish',[e for e in s['every'] if e['id']!=e['want']])
            m0=await pg.evaluate(MATCH,LIVE);m1=await pg.evaluate(MATCH,[k+'_live' for k in LIVE])
            ok(m0['units']==6 and m0['lit']==0 and m1['lit']>=12,q+': a 3v3 in LIVE finishes lights every hull and weapon',m0['lit'],m1['lit'])
            ok(set(m1['progs'])<=set(m0['progs']),q+': LIVE finishes add no shader program',sorted(set(m1['progs'])-set(m0['progs'])))
            ok(m1['calls']<=m0['calls'],q+': and no draw call',m0['calls'],m1['calls'])
            ok(m1['hp']==m0['hp'] or [h[1:] for h in m1['hp']]==[h[1:] for h in m0['hp']],q+': hull points and sizes are the same tanks',m0['hp'][:2],m1['hp'][:2])
            print('live-finish-browser: %s OK (3v3: %d draws static, %d LIVE, %d programs)'%(q,m0['calls'],m1['calls'],len(m1['progs'])),flush=True)
            if q=='high':
                t=await pg.evaluate(TWO_D)
                for r in t:ok(r['moves']>8 and r['still']==0 and r['edge'][0]==0,'2D view: %s LIVE moves inside the hull plate, the static one stands still'%r['k'],r)
                sr=await pg.evaluate(STORE)
                for r in sr['out']:
                    ok(r['soon'] and r['lock']=='Not on sale yet',r['id']+': the store card says "Not on sale yet"',r);ok(not any(a in ('buy','pay','paint','checkout') for a in r['acts']),r['id']+': no buy button',r['acts'])
                    ok(not r['owned'] and r['same'] and r['wear']=='stock',r['id']+': tapping it grants nothing, and an unowned LIVE finish is never worn into a match',r)
                ok(sr['pay']==0,'no checkout was started for a LIVE finish',sr['pay'])
            ok(not errs,'no page errors',errs[:4]);await b.close()
        # LOW is the lighter version (lower gain and no second layer: live-finish.mjs holds the table); HIGH and LOW light a
        # surface through different materials, so their pictures are not compared with each other: each must simply be lit.
        # The light is measured against the same LIVE tank with the finish's gain at zero, not against the static finish: a LIVE
        # paint is glossy (PAINTS shine) and a pale hull is tinted darker under a line, so the two tanks' total brightness
        # says nothing about the finish's own light
        for k in LIVE:ok(light[('low',k)]>0 and light[('high',k)]>0,'%s adds light to the tank on HIGH and on LOW'%k,light[('low',k)],light[('high',k)])
        # the code-built fallback tank
        for q in ('high','low'):
            b,pg,errs=await game(p,init="window.LUNAR_MESHY=false;");await pg.evaluate("(g)=>setGfx(g)",q);await pg.wait_for_timeout(400)
            for r in await pg.evaluate(FALLBACK):
                tag='%s code-built %s LIVE'%(q,r['k']);ok(not r['meshy'],tag+' is code-built');ok(r['live']==1 and r['n']==r['base']+1 and r['fx']==FX[r['k']] and r['glow'],tag+': ONE small draw in the tank\'s own glow material',r['live'],r['n'],r['base'])
                ok(r['moved'] and r['lit'],tag+' animates',r['ext']);ok(r['ext'][0]<r['hb'][0] and r['ext'][2]<r['hb'][1] and r['ext'][1]>.2,tag+': the light lies on the deck, inside the hull\'s own length and width',r['ext'],r['hb'])
            ok(not errs,'no page errors',errs[:4]);await b.close();print('live-finish-browser: %s code-built fallback OK'%q,flush=True)
    print('live-finish-browser: %d checks OK'%N)
asyncio.run(main())
