# Session 6B-V1 contact sheets: Hull Plating tiers and the LIVE finishes, side by side, on the game's own tank builder
# (render3d.js artTank), plus a chase-camera frame from a real match. Screenshots only; no assertions (the checks are
# dev/tests/plates-browser.py and dev/tests/live-finish-browser.py).
#   python3 dev/tests/plates-capture.py --out docs/session6bv1/r1 [--sizes 390x844,1920x1080] [--q high,low] [--sheets tiers,chassis,weapons,live,match]
import os, asyncio, sys, json, argparse
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from harness import open_game, start_dev
from playwright.async_api import async_playwright
ap=argparse.ArgumentParser();ap.add_argument('--out',default=os.environ.get('SHOTS','/tmp/lunar-shots')+'/plates');ap.add_argument('--sizes',default='390x844,1920x1080');ap.add_argument('--q',default='high,low')
ap.add_argument('--sheets',default='tiers,chassis,weapons,live,match');ap.add_argument('--cls',default='vanguard');ap.add_argument('--ct',type=int,default=1);ap.add_argument('--arch',default='pulse');ap.add_argument('--wt',type=int,default=1);ap.add_argument('--tag',default='');ap.add_argument('--nomeshy',action='store_true')   # the code-built fallback tank
A=ap.parse_args();os.makedirs(A.out,exist_ok=True)
CLS=['scout','vanguard','titan'];ARCH=['pulse','twin','siege']
# one sheet: cells = [{label, spec overrides, opt}] drawn in a grid on one canvas over the page
SHEET=r"""async([cells,cols,title,t])=>{
 const need=new Set();for(const c of cells){const s=c.spec;need.add(Meshy3D.itemId.chassis(s.cls,s.ct));need.add(Meshy3D.itemId.weapon(s.arch,s.wt));}
 if(Meshy3D.enabled){for(const id of need)Meshy3D.request(id,'light');for(let i=0;i<400;i++){if([...need].every(id=>{const e=Meshy3D.store.get(id+'|light');return e&&e.state!=='loading';}))break;await new Promise(r=>setTimeout(r,100));}}
 let host=document.getElementById('sheet');if(host)host.remove();host=document.createElement('div');host.id='sheet';
 host.style.cssText='position:fixed;inset:0;z-index:99999;background:#10151c;display:flex;flex-direction:column;font:600 12px system-ui,sans-serif;color:#cfe3f2';
 const W=innerWidth,H=innerHeight,head=title?22:0,rows=Math.ceil(cells.length/cols),cw=Math.floor(W/cols),ch=Math.floor((H-head)/rows);
 if(title){const h=document.createElement('div');h.textContent=title;h.style.cssText='height:22px;line-height:22px;padding:0 8px;background:#0b0f14;white-space:nowrap;overflow:hidden';host.appendChild(h);}
 const grid=document.createElement('div');grid.style.cssText='display:grid;grid-template-columns:repeat('+cols+','+cw+'px);grid-auto-rows:'+ch+'px';host.appendChild(grid);
 const d=Math.max(1,Math.min(3,devicePixelRatio||1));
 for(const c of cells){const cell=document.createElement('div');cell.style.cssText='position:relative;overflow:hidden;background:radial-gradient(90% 70% at 50% 62%,#2a3340,#141a22 70%)';
  const cv=document.createElement('canvas');cv.width=cw*d;cv.height=ch*d;cv.style.cssText='width:'+cw+'px;height:'+ch+'px;display:block';const x=cv.getContext('2d');x.setTransform(d,0,0,d,0,0);
  const sp=Object.assign({fits:undefined,cls:'vanguard',ct:1,arch:'pulse',wt:1,paint:'stock',lunar:false,team:TC[0],gems:'',boss:false,ghost:false,vl:0,vt:0,ap:null},c.spec);
  if(typeof LiveFinish!=='undefined')LiveFinish.hold(c.hold===undefined||c.hold===null?undefined:c.hold);
  try{artTank(x,cw,ch,sp,3,Object.assign({az:.95,el:.6,t:t},c.opt||{}));}catch(e){x.fillStyle='#f66';x.fillText(String(e&&e.message||e).slice(0,60),6,20);}
  cell.appendChild(cv);const lb=document.createElement('div');lb.textContent=c.label;lb.style.cssText='position:absolute;left:6px;top:4px;text-shadow:0 1px 2px #000';cell.appendChild(lb);grid.appendChild(cell);}
 if(typeof LiveFinish!=='undefined')LiveFinish.hold();document.body.appendChild(host);return {q:R3.q,meshy:Meshy3D.enabled&&[...need].map(id=>(Meshy3D.store.get(id+'|light')||{}).state)};}"""
