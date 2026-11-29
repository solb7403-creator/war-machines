"""Session 5E-2d2 (owner, Nov 14 + Nov 21): the Parasite dropships in the town's Defense Drill, in the real game.
Shipped client (index.html), the real Worker on the fixture server, a fully built CC10 town, HIGH and LOW:
 1. a drill is planned into ships (one per lane in use and wave, waves two and later); the stage draws them with the style's
    own materials (no new shader program)
 2. the sequence, frozen at chosen moments of the 24 s wave (X.drillRate = 0, the replay clock set forward): the approach,
    the flare, the touchdown, landed with the ramp down, the wave's units coming down it one after another (more raiders
    drawn than the simulation has alive), the wave's moment (every unit on its recorded spot: only the simulation's own
    units are drawn), the lift-away. The moments follow ConquestDropship.TL (5E-2d2 critic round 2 made the unload long:
    the hauler is down 6.8 s before the moment, the shuttle hovers 5.6 s before; the test's sample times moved with it)
 2b. the drill camera's assist (critic round 2): from the drill's own camera, untouched for 3 s, the camera eases toward the
    first hauler's lane and in (by a third, on to 66 m when that is still farther: critic round 3, it was 95 m; never closer
    than 30% of the pilot's own distance) for the unload; a key or a press ends it at once and leaves the camera exactly
    where the pilot sees it; never within 3 s of an input, never with reduced motion
    (review 1: the assist is for the drill's first landing; in a small town whose first wave flies shuttles only it goes
    to the first shuttle's drop: asserted in the shuttle part, picture shuttle-assist-on)
 3. the whole raid view stays inside its budget with every ship of a wave on screen: 16 programs and 150 draw calls
 4. a ship shot down (X.dropshipHit: nothing shoots one in the drill today): the hit flash, the fall, the wreck; its units
    are never shown riding it, and the simulation's result is untouched
Captures (docs/conquest/session5e2d2/dropships/): each moment at the chosen sizes.
usage: python3 dev/tests/conquest-dropship-browser.py [--sizes 390x844,1366x768] [--quality high,low] [--out DIR] [--sharp]
[--clean] [--upto hauler|shot|all]
Software GL here: looks and counts only, never a phone frame rate."""
import argparse,asyncio,json,pathlib,shutil
from urllib.parse import urlparse
from playwright.async_api import async_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2]
# what the stage shows right now, and a camera on a ship
STATE='''()=>{const X=ConquestPlotView.state,D=X.drill,R=X.R,S=R&&R.ships&&R.ships.stage;if(!D||!S)return null;const n={};for(const [k,im] of Object.entries(S.meshes))n[k]=im.visible?im.count:0;
 const alive={r:0,s:0,d:0,w:0,b:0};for(const q of D.now||[])alive[q[1]]++;const drawn={};for(const [k,im] of Object.entries(R.foes))drawn[k]=im.visible?im.count:0;
 return {t:D.t,ships:D.ships?D.ships.ships.map(s=>({key:s.key,kind:s.kind,at:s.at,lane:s.lane,units:s.units.length,pad:s.flight.pad,hit:s.flight.hitAt,imp:s.flight.impactAt})):[],now:(D.shipNow||[]).map(i=>({key:i.key,scr:(()=>{const v=new R.T.Vector3(i.pose.x,i.pose.y,i.pose.z).project(R.cam);return [+(v.x*.5+.5).toFixed(3),+(.5-v.y*.5).toFixed(3)];})(),x:i.pose.x,z:i.pose.z,phase:i.pose.phase,ramp:i.pose.ramp,bay:i.pose.bay,y:i.pose.y,wreck:i.pose.wreck,flash:i.pose.flash,pod:!!i.pose.pod})),n,alive,drawn,info:X.info,quads:R.dfx?R.dfx.stats().quads:0,riders:(D.riders||[]).length,mats:Object.values(S.meshes).every(m=>m.material===R.S.MAT.par||m.material===R.S.MAT.parHit)};}'''
