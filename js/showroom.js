'use strict';
// One bounded showroom renderer (the garage on Telegram and the website, and the website's preview pages). Reuses exactly
// the game's procedural parts; no physics, gear grants or economy. Touch: a sideways drag that starts on the stage spins it,
// an up/down drag scrolls the page (touch-action: pan-y), two fingers zoom. Mouse: drag spins and tilts, the wheel zooms.
// Keyboard: arrow keys turn and tilt, + and - zoom.
// The tank on the stage is the loadout it was given or nothing (owner, Nov 20-21; js/meshy3d.js tankShow): while that loadout's
// model files are landing (or the device's copy is not yet proven to be the pilot's current tank) the stage stands empty with a
// slow scan ring over the pad, and the tank appears once, as itself. this.model.userData.tankId says what is on the stage.
window.LunarShowroom=class {
 constructor(container,opts){   // opts (garage): maxPR caps the pixel ratio, idleMs paces the auto-rotate (the website passes none)
  this.maxPR=(opts&&opts.maxPR)||0;   // 0: the shared ceiling (js/graphics.js GraphicsResolution: phone up to 2.5x, desktop full)
  this.idleMs=(opts&&opts.idleMs)||45;this.settle=(opts&&opts.settleMs)||0;this.wake=performance.now();   // settleMs: stop redrawing that long after the last interaction
  this.hfRelease=typeof Equipment3D!=='undefined'?Equipment3D.attach():null;
  this.listeners=[];this.listen=(target,event,fn,options)=>{target.addEventListener(event,fn,options);this.listeners.push(()=>target.removeEventListener(event,fn,options));};
  this.el=container;this.yaw=-.65;this.tilt=.32;this.zoom=1;this.raf=0;this.last=0;this.visible=true;this.key='';this.model=null;this.drag=null;this.auto=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  this.resize=new ResizeObserver(()=>this.size());this.resize.observe(container);
  try{
   if(typeof THREE==='undefined')throw Error('3D unavailable');
   this.renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power',stencil:false});this.renderer.setPixelRatio(this.pixelRatio());this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.setClearColor(0,0);if(typeof Equipment3D!=='undefined')Equipment3D.configure(this.renderer);container.append(this.renderer.domElement);
   this.scene=new THREE.Scene();this.camera=new THREE.PerspectiveCamera(29,1,.1,80);
   this.hemi=new THREE.HemisphereLight(0xc9e2ec,0x152131,2.1);this.scene.add(this.hemi);this.lights=[];
   for(const [c,i,p] of [[0xe7f1f1,3.0,[3,7,5]],[0xff9559,1.25,[-6,3,-2]],[0x70cce9,2.3,[0,4,-6]]]){const l=new THREE.DirectionalLight(c,i);l.position.set(...p);this.scene.add(l);this.lights.push(l);}
   this.mats={lit:new THREE.MeshPhongMaterial({vertexColors:true,shininess:65,specular:0x7e9dab}),shine:new THREE.MeshPhongMaterial({vertexColors:true,shininess:100,specular:0xc2d9e4}),glow:new THREE.MeshBasicMaterial({vertexColors:true})};
   this.legacyStage=new THREE.Group();this.scene.add(this.legacyStage);
   const disc=new THREE.Mesh(new THREE.CylinderGeometry(3.3,3.5,.13,64),new THREE.MeshPhongMaterial({color:0x182731,shininess:55,specular:0x3e6278}));disc.position.y=-.10;this.legacyStage.add(disc);
   const gridKit=M3.kit();for(let i=-5;i<=5;i+=.5){M3.put(gridKit,M3.shapes.B(10,.004,.008),'#243b49',[0,-.18,i],null,null,'glow');M3.put(gridKit,M3.shapes.B(.008,.004,10),'#243b49',[i,-.18,0],null,null,'glow');}this.legacyStage.add(M3.meshOf(M3.bake(gridKit),null,this.mats));
   for(const [r,c] of [[3.23,0x7396a4],[3.45,0xff8d52],[2.9,0x365b6b]]){const ring=new THREE.Mesh(new THREE.RingGeometry(r,r+.014,80),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.65,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.0;this.legacyStage.add(ring);}
   // One bounded, procedural contact shadow; no shadow maps, downloads or per-frame textures.
   const shadowCanvas=document.createElement('canvas');shadowCanvas.width=128;shadowCanvas.height=128;
   const shadowCtx=shadowCanvas.getContext('2d'),gradient=shadowCtx.createRadialGradient(64,64,12,64,64,64);gradient.addColorStop(0,'#000000d0');gradient.addColorStop(1,'#00000000');shadowCtx.fillStyle=gradient;shadowCtx.fillRect(0,0,128,128);
   this.contactTexture=new THREE.CanvasTexture(shadowCanvas);this.contactShadow=new THREE.Mesh(new THREE.PlaneGeometry(5.3,4.2),new THREE.MeshBasicMaterial({map:this.contactTexture,transparent:true,depthWrite:false}));this.contactShadow.rotation.x=-Math.PI/2;this.contactShadow.position.y=-.025;this.contactShadow.visible=false;this.scene.add(this.contactShadow);
   this.listen(this.renderer.domElement,'webglcontextlost',e=>{e.preventDefault();this.fallback();});
   container.closest('.web-stage,.hero-machine,.g-stage')?.querySelectorAll('[data-stage-rotate],[data-stage-zoom],[data-stage-view],[data-rotate],[data-zoom]').forEach(b=>b.disabled=false);
  }catch{this.fallback();}
  this.ptrs=new Map();
  const start=(e,from)=>{this.userView=true;this.auto=false;this.drag={x:from?from.x:e.clientX,y:from?from.y:e.clientY,id:e.pointerId,tilt:e.pointerType==='mouse'};try{container.setPointerCapture(e.pointerId);}catch{}};
  this.listen(container,'pointerdown',e=>{this.wake=performance.now();if(e.button>0)return;this.ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(e.pointerType==='mouse'){start(e);return;}
   if(this.ptrs.size===2){const [a,b]=[...this.ptrs.values()];this.pinch={d:Math.hypot(a.x-b.x,a.y-b.y)||1,z:this.zoom};this.drag=null;this.pend=null;this.auto=false;this.userView=true;return;}
   this.pend={x:e.clientX,y:e.clientY,id:e.pointerId};});
  this.listen(container,'pointermove',e=>{const p=this.ptrs.get(e.pointerId);if(p){p.x=e.clientX;p.y=e.clientY;}
   if(this.pinch&&this.ptrs.size>=2){const [a,b]=[...this.ptrs.values()];this.setZoom(this.pinch.z*Math.hypot(a.x-b.x,a.y-b.y)/this.pinch.d);return;}
   if(this.pend&&this.pend.id===e.pointerId){const dx=e.clientX-this.pend.x,dy=e.clientY-this.pend.y;if(Math.abs(dx)<8&&Math.abs(dy)<8)return;
    const from=this.pend;this.pend=null;if(Math.abs(dx)>Math.abs(dy)*1.2)start(e,from);else return;}   // sideways spins; up/down belongs to the page
   if(!this.drag||this.drag.id!==e.pointerId)return;
   this.yaw+=(e.clientX-this.drag.x)*.009;if(this.drag.tilt)this.tilt=Math.max(.05,Math.min(.7,this.tilt+(e.clientY-this.drag.y)*.004));this.drag.x=e.clientX;this.drag.y=e.clientY;this.draw();});
  const end=e=>{this.ptrs.delete(e.pointerId);if(this.ptrs.size<2)this.pinch=null;if(this.drag&&this.drag.id===e.pointerId)this.drag=null;if(this.pend&&this.pend.id===e.pointerId)this.pend=null;};
  this.listen(container,'pointerup',end);this.listen(container,'pointercancel',end);
  this.listen(container,'keydown',e=>{this.wake=performance.now();const k=e.key;if(k==='ArrowLeft'||k==='ArrowRight'){this.rotate(k==='ArrowLeft'?-1:1);e.preventDefault();}
   else if(k==='ArrowUp'||k==='ArrowDown'){this.userView=true;this.auto=false;this.tilt=Math.max(.05,Math.min(.7,this.tilt+(k==='ArrowUp'?-.06:.06)));this.draw();e.preventDefault();}
   else if(k==='+'||k==='='||k==='-'){this.setZoom(this.zoom+(k==='-'?-.12:.12));e.preventDefault();}});
  this.listen(container,'wheel',e=>{this.wake=performance.now();if(!e.ctrlKey&&Math.abs(e.deltaY)<80){e.preventDefault();this.setZoom(this.zoom-e.deltaY*.002);}},{passive:false});
  this.observer=new IntersectionObserver(es=>{this.visible=es[0].isIntersecting;if(this.visible)this.wake=performance.now();this.motionLast=0;this.run();});this.observer.observe(container);
  this.listen(window,'lunar-graphics-ready',()=>{if(this.L&&!this.disposed)this.setLoadout(this.L,this.parts||3);});
  this.listen(window,'lunar-meshy-ready',()=>{if(this.L&&!this.disposed)this.setLoadout(this.L,this.parts||3);});   // the tank appears when its Meshy files have landed (LIGHT), and sharpens to FULL when that lands
  this.listen(window,'lunar-loadout-ready',()=>{if(this.L&&!this.disposed)this.setLoadout(this.L,this.parts||3);});   // Telegram: the server has confirmed the loadout
  this.onVisibility=()=>this.run();this.listen(document,'visibilitychange',this.onVisibility);this.run();
 }
 size(){if(!this.renderer)return;const w=this.el.clientWidth,h=this.el.clientHeight;if(w&&h){this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.draw();}}
 pixelRatio(){const q=typeof Equipment3D!=='undefined'&&Equipment3D.quality==='low'?'low':'high',cap=typeof GraphicsResolution!=='undefined'?GraphicsResolution.cap(q):Math.min(devicePixelRatio||1,q==='low'?1:1.5);return this.maxPR?Math.min(cap,this.maxPR):cap;}
 detail(){return typeof Equipment3D!=='undefined'&&Equipment3D.quality==='low'?'light':'full';}
 kit(raw,parent){const baked=M3.bake(raw.k);parent.add(M3.meshOf(baked,null,this.mats));for(const a of raw.anims||[]){const m=M3.meshOf(M3.bake(a.k),null,this.mats);m.position.set(...a.p);parent.add(m);if(a.axis&&this.animations)this.animations.push({m,axis:a.axis,spd:a.spd});}return baked;}
 setContext(kind){if(this.context!==kind){this.context=kind;if(this.L)this.setLoadout(this.L,this.parts||3);}}
 setEnvironment(){
  this.renderer?.setPixelRatio(this.pixelRatio());
  const on=typeof Environment3D!=='undefined'&&Environment3D.active(),kind=this.context||(this.el.closest('.labform')?'engineer':this.el.closest('.web-game')?'garage':'inspection'),key=on?Environment3D.key()+'|'+kind:'legacy';
  if(this.envKey===key)return;this.envKey=key;
  if(this.envStage){this.scene.remove(this.envStage.group);this.envStage.dispose();this.envStage=null;}
  this.legacyStage.visible=!on;if(on){this.envStage=Environment3D.buildStage(kind,Equipment3D.quality);this.scene.add(this.envStage.group);if(!this.viewInitialized&&!this.userView){this.yaw=-.20;this.tilt=.20;this.zoom=1.42;this.viewInitialized=true;}}
  if(this.contactShadow)this.contactShadow.position.y=on?-.012:-.025;
  if(typeof Environment3D!=='undefined')Environment3D.refresh();
 }
 // the wait state: a ring on the pad, a scan ring that climbs through where the tank will stand, a faint column of light
 waiting(on){
  if(on&&!this.waitFx){const g=new THREE.Group(),mat=o=>new THREE.MeshBasicMaterial({color:0x8fdcf2,transparent:true,opacity:o,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}),flat=m=>{m.rotation.x=-Math.PI/2;return m;};
   const pad=flat(new THREE.Mesh(new THREE.RingGeometry(2.3,2.36,96),mat(.5))),inner=flat(new THREE.Mesh(new THREE.RingGeometry(1.55,1.58,96),mat(.22))),scan=flat(new THREE.Mesh(new THREE.RingGeometry(2.02,2.3,96),mat(.3))),beam=new THREE.Mesh(new THREE.CylinderGeometry(2.3,2.3,1.9,64,1,true),mat(.045));
   pad.position.y=inner.position.y=.02;beam.position.y=.97;g.add(pad,inner,scan,beam);g.userData={pad,scan};this.waitFx=g;this.scene.add(g);}
  if(this.waitFx)this.waitFx.visible=on;
 }
 setLoadout(L,parts=3){
  const show=typeof tankShow==='function'?tankShow(L,parts,!!this.renderer):'kit';   // 'wait': no tank yet; 'kit': the code-built tank (a model download failed, or the models are off)
  const next=JSON.stringify([show,L.w,L.c,L.cores,L.paint,L.skin,L.mods,L.looks,L.vl,L.ap,this.context,parts,typeof Environment3D!=='undefined'?Environment3D.key():'legacy',typeof Equipment3D!=='undefined'&&Equipment3D.enabled?Equipment3D.generation:0,typeof Meshy3D!=='undefined'?Meshy3D.stamp(L.c.c,L.c.t,L.w.a,L.w.t,this.detail()):'']);if(this.key===next)return;this.key=next;this.wake=performance.now();this.L=L;
  if(!this.renderer){this.fallback();return;}
  if(this.model){this.scene.remove(this.model);this.disposeGeometry(this.model);this.model=null;this.motion=null;}
  this.setEnvironment();this.waiting(show==='wait');
  if(show==='wait'){this.parts=parts;this.bounds=null;this.animations=[];this.contactShadow.visible=false;this.size();return;}
  // All approved kits use restrained lighting, contact and geometry-aware phone framing.
  this.defender=true;this.legendary=L.skin==='lunar'||L.w.a==='moon';this.animations=[];this.parts=parts;
  const env=!!this.envStage;this.hemi.intensity=env?.62:this.defender?.85:2.1;this.lights.forEach((l,i)=>l.intensity=(env?[2.8,.65,1.8]:this.defender?[2.5,.65,2.0]:[3,1.25,2.3])[i]);
  this.mats.shine.shininess=this.defender?48:100;this.mats.shine.specular.setHex(this.defender?0x253746:0xc2d9e4);
  this.contactShadow.visible=this.defender&&parts!==2;
  const root=new THREE.Group(),body=new THREE.Group();root.add(body);const team='#88cbdc',P=PAINTS[L.paint]||PAINTS.stock;
  const full=f=>typeof Meshy3D!=='undefined'?Meshy3D.withDetail(show==='kit'?'none':this.detail(),f):f();   // close-up: the FULL Meshy model (fetched only now), the same model's LIGHT file until it lands
  const H=parts===2?{meta:{ty:0}}:full(()=>M3.chassisKit(L.c.c,L.c.t,P,team,L.cores,L.skin==='lunar'));const hullB=parts!==2?this.kit(H,body):null;
  const turret=new THREE.Group();turret.position.y=H.meta.ty;body.add(turret);
  // same per-class Moonbeam scale as the game's buildTank(): one scaled child group, the cached kit stays unscaled
  const Wkit=parts!==1?full(()=>M3.weaponKit(L.w.a,L.w.t,P,team,L.skin==='lunar',L.c.c,L.c.t)):null;
  const ws=Wkit&&Wkit.meta.scale||M3.weaponScale(L.w.a,L.c.c),gun=ws===1?turret:new THREE.Group();if(gun!==turret){gun.scale.setScalar(ws);turret.add(gun);}
  const gunB=Wkit?this.kit(Wkit,gun):null;
  const fits=fittingVisuals(L),context={cls:L.c.c,ct:L.c.t,arch:L.w.a,wt:L.w.t,lunar:L.skin==='lunar'};if(parts!==2)body.add(M3.meshOf(M3.bake(M3.fittingKit(fits,team,'body',context).k),null,this.mats));if(parts!==1)gun.add(M3.meshOf(M3.bake(M3.fittingKit(fits,team,'mount',context).k),null,this.mats));
  if(M3.plates)M3.plates.on({ap:L.ap,paint:L.paint,cls:L.c.c,ct:L.c.t,arch:L.w.a,wt:L.w.t,low:false,seat:'garage'},hullB,gunB,parts!==2?body:null,parts!==1?gun:null,this.mats);   // Hull Plating: the plate just mounted seats with a short highlight
  if(parts!==2&&L.vl>0&&typeof vaultParts==='function'){const v={body};vaultParts(v,{b:hullB},{vl:L.vl,vt:typeof vtOf==='function'?vtOf(L.vl):L.vl>=10?2:1},this.mats);root.userData.vaultTooth=v.tooth;}
  if(typeof GraphicsMotion!=='undefined'&&(typeof Equipment3D!=='undefined'&&Equipment3D.active()||H.meta.meshy))this.motion=GraphicsMotion.attach(root,H.meta.track);
  if(typeof Meshy3D!=='undefined')root.userData.tankId=Meshy3D.label(L,(parts===2||H.meta.meshy)&&(parts===1||Wkit.meta.meshy)?'meshy':'kit');
  root.scale.setScalar(1.65);this.model=root;this.scene.add(root);
  this.bounds=null;
  if(this.defender){
   // Compute once per loadout; eight projected corners handle rotation/aspect at draw time.
   const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity],v=new THREE.Vector3();root.updateMatrixWorld(true);
   root.traverse(o=>{const a=o.geometry?.attributes.position;if(!a)return;for(let i=0;i<a.count;i++){v.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);for(let j=0;j<3;j++){const n=[v.x,v.y,v.z][j];lo[j]=Math.min(lo[j],n);hi[j]=Math.max(hi[j],n);}}});
   this.bounds=[];for(const x of [lo[0],hi[0]])for(const y of [lo[1],hi[1]])for(const z of [lo[2],hi[2]])this.bounds.push([x,y,z]);this.center=[(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,(lo[2]+hi[2])/2];
  }
  root.rotation.y=this.yaw;this.size();
 }
 draw(){const wait=!this.model&&this.waitFx&&this.waitFx.visible;if(!this.renderer||!this.camera||!this.model&&!wait)return;const quiet=typeof GraphicsMotion!=='undefined'&&GraphicsMotion.reduced(),now=performance.now()/1000,dt=Math.min(.05,Math.max(0,now-(this.motionLast||now)));this.motionLast=now;
  if(wait){const k=quiet?.5:(now*.42)%1,W=this.waitFx.userData;W.scan.position.y=.06+k*1.86;W.scan.scale.setScalar(1-.14*k);W.scan.material.opacity=.46*Math.sin(k*Math.PI);W.pad.material.opacity=quiet?.5:.42+.16*Math.sin(now*2.2);}
  else this.model.rotation.y=this.yaw;
  if(this.motion){this.motion.step(dt,{},quiet);this.motion.uniforms.uCharge.value=quiet?0:.12+.10*Math.sin(now*2);}if(this.defender&&!quiet)for(const a of this.animations||[])a.m.rotation[a.axis]=performance.now()/1000*a.spd;const narrow=Math.min(1,Math.max(.65,this.camera.aspect));const viewZoom=this.zoom*(this.legendary?1.15:1),d=11.2/viewZoom/narrow;this.camera.position.set(5.5/viewZoom,(3.5+this.tilt*5)/(this.legendary?Math.sqrt(viewZoom):1),d);this.camera.lookAt(0,.65,0);
  if(this.bounds&&this.model){
   const co=Math.cos(this.yaw),si=Math.sin(this.yaw),c=this.center,focus=new THREE.Vector3(c[0]*co+c[2]*si,c[1],-c[0]*si+c[2]*co);
   this.camera.position.add(focus);this.camera.lookAt(focus);this.camera.updateMatrixWorld(true);
   const v=new THREE.Vector3();let fit=1;
   for(const b of this.bounds){v.set(b[0]*co+b[2]*si,b[1],-b[0]*si+b[2]*co).project(this.camera);fit=Math.max(fit,Math.abs(v.x)/.90,Math.abs(v.y)/.90);}
   if(fit>1)this.camera.position.sub(focus).multiplyScalar(fit).add(focus);
  }
  this.renderer.render(this.scene,this.camera);}
 run(){cancelAnimationFrame(this.raf);this.raf=0;if(document.hidden||!this.visible||this.disposed||!this.renderer)return;const frame=t=>{this.raf=0;if(this.disposed||document.hidden||!this.visible)return;if(!document.body.classList.contains('battle')&&t-this.last>this.idleMs&&!(this.settle&&t-this.wake>this.settle&&!this.drag)){if(this.auto&&!(typeof GraphicsMotion!=='undefined'&&GraphicsMotion.reduced()))this.yaw+=.0018;this.draw();this.last=t;}this.raf=requestAnimationFrame(frame);};this.raf=requestAnimationFrame(frame);}
 view(kind){this.wake=performance.now();const v={front:[-1.02,.14],quarter:[-.20,.20],side:[.55,.12],rear:[1.60,.20]}[kind];if(v){this.userView=true;this.auto=false;this.yaw=v[0];this.tilt=v[1];this.draw();}}
 rotate(n){this.wake=performance.now();this.userView=true;this.auto=false;this.yaw+=n*.32;this.draw();}
 setZoom(v){this.wake=performance.now();this.userView=true;this.zoom=Math.max(.72,Math.min(this.parts===2&&this.defender?2.1:1.6,v));this.draw();}
 fallback(){cancelAnimationFrame(this.raf);this.raf=0;const panel=this.el.closest('.web-stage,.hero-machine,.g-stage');panel?.querySelectorAll('[data-stage-rotate],[data-stage-zoom],[data-stage-view],[data-rotate],[data-zoom]').forEach(b=>b.disabled=true);const note=panel?.querySelector('.scene-footnote');if(note)note.textContent='2D preview · 3D inspection is unavailable on this device.';if(this.renderer){this.renderer.dispose();this.renderer.domElement.remove();this.renderer=null;}if(typeof drawMachinePreview==='function'){   // the game page: the picture of this loadout (it waits like every other picture: js/meshy3d.js tankPicture), or the empty pad before any loadout is set
  this.el.innerHTML='';const c=document.createElement('canvas'),w=this.el.clientWidth||320,h=this.el.clientHeight||260;c.width=w;c.height=h;this.el.append(c);
  if(this.L&&typeof tankPicture==='function')tankPicture(c.getContext('2d'),w,h,this.L);else if(this.L)drawMachinePreview(c.getContext('2d'),w,h,this.L);else{c.dataset.tank='wait';if(typeof tankWait2D==='function')tankWait2D(c.getContext('2d'),w/2,h*.64,Math.min(w*.36,h*.62));}
  return;
 }const C=this.L?.c.c||'vanguard';this.el.innerHTML=`<div class="scene-fallback"><svg viewBox="0 0 600 390" role="img" aria-label="${C} machine, 2D inspection fallback"><defs><linearGradient id="wm-metal" x2=".7" y2="1"><stop stop-color="#8098a8"/><stop offset=".5" stop-color="#304a5d"/><stop offset="1" stop-color="#102333"/></linearGradient></defs><ellipse cx="300" cy="300" rx="235" ry="55" fill="#0c141c" stroke="#465f70"/><g transform="translate(300 190) rotate(-18)"><path d="M-165-35h330v125h-330z" fill="#101922" stroke="#5d849a" stroke-width="4"/><path d="M-135-100h270v55h-270zM-135 65h270v55h-270z" fill="#14212d" stroke="#467386" stroke-width="5"/><path d="M-100-80h140l90 65v85H-100L-140 30v-65z" fill="url(#wm-metal)" stroke="#7797a8" stroke-width="3"/><path d="M-25-40h72l38 50-38 45h-72l-25-45z" fill="#618092" stroke="#b3d8df" stroke-width="3"/><path d="M40-9h170v28H40z" fill="#263f51" stroke="#a2c2d0" stroke-width="3"/><path d="M-110-65h110M-110 50h100" stroke="#ff9459" stroke-width="4"/></g></svg></div>`;}
 disposeGeometry(root){if(typeof Equipment3D!=='undefined')Equipment3D.releaseTree(root);const seen=new Set();root.traverse(o=>{if(o.geometry&&!o.geometry.userData.hfShared&&!seen.has(o.geometry)){seen.add(o.geometry);o.geometry.dispose();}});}
 dispose(){this.listeners?.forEach(fn=>fn());this.listeners=[];if(this.envStage){this.scene.remove(this.envStage.group);this.envStage.dispose();this.envStage=null;}this.hfRelease?.();this.hfRelease=null;this.disposed=true;cancelAnimationFrame(this.raf);this.resize.disconnect();this.observer.disconnect();document.removeEventListener('visibilitychange',this.onVisibility);if(this.scene){this.disposeGeometry(this.scene);this.scene.traverse(o=>{for(const m of [].concat(o.material||[]))if(!m.userData.hfShared)m.dispose();});}this.contactTexture?.dispose();this.renderer?.dispose();}
};