TIER=['','Ferrite','Ilmenite','Armalcolite','Tranquillityite','Selenite','Moonheart']
LIVE=['scorch','maglev','arc','vent','devil','grid']
def base():return dict(cls=A.cls,ct=A.ct,arch=A.arch,wt=A.wt)
def sheets(w):
    wide=w>=900;S={}
    S['tiers']=([dict(label='no plates',spec=base())]+[dict(label='%d %s set'%(t,TIER[t]),spec=dict(base(),ap=[t]*4)) for t in range(1,7)]+[dict(label='mixed 6/4/2/1',spec=dict(base(),ap=[6,4,2,1]))],4 if wide else 2,'Hull Plating tiers (%s %d + %s %d)'%(A.cls,A.ct,A.arch,A.wt))
    S['tiers-rear']=([dict(label='%d %s'%(t,TIER[t]),spec=dict(base(),ap=[t]*4),opt=dict(az=-2.2,el=.75)) for t in range(1,7)],3 if wide else 2,'Hull Plating tiers, chase side (rear three-quarter)')
    S['close']=([dict(label='%d %s set'%(t,TIER[t]),spec=dict(base(),ap=[t]*4),opt=dict(z=.52,az=.75,el=.62)) for t in range(1,7)],3 if wide else 2,'Hull Plating, close (the garage distance)')
    S['close-rear']=([dict(label='%d %s set'%(t,TIER[t]),spec=dict(base(),ap=[t]*4),opt=dict(z=.56,az=-2.3,el=.8)) for t in range(1,7)],3 if wide else 2,'Hull Plating, close, from behind and above (the chase side)')
    S['chassis']=([dict(label='%s %d'%(c,t),spec=dict(cls=c,ct=t,arch='pulse',wt=t,ap=[6,5,4,6])) for c in CLS for t in range(3)],3,'Plates on every chassis (front Moonheart, left Selenite, right Tranquillityite, turret Moonheart)')
    S['chassis-side']=([dict(label='%s %d'%(c,t),spec=dict(cls=c,ct=t,arch='pulse',wt=t,ap=[3,3,3,3]),opt=dict(az=2.0,el=.35)) for c in CLS for t in range(3)],3,'Armalcolite set, side view, every chassis')
    S['weapons']=([dict(label='%s %d'%(a,t),spec=dict(cls='vanguard',ct=1,arch=a,wt=t,ap=[0,0,0,6]),opt=dict(az=.42,el=.42,z=.62)) for a in ARCH for t in range(3)]+[dict(label='moonbeam',spec=dict(cls='vanguard',ct=2,arch='moon',wt=2,ap=[0,0,0,6]),opt=dict(az=.42,el=.42,z=.62)),dict(label='lunar look + Moonheart',spec=dict(base(),lunar=True,ap=[6]*4)),dict(label='lunar look + Selenite',spec=dict(base(),lunar=True,ap=[5]*4))],4 if wide else 3,'TURRET cheeks on every weapon (Moonheart) + the Lunar look')
    S['live']=([dict(label=k+' (earned, static)',spec=dict(base(),paint=k)) for k in LIVE]+[dict(label=k+' LIVE',spec=dict(base(),paint=k+'_live')) for k in LIVE],6 if wide else 3,'Hazard finishes: earned (top) and LIVE (bottom)')
    S['liveclose']=([dict(label=k+' LIVE',spec=dict(base(),paint=k+'_live'),hold=h,opt=dict(z=.6,az=.8,el=.7)) for k,h in (('scorch',1.0),('maglev',1.09),('arc',1.0),('vent',1.9),('devil',1.8),('grid',.6))],3 if wide else 2,'LIVE finishes, close (the garage distance)')
    S['liverear']=([dict(label=k+' LIVE',spec=dict(base(),paint=k+'_live'),hold=h,opt=dict(z=.6,az=-2.3,el=.8)) for k,h in (('scorch',1.5),('maglev',.77),('arc',1.125),('vent',2.8),('devil',2.6),('grid',1.0))],3 if wide else 2,'LIVE finishes, close, from behind and above (the chase side)')
    S['frames']=([dict(label='%s LIVE  t=%.2fs'%(k,t0+i*dt),spec=dict(base(),paint=k+'_live'),hold=t0+i*dt,opt=dict(z=.8,az=.8,el=.7)) for k,t0,dt in (('scorch',1.0,.5),('maglev',.45,.32),('arc',1.0,.125),('vent',1.0,.9),('devil',1.0,.8),('grid',.2,.4)) for i in range(4)],4,'LIVE finishes over time (four moments each)')
    return S