SHARP='''for(const C of [self.WebGLRenderingContext,self.WebGL2RenderingContext]){if(!C)continue;const g=C.prototype.getParameter;C.prototype.getParameter=function(p){const v=g.call(this,p);return typeof v==='string'&&/swiftshader|llvmpipe|softpipe|software/i.test(v)?'Capture GPU':v;};}'''   # --sharp: the game holds a CPU rasterizer at .75x of the screen (js/graphics.js); a capture for LOOKS is drawn at the resolution a real device gets (HIGH on a phone: the device's own ratio, here the context's; LOW: 1x), by not telling the game the renderer is SwiftShader. Never used by a test that measures a budget.
async def main(a):
 out=pathlib.Path(a.out);out.mkdir(parents=True,exist_ok=True)
 server=await asyncio.create_subprocess_exec('node','dev/tests/conquest-server.mjs',cwd=ROOT,stdout=asyncio.subprocess.PIPE)
 ready=json.loads(await server.stdout.readline());base='http://127.0.0.1:'+str(ready['port']);results={}
 try:
  async with async_playwright() as pw:
   browser=await pw.chromium.launch(executable_path=shutil.which('chromium') or '/opt/pw-browsers/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
   for q in a.quality.split(','):
    for size in a.sizes.split(','):
     w,h=[int(v) for v in size.split('x')];touch=w<700
     ctx=await browser.new_context(viewport={'width':w,'height':h},device_scale_factor=a.dpr if touch else 1,has_touch=touch,is_mobile=touch,reduced_motion='reduce');page=await ctx.new_page()
     errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
     await page.add_init_script(SHARP) if a.sharp else None;await page.add_init_script('''window.LUNAR_NO_CS=1;window.LUNAR_NO_PVP=1;window.LUNAR_NO_AUTOGFX=1;window.LUNAR_STYLE_QUALITY='''+json.dumps(q)+''';window.Telegram={WebApp:{initData:'''+json.dumps(ready['initData'])+''',initDataUnsafe:{user:{id:8301,first_name:'BrowserPilot'}},isVersionAtLeast:()=>false,ready(){},expand(){},onEvent(){},offEvent(){},BackButton:{show(){},hide(){},onClick(){}},HapticFeedback:{impactOccurred(){},notificationOccurred(){}}}};''')
     async def route(r):
      u=urlparse(r.request.url);f=ROOT/u.path.lstrip('/')
      if u.path.startswith('/api/conquest/') or u.path in ('/api/sync','/api/act'):
       body=json.loads(r.request.post_data or '{}')
       for attempt in range(2):
        try:resp=await page.request.post(base+u.path,data=body);return await r.fulfill(status=resp.status,body=await resp.body(),content_type='application/json',headers={'Access-Control-Allow-Origin':'*'})
        except Exception:
         if attempt:return await r.fulfill(status=503,body='{}',content_type='application/json',headers={'Access-Control-Allow-Origin':'*'})
         await asyncio.sleep(0.2)
      if u.path.startswith('/api/'):return await r.fulfill(body='{}',content_type='application/json',headers={'Access-Control-Allow-Origin':'*'})
      if u.netloc=='lunar.test' and f.is_file():return await r.fulfill(path=str(f))
      if u.netloc=='telegram.org':return await r.fulfill(body='',content_type='application/javascript')
      await r.abort()
     await page.route('**/*',route)
     async def enter(fixture):
      await page.request.post(base+'/fixture',data=fixture)
      await page.goto('https://lunar.test/index.html');await page.wait_for_function('typeof Conquest!=="undefined"')
      await page.request.post(base+'/fixture',data=fixture)
      await page.evaluate('closeAll();save.welcomed=true;uiDirty();');await page.locator('[data-act="conquest"]').click();await page.get_by_role('button',name='ENTER CONQUEST',exact=True).click()
      if await page.locator('.cq-transmission').count():await page.locator('.cq-story-start').click()
      await page.wait_for_function('Conquest.view?.authority?.connected&&Conquest.view.pending===0',timeout=180000)
      await page.locator('#cq-base-access').click();await page.wait_for_selector('.cq-plot-tabs');await page.wait_for_timeout(2500)
      if a.clean:await page.add_style_tag(content='.cq-sheet,.cq-plot-sheet,.cq-plot-panel{opacity:0!important;pointer-events:none!important}')
     await enter({'position':[1080,1160],'plotFull':'crater','baseFunds':True})
     tag=f'{size}-{q}';res={}
     async def drill(hit=None):
      await page.evaluate('h=>{const X=ConquestPlotView.state;X.dropshipHit=h;X.drillRate=1.6;X.drillFocus=false;}',hit)   # the pictures are framed by this tool: the drill camera's assist is checked on its own below
      await page.locator('.cq-plot-tabs button',has_text='DEFEND').click();go=page.locator('button',has_text='START DEFENSE DRILL')
      if a.clean:await go.evaluate('b=>b.click()')   # --clean hides the sheet the button sits in (pictures without the interface): a real press cannot reach it
      else:await go.click()
      await page.wait_for_function('ConquestPlotView.state?.drill&&ConquestPlotView.state.drill.ships!==undefined',timeout=120000)
      await page.evaluate('ConquestPlotView.state.drillRate=0');return await page.evaluate(STATE)
     async def at(t,ship,name,dist=None,shot=True,turn=.5):
      # the replay clock forward to t (never back), the camera on the ship, a few frames, then the picture and the counts
      await page.evaluate('([t,pad,dist])=>{const X=ConquestPlotView.state;X.drill.t=Math.max(X.drill.t,t);if(pad){X.cam.x=pad.x*.82;X.cam.z=pad.z*.82;X.cam.yaw=Math.atan2(pad.x,pad.z)+.5;}if(dist)X.cam.dist=dist;X.cam.tilt=.5;}',[t,ship and ship['pad'],dist])
      await page.evaluate('()=>new Promise(r=>{let n=0;const f=()=>{++n<6?requestAnimationFrame(f):r();};requestAnimationFrame(f);})');await page.wait_for_timeout(a.settle)
      s=await page.evaluate(STATE)
      # the camera follows the ship itself (its approach and its wreck are far from its pad)
      me=next((i for i in s['now'] if ship and i['key']==ship['key']),None)
      if me and shot:
       await page.evaluate('([x,z,turn])=>{const X=ConquestPlotView.state;X.cam.yaw=Math.atan2(x,z)+turn;if(turn>2){X.cam.tilt=.62;const l=Math.hypot(x,z),bx=x-x/l*5,bz=z-z/l*5,up=(X.drill.ships.drawn||X.drill.ships.ground)(bx,bz)/Math.tan(.62);X.cam.x=bx-Math.sin(X.cam.yaw)*up;X.cam.z=bz-Math.cos(X.cam.yaw)*up;}else{X.cam.x=x*.9;X.cam.z=z*.9;}}',[me['x'],me['z'],turn])   # a front shot looks at the ship's bow (5 m toward the town from its middle), raised by the ground's height there, as drawn (critic round 3: the ships stand on the drawn ground; the build camera looks at the y = 0 plane)
       await page.evaluate('()=>new Promise(r=>{let n=0;const f=()=>{++n<4?requestAnimationFrame(f):r();};requestAnimationFrame(f);})');await page.wait_for_timeout(a.settle)
      if shot:await page.screenshot(path=str(out/f'{name}-{tag}.png'),timeout=180000)
      return s
     s0=await drill();assert s0 and s0['ships'],'the drill was planned into ships: '+json.dumps(s0)
     ships=s0['ships'];w2=[s for s in ships if s['at']==24];assert w2,'wave two (24 s) has ships: '+json.dumps(ships)
     haul=next((s for s in w2 if s['kind']=='hauler'),None);assert haul,'a hauler lands in wave two'
     assert s0['mats'],'the ships are drawn with the style\'s own solid material'
     seq={}
     FRONT=3.75   # the unload is seen from the town's side, three quarters on the bow: the ramp faces the camera
     for name,t in [('approach',24-10.2),('flare',24-8.3),('touchdown',24-6.5),('landed',24-5.1),('unload-1',24-3.6),('unload-2',24-2.2)]:
      seq[name]=await at(t,haul,'hauler-'+name,dist=95 if touch else 80,turn=FRONT if name.startswith(('landed','unload')) else .5)
     # ---- the drill camera's assist (critic round 2), in the middle of the unload. The same frozen replay; the drill's own camera (startReplay's) ----
     CAM='''()=>{const X=ConquestPlotView.state,c=X.R.cam,D=X.drill;return {x:c.position.x,y:c.position.y,z:c.position.z,d:c.position.distanceTo(X.camLook),look:[X.camLook.x,X.camLook.z],off:!!D.focusOff,on:!!(D.focus&&D.focus.on),focus:D.focus&&{x:D.focus.x,z:D.focus.z,key:D.focus.key},cam:{...X.cam}};}'''
     FR='()=>new Promise(r=>{let n=0;const f=()=>{++n<5?requestAnimationFrame(f):r();};requestAnimationFrame(f);})'
     async def assist(t,idle=True,motion='no-preference',dist=None):
      await page.emulate_media(reduced_motion=motion)
      await page.evaluate('([t,idle,dist])=>{const X=ConquestPlotView.state,D=X.drill,p=Conquest.view.authority.state.plot;D.t=Math.max(D.t,t);delete D.focus;D.focusOff=false;X.drillFocus=true;X.camAt=idle?0:performance.now();X.cam.x=0;X.cam.z=8;X.cam.yaw=0;X.cam.tilt=.78;X.cam.dist=dist||Math.min(320,140+ConquestPlot.townH(p.cc)*3);}',[t,idle,dist])
      await page.evaluate(FR);await page.wait_for_timeout(a.settle);return await page.evaluate(CAM)
     await page.evaluate('()=>{ConquestPlotView.state.drillFocus=false;const X=ConquestPlotView.state,p=Conquest.view.authority.state.plot;X.cam.x=0;X.cam.z=8;X.cam.yaw=0;X.cam.tilt=.78;X.cam.dist=Math.min(320,140+ConquestPlot.townH(p.cc)*3);}');await page.evaluate(FR);await page.wait_for_timeout(a.settle)
     c0=await page.evaluate(CAM);await page.screenshot(path=str(out/f'assist-off-{tag}.png'),timeout=180000)
     c1=await assist(24-2.2);await page.screenshot(path=str(out/f'assist-on-{tag}.png'),timeout=180000)
     assert c1['on'] and not c1['off'] and c1['focus'],'the assist runs for the first hauler\'s unload: '+json.dumps(c1)
     d0=((c0['look'][0]-c1['focus']['x'])**2+(c0['look'][1]-c1['focus']['z'])**2)**.5;d1=((c1['look'][0]-c1['focus']['x'])**2+(c1['look'][1]-c1['focus']['z'])**2)**.5
     # critic round 3 (the lead's decision 7): the rule's own distance. In to 66 m (it was 95 m), never closer than 30% of the
     # pilot's own distance: from this town's drill camera (c0) that is max(66, 30%); from a camera 180 m out it is 66 m.
     # (The old line asked for MORE than 30% of the height; at 95 m that was never near. The floor itself is "never closer
     # than 30%", so a camera standing exactly on it is inside the rule: the comparison allows the floor, to a millimetre.)
     want=max(66,c0['d']*.3);assert abs(c1['d']-want)<.5 and c1['d']<=95*.81,f'the assist comes in to 66 m, or to 30% of the pilot\'s distance where that is farther ({c0["d"]:.1f} m -> {c1["d"]:.1f} m, expected {want:.1f})'
     assert d1<d0*.25 and c1['y']<c0['y']*.67 and c1['y']>=c0['y']*.3-1e-3,f'the camera eased to the hauler\'s lane ({d0:.1f} m -> {d1:.1f} m from it) and in by a third or more, never past 30% (height {c0["y"]:.1f} -> {c1["y"]:.1f})'
     assert c1['cam']['x']==0 and c1['cam']['z']==8,'the assist never writes the pilot\'s camera: '+json.dumps(c1['cam'])
     await page.keyboard.press('Shift');await page.evaluate(FR);c2=await page.evaluate(CAM)
     assert c2['off'] and max(abs(c2[k]-c1[k]) for k in 'xyz')<.05,'a key ends the assist at once and nothing jumps: '+json.dumps([c1,c2])
     c3=await assist(24-2.2);vp=page.viewport_size;await page.mouse.move(vp['width']*.5,vp['height']*.3);await page.mouse.down();await page.evaluate(FR);c4=await page.evaluate(CAM);await page.mouse.up()
     assert c3['on'] and c4['off'] and max(abs(c4[k]-c3[k]) for k in 'xyz')<.05,'a press ends the assist at once and nothing jumps: '+json.dumps([c3,c4])
     c7=await assist(24-2.2,dist=180);assert c7['on'] and abs(c7['d']-66)<.5,f'from 180 m out the assist stands 66 m from the unload ({c7["d"]:.1f} m)'
     c5=await assist(24-2.2,idle=False);assert c5['off'] and not c5['on'] and max(abs(c5[k]-c0[k]) for k in 'xyz')<.05,'no assist within 3 s of an input: '+json.dumps(c5)
     c6=await assist(24-2.2,motion='reduce');assert c6['off'] and not c6['on'],'no assist with reduced motion: '+json.dumps(c6)
     await page.evaluate('()=>{ConquestPlotView.state.drillFocus=false;}');res['assist']={'default':c0,'on':c1,'lane':d0,'after':d1,'from180':c7['d']}
     for name,t in [('unload',24-.9),('moment',24.05),('after',24+.6),('lift',24+5.0)]:
      seq[name]=await at(t,haul,'hauler-'+name,dist=95 if touch else 80,turn=.5 if name=='lift' else FRONT)
     ph=lambda s:{i['key']:i for i in s['now']}
     assert ph(seq['approach'])[haul['key']]['phase']=='approach' and ph(seq['flare'])[haul['key']]['phase']=='flare',seq['approach']['now']
     L=ph(seq['landed'])[haul['key']];assert L['phase'] in ('landed','unload') and L['ramp']>.3,L
     U=ph(seq['unload'])[haul['key']];assert U['ramp']>.99,'the ramp is down for the unload: '+json.dumps(U)
     assert ph(seq['touchdown'])[haul['key']]['phase']=='landed' and seq['flare']['quads']>20 and seq['touchdown']['quads']>20,'the plumes and the dust of the flare and the touchdown are drawn: '+json.dumps([seq['flare']['quads'],seq['touchdown']['quads']])
     assert 0<seq['unload-1']['riders']<=seq['unload-2']['riders']<=seq['unload']['riders'],'the wave comes off as a stream: '+json.dumps([seq[k]['riders'] for k in ('unload-1','unload-2','unload')])
     extra=sum(seq['unload']['drawn'].values())-sum(seq['unload']['alive'].values());assert extra>=haul['units'],f'the wave is shown riding its ships before its moment ({extra} riders drawn, {haul["units"]} in this hauler)'
     assert sum(seq['moment']['drawn'].values())==sum(seq['moment']['alive'].values()),'at the wave\'s moment only the simulation\'s own units are drawn: '+json.dumps([seq['moment']['drawn'],seq['moment']['alive']])
     assert ph(seq['lift'])[haul['key']]['phase']=='leave',seq['lift']['now']
     worst=max(seq.values(),key=lambda s:s['info']['calls']);res['budget']={'calls':worst['info']['calls'],'programs':worst['info']['programs'],'ships':worst['n']}
     assert worst['info']['programs']<=16 and worst['info']['calls']<=150,'the raid view budget with the ships on screen (16 programs, 150 draw calls): '+json.dumps(worst['info'])
     res['sequence']={k:{'t':v['t'],'ship':ph(v).get(haul['key']),'n':v['n'],'info':v['info'],'quads':v['quads'],'riders':v['riders']} for k,v in seq.items()}
     if a.upto=='hauler':results[tag]=res;print('partial',tag,json.dumps(res['budget']),flush=True);await ctx.close();continue
     # ---- a ship shot down: finish this replay, then a second drill with the hauler of wave two hit in its approach ----
     await page.evaluate('()=>{const X=ConquestPlotView.state;X.drillRate=400;}');await page.wait_for_function('ConquestPlotView.state?.drillResult',timeout=180000)
     r1=await page.evaluate('(()=>{const r=ConquestPlotView.state.drillResult;let h=0;for(const c of JSON.stringify([r.frames,r.events]))h=(Math.imul(h,31)+c.charCodeAt(0))|0;return JSON.stringify([r.outcome,r.time,r.frames.length,h]);})()')
     # the same recording again (the crews' reset time keeps a second drill away): ConquestPlotView.playResult, the 7T replay entry
     await page.evaluate('h=>{const X=ConquestPlotView.state,r=X.drillResult;X.dropshipHit=h;X.drillRate=1.6;ConquestPlotView.playResult(r,r.log);}',{haul['key']:24-11.5})   # in its approach, about 20 m up (the flare starts 9 s before the moment now)
     await page.wait_for_function('ConquestPlotView.state?.drill&&ConquestPlotView.state.drill.ships!==undefined',timeout=120000);await page.evaluate('ConquestPlotView.state.drillRate=0');s1=await page.evaluate(STATE)
     hk=next(s for s in s1['ships'] if s['key']==haul['key']);assert hk['hit'] is not None,'the plan marks the ship shot down'
     down={}
     for name,t in [('hit',hk['hit']+.06),('falling',hk['hit']+.9),('impact',hk['imp']+.35),('burning',hk['imp']+2.2),('wreck',24-1.0)]:down[name]=await at(t,hk,'shotdown-'+name,dist=110 if touch else 90)
     Fl=ph(down['falling'])[hk['key']];assert Fl['phase']=='falling' and Fl['pod'] and down['falling']['n']['fallH']>=1 and down['falling']['n']['podH']>=1,'it falls in its own paint (the burning hull, not the flashing one) and loses a pod: '+json.dumps([Fl,down['falling']['n']])
     assert down['hit']['n']['fallH']>=1 and down['hit']['quads']>20 and down['impact']['quads']>40,'the hull keeps its paint at the hit (a few plates flash); the burst, the impact and the fire are drawn: '+json.dumps([down['hit']['n'],down['hit']['quads'],down['impact']['quads']])
     H=ph(down['hit'])[hk['key']];assert H['flash']==1 and down['hit']['n']['hitH']>=1,'the hit flash: '+json.dumps([H,down['hit']['n']])
     Wk=ph(down['wreck'])[hk['key']];assert Wk['wreck']==1 and down['wreck']['n']['wreckH']>=1,'the wreck lies where it fell: '+json.dumps([Wk,down['wreck']['n']])
     others=sum(s['units'] for s in s1['ships'] if s['at']==24 and s['key']!=hk['key']);riders=sum(down['wreck']['drawn'].values())-sum(down['wreck']['alive'].values())
     assert riders<=others,f'a shot-down ship never shows its units ({riders} riders drawn, {others} in the other ships of the wave)'
     await page.evaluate('()=>{const X=ConquestPlotView.state;X.drillRate=400;}');await page.wait_for_function('ConquestPlotView.state?.drillResult',timeout=180000)
     r2=await page.evaluate('(()=>{const r=ConquestPlotView.state.drillResult;let h=0;for(const c of JSON.stringify([r.frames,r.events]))h=(Math.imul(h,31)+c.charCodeAt(0))|0;return JSON.stringify([r.outcome,r.time,r.frames.length,h]);})()')
     assert r1==r2,'the simulation\'s result is the same with a ship shot down (the drill does not remove its wave today): '+r1+' / '+r2
     res['shotDown']={k:ph(v).get(hk['key']) for k,v in down.items()}
     # ---- the assist, live (critic round 2): the same recording played at the drill's own speed, nothing touched: the camera
     # goes to the first hauler by itself and comes back after the wave's moment ----
     await page.emulate_media(reduced_motion='no-preference')
     await page.evaluate('()=>{const X=ConquestPlotView.state,r=X.drillResult;X.dropshipHit=null;X.drillFocus=true;X.drillRate=1.6;ConquestPlotView.playResult(r,r.log);}')
     await page.wait_for_function('ConquestPlotView.state?.drill&&ConquestPlotView.state.drill.ships!==undefined',timeout=120000);await page.evaluate(FR);l0=await page.evaluate(CAM)
     await page.wait_for_function('ConquestPlotView.state.drill&&ConquestPlotView.state.drill.t>=24-3.2',timeout=240000);await page.evaluate('ConquestPlotView.state.drillRate=0');await page.evaluate(FR);l1=await page.evaluate(CAM);await page.screenshot(path=str(out/f'assist-live-{tag}.png'),timeout=180000)
     assert l1['on'] and not l1['off'] and l1['y']<l0['y']*.67 and ((l1['look'][0]-l1['focus']['x'])**2+(l1['look'][1]-l1['focus']['z'])**2)**.5<1,'played live and untouched, the camera goes to the first hauler\'s unload by itself: '+json.dumps([l0,l1])
     await page.evaluate('ConquestPlotView.state.drillRate=1.6');await page.wait_for_function('ConquestPlotView.state.drill&&ConquestPlotView.state.drill.t>=24+.5+2.4+.3',timeout=240000);await page.evaluate('ConquestPlotView.state.drillRate=0');await page.evaluate(FR);l2=await page.evaluate(CAM)
     assert not l2['off'] and max(abs(l2[k]-l0[k]) for k in 'xyz')<.05,'and eases back to where the pilot had it: '+json.dumps([l0,l2])
     res['assistLive']={'before':l0,'at':l1,'after':l2};await page.emulate_media(reduced_motion='reduce')
     await page.evaluate('()=>{const X=ConquestPlotView.state;X.drillFocus=false;X.drillRate=400;}');await page.wait_for_function('ConquestPlotView.state?.drillResult',timeout=180000)
     if a.upto=='shot':results[tag]=res;print('partial',tag,json.dumps(res['budget']),flush=True);await ctx.close();continue
     # ---- the light shuttle (owner, Nov 21: "a light scavenger shuttle for small waves (raiders, swarm) that drops the swarm from a
     # hover"): a small town. At Command Center 1-3 a lane of wave two is raiders and swarm only, so a shuttle always flies; from
     # CC 4 every lane carries a sentinel or drones and gets a hauler (60 seeds each, measured Nov 25) ----
     await enter({'position':[1080,1160],'plotPlain':{'site':'crater','cc':2},'baseFunds':True})
     s2=await drill();assert s2 and s2['ships'],'the small town\'s drill was planned into ships: '+json.dumps(s2)
     shut=next((s for s in s2['ships'] if s['kind']=='shuttle' and s['at']==24),None);assert shut,'a shuttle flies in wave two of a CC 2 town: '+json.dumps(s2['ships'])
     sh={}
     for name,t in [('approach',24-9.5),('flare',24-6.4),('hover',24-5.4),('bay',24-4.5),('drop-1',24-3.2),('drop-2',24-1.8),('drop',24-.55),('moment',24.05),('after',24+.6),('lift',24+3.2)]:
      sh[name]=await at(t,shut,'shuttle-'+name,dist=70 if touch else 60)
      if name=='drop-1':   # review 1: the assist also runs in a drill whose first landing is a shuttle (a new pilot's first drills have no hauler)
       first=min(s['at'] for s in s2['ships']);assert first==24 and not any(s['kind']=='hauler' and s['at']==first for s in s2['ships']),'the small town\'s first landing is shuttles only: '+json.dumps(s2['ships'])
       a0=await assist(24-2.2);await page.screenshot(path=str(out/f'shuttle-assist-on-{tag}.png'),timeout=180000)
       keys=[s['key'] for s in s2['ships'] if s['kind']=='shuttle' and s['at']==first];want=max(66,a0['cam']['dist']*.3)
       assert a0['on'] and not a0['off'] and a0['focus'] and a0['focus']['key'] in keys and abs(a0['d']-want)<.5 and ((a0['look'][0]-a0['focus']['x'])**2+(a0['look'][1]-a0['focus']['z'])**2)**.5<1,'with no hauler in the first wave the assist goes to the first shuttle\'s drop: '+json.dumps(a0)
       a1=await assist(24-2.2,motion='reduce');assert a1['off'] and not a1['on'],'no assist with reduced motion (shuttle): '+json.dumps(a1)
       await page.evaluate('()=>{ConquestPlotView.state.drillFocus=false;}');res['shuttleAssist']={'d':a0['d'],'focus':a0['focus']}
     P2=lambda n:ph(sh[n])[shut['key']]
     assert P2('approach')['phase']=='approach' and P2('flare')['phase']=='flare',[P2('approach'),P2('flare')]
     gy=P2('moment')['y'];assert P2('hover')['phase']=='hover' and P2('hover')['ramp']==0 and P2('hover')['bay']<.05,'the shuttle hovers with its bay shut: '+json.dumps(P2('hover'))
     assert P2('bay')['bay']>.99 and P2('bay')['phase']=='hover','the bay is open before the drop: '+json.dumps(P2('bay'))
     assert P2('drop')['phase']=='unload' and P2('drop')['bay']>.99,'the drop: '+json.dumps(P2('drop'))
     hov=await page.evaluate('k=>{const X=ConquestPlotView.state,s=X.drill.ships.ships.find(s=>s.key===k),p=s.flight.pose(s.at-3);return p.y-X.drill.ships.ground(p.x,p.z);}',shut['key']);assert hov>=6,f'the shuttle hovers 6 m or more above the ground ({hov:.2f} m)'
     assert 0<sh['drop-1']['riders']<=sh['drop-2']['riders']<=sh['drop']['riders'] and sh['bay']['quads']>10,'the units drop one after another under the bay\'s light: '+json.dumps([sh[k]['riders'] for k in ('drop-1','drop-2','drop')])
     extra=sum(sh['drop']['drawn'].values())-sum(sh['drop']['alive'].values());assert extra>=shut['units'],f'the shuttle\'s units are shown dropping before their moment ({extra} drawn in the air, {shut["units"]} in this shuttle)'
     assert sum(sh['moment']['drawn'].values())==sum(sh['moment']['alive'].values()),'at the wave\'s moment only the simulation\'s own units are drawn: '+json.dumps([sh['moment']['drawn'],sh['moment']['alive']])
     assert P2('lift')['phase']=='leave' and sh['drop']['n']['shuttle']>=1,[P2('lift'),sh['drop']['n']]
     worst=max(sh.values(),key=lambda s:s['info']['calls']);assert worst['info']['programs']<=16 and worst['info']['calls']<=150,'the raid view budget with the shuttles on screen: '+json.dumps(worst['info'])
     res['shuttle']={k:ph(v).get(shut['key']) for k,v in sh.items()};res['shuttleBudget']={'calls':worst['info']['calls'],'programs':worst['info']['programs'],'ships':worst['n']}
     # the shuttle shot down in its approach
     await page.evaluate('()=>{const X=ConquestPlotView.state;X.drillRate=400;}');await page.wait_for_function('ConquestPlotView.state?.drillResult',timeout=180000)
     await page.evaluate('h=>{const X=ConquestPlotView.state,r=X.drillResult;X.dropshipHit=h;X.drillRate=1.6;ConquestPlotView.playResult(r,r.log);}',{shut['key']:24-10.5})   # in its approach
     await page.wait_for_function('ConquestPlotView.state?.drill&&ConquestPlotView.state.drill.ships!==undefined',timeout=120000);await page.evaluate('ConquestPlotView.state.drillRate=0');s3=await page.evaluate(STATE)
     sk=next(s for s in s3['ships'] if s['key']==shut['key']);assert sk['hit'] is not None,'the plan marks the shuttle shot down'
     sd={}
     for name,t in [('hit',sk['hit']+.06),('falling',sk['hit']+.9),('impact',sk['imp']+.35),('wreck',24-1.0)]:sd[name]=await at(t,sk,'shuttle-shotdown-'+name,dist=90 if touch else 75)
     assert ph(sd['hit'])[sk['key']]['flash']==1 and sd['hit']['n']['hitS']>=1,'the shuttle\'s hit flash: '+json.dumps(sd['hit']['n'])
     assert ph(sd['wreck'])[sk['key']]['wreck']==1 and sd['wreck']['n']['wreckS']>=1,'the shuttle\'s wreck: '+json.dumps(sd['wreck']['n'])
     res['shuttleDown']={k:ph(v).get(sk['key']) for k,v in sd.items()};res['errors']=errors;assert not errors,errors
     results[tag]=res;print('ok',tag,json.dumps(res['budget']),flush=True);await ctx.close()
   await browser.close()
  (out/'dropships.json').write_text(json.dumps(results,indent=1))
  if a.upto!='all':print('PARTIAL (--upto '+a.upto+'): not the whole test');return
  print('PASS conquest-dropship-browser: '+', '.join(results)+': the drill planned into ships, the hauler flies in, flares, lands, lowers its ramp and unloads as a stream (riders drawn before the moment, none after), lifts away; the assist of the drill camera eases to the lane of the first hauler and in to 66 m (never closer than 30% of the distance the pilot had), and a key or a press ends it with no jump (never within 3 s of an input or with reduced motion); played live and untouched it goes there by itself and eases back; the raid view inside 16 programs / 150 draw calls; a ship shot down keeps its paint, a few plates flash, it falls burning, loses a pod and lies as a wreck, its units never shown, the result unchanged; in a small town (CC 2) the light shuttle flies in, hovers 6 m or more up, opens its bay and drops its units one after another (drawn in the air before the moment, none after), lifts away; shot down it flashes, falls and lies as a wreck')
 finally:
  server.terminate()
ap=argparse.ArgumentParser();ap.add_argument('--sizes',default='390x844');ap.add_argument('--quality',default='high,low');ap.add_argument('--out',default=str(ROOT/'docs/conquest/session5e2d2/dropships'));ap.add_argument('--dpr',type=float,default=2);ap.add_argument('--settle',type=int,default=700);ap.add_argument('--clean',action='store_true')
ap.add_argument('--sharp',action='store_true');ap.add_argument('--upto',default='all',choices=['hauler','shot','all'])   # --upto: stop after the hauler's sequence (and the assist) or after its crash, for pictures while working; only `all` is the test
asyncio.run(main(ap.parse_args()))