MATCH=r"""async([paints,ap,steps])=>{closeAll();save.welcomed=true;save.mp=5;save.gtype='arena';save.mode='3v3';save.map='classic';store();prepareMatch();startMatch();document.body.classList.add('battle');fit();
 units.forEach((u,i)=>{if(ap)u.ap=ap.slice();if(paints)u.paint=paints[i%paints.length];});
 if(me&&!me.brain){me.brain={mode:'press',t:2,spot:null,out:false,w:0,side:1,age:0,hideCd:0};me.strafe=1;me.strafeT=1.5;}
 for(let i=0;i<steps;i++){if(me.hp>0)botAI(1/30,me);update(1/30);fxTick(1/30);}
 for(let i=0;i<30;i++){if(me.hp>0)botAI(1/30,me);update(1/30);fxTick(1/30);drawBattle();await new Promise(r=>setTimeout(r,60));}
 return {calls:R3.calls,progs:RR.info.programs.length,q:R3.q,units:units.length};}"""
async def main():
    start_dev();log={}
    async with async_playwright() as p:
        for size in A.sizes.split(','):
            w,h=map(int,size.split('x'));touch=w<900
            b,pg,errs=await open_game(p,w,h,scale=2 if touch else 1,init="window.LUNAR_NO_AUTOGFX=1;"+("window.LUNAR_MESHY=false;" if A.nomeshy else ""))
            await pg.add_style_tag(content='#toast{display:none!important}')
            await pg.wait_for_function("()=>typeof R3!=='undefined'&&(R3.ready||R3.failed)",timeout=30000)
            await pg.evaluate("()=>{save.welcomed=true;save.mp=5;store();closeAll();}")
            for q in A.q.split(','):
                await pg.evaluate("(g)=>setGfx(g)",q);await pg.wait_for_timeout(600)
                S=sheets(w)
                for name in A.sheets.split(','):
                    tag='%s-%s-%s%s'%(name,size,q,A.tag)
                    if name=='match':
                        for label,paints,apv,steps in (('moonheart-live',[k+'_live' for k in LIVE],[6,6,6,6],70),('moonheart-live-open',[k+'_live' for k in LIVE],[6,6,6,6],6)):   # mid-fight, and the opening seconds (the tanks apart, the pilot's own in the clear)
                            r=await pg.evaluate(MATCH,[paints,apv,steps]);await pg.wait_for_timeout(300);await pg.screenshot(path=os.path.join(A.out,'match-%s-%s-%s%s.png'%(label,size,q,A.tag)));log[tag]=r;print(tag,json.dumps(r),flush=True)
                            await pg.evaluate("()=>{state='menu';document.body.classList.remove('battle');exitBattle();}")
                        continue
                    for nm in [k for k in S if k==name or k.startswith(name+'-')]:
                        cells,cols,title=S[nm];r=await pg.evaluate(SHEET,[cells,cols,title+' · '+q.upper()+' · '+size,1.3]);await pg.wait_for_timeout(250)
                        await pg.screenshot(path=os.path.join(A.out,'%s-%s-%s%s.png'%(nm,size,q,A.tag)));await pg.evaluate("()=>document.getElementById('sheet')?.remove()");print(nm,size,q,json.dumps(r),flush=True)
            print(size,'errors',errs[:6]);await b.close()
asyncio.run(main())
