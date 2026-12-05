'use strict';
// Static release gate. LIVE since 2026-10-31 nonpayment gear release. Rollback: flip the boolean below to false, bump version.json + index.html ?v, publish once.
const GraphicsRelease=Object.freeze({version:'graphics-r1',enabled:true});
// Cosmetic state only: never reads/writes saves, simulation, inventory or authoritative RNG.
const GraphicsMotion=(()=>{
 const PROFILES=Object.freeze({pulse:{kick:.075,damp:19,flash:.065},twin:{kick:.035,damp:26,flash:.040},siege:{kick:.14,damp:12,flash:.095},moon:{kick:.060,damp:17,flash:.085}});
 const reduced=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 const state=()=>({left:0,right:0,kick:0,charge:0,hit:0,heading:null,aim:0,phase:0,profile:'pulse'});
 const delta=a=>Math.atan2(Math.sin(a),Math.cos(a));
 function shot(s,arch){s.profile=PROFILES[arch]?arch:'pulse';s.kick=Math.min(PROFILES[s.profile].kick*1.5,s.kick+PROFILES[s.profile].kick);s.charge=1;s.shots=(s.shots|0)+1;}   // shots: which barrel of a Meshy weapon recoils next
 function advance(s,dt,v={},quiet=reduced()){
  dt=Math.max(0,Math.min(.05,dt));const hd=v.heading||0,dh=s.heading===null?0:delta(hd-s.heading),dist=(v.dx||0)*Math.cos(hd)+(v.dz||0)*Math.sin(hd);s.heading=hd;
  if(!quiet){const half=v.trackHalfWidth??.78;s.left+=dist+dh*half;s.right+=dist-dh*half;s.phase+=dt;s.kick*=Math.exp(-PROFILES[s.profile].damp*dt);s.hit*=Math.exp(-18*dt);}else{s.kick=0;s.hit=0;}
  s.charge*=Math.exp(-7*dt);s.aim+=delta((v.aim||0)-s.aim)*(1-Math.exp(-38*dt));return s;
 }
 // Wheel and tread displacement on the existing baked surfaces; matching normal/tangent rotation.
 const GLSL=`attribute vec4 drive;uniform vec2 uDrive;uniform vec4 uTrack;uniform float uCharge;varying float vCore;
 void trackFrame(float s,float a,float r,out vec2 p,out float angle){float L=4.0*a+6.2831853*r;s=mod(mod(s,L)+L,L);if(s<2.0*a){p=vec2(s-a,r);angle=0.0;}else if(s<2.0*a+3.14159265*r){float t=(s-2.0*a)/r;p=vec2(a+sin(t)*r,cos(t)*r);angle=-t;}else if(s<4.0*a+3.14159265*r){p=vec2(a-(s-2.0*a-3.14159265*r),-r);angle=3.14159265;}else{float t=(s-4.0*a-3.14159265*r)/r;p=vec2(-a-sin(t)*r,-cos(t)*r);angle=3.14159265-t;}}
 void drivePose(out vec2 old,out vec2 dest,out float ang){old=drive.xy;dest=old;ang=0.0;if(drive.z<0.5)return;float travel=drive.w<0.0?uDrive.x:uDrive.y;if(drive.z<1.5){ang=-travel/max(.06,drive.z-1.0);return;}float center=uTrack.w>0.0?sign(old.x)*uTrack.w:0.0;float a=uTrack.x,r=uTrack.y,s=(drive.z-2.0)*(4.0*a+6.2831853*r);float initial=s<2.0*a?0.0:s<2.0*a+3.14159265*r?-(s-2.0*a)/r:s<4.0*a+3.14159265*r?3.14159265:3.14159265-(s-4.0*a-3.14159265*r)/r;trackFrame(s+travel,a,r,dest,ang);dest+=vec2(center,uTrack.z);ang-=initial;}
 vec2 driveRotate(vec2 v,float a){return mat2(cos(a),sin(a),-sin(a),cos(a))*v;}
 `;
 function attach(root,track,{includeOwned=false}={}){
  const s=state(),uniforms={uDrive:{value:new THREE.Vector2()},uTrack:{value:new THREE.Vector4(...(track||[1,.22,.25,0]))},uCharge:{value:0}},materials=new Map();
  root.traverse(o=>{if(!o.isMesh||(!o.material?.userData.hfShared&&!includeOwned)||o.material.userData.motionSkip)return;const base=o.material,driven=!!o.geometry.attributes.drive,key=base.uuid+'|'+driven;let m=materials.get(key);if(!m){m=base.clone();m.userData={graphicsOwned:true};m.defaultAttributeValues={...m.defaultAttributeValues,drive:[0,0,0,0]};m.customProgramCacheKey=()=> 'lunar-motion-v1|'+driven;m.onBeforeCompile=shader=>{Object.assign(shader.uniforms,uniforms);shader.vertexShader=GLSL+shader.vertexShader;if(driven){shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nvec2 oldDrive,newDrive;float driveAngle;drivePose(oldDrive,newDrive,driveAngle);objectNormal.xy=driveRotate(objectNormal.xy,driveAngle);\n#ifdef USE_TANGENT\nobjectTangent.xy=driveRotate(objectTangent.xy,driveAngle);\n#endif').replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.xy=driveRotate(transformed.xy-oldDrive,driveAngle)+newDrive;');}shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCore=position.x;');shader.fragmentShader='uniform float uCharge;varying float vCore;\n'+shader.fragmentShader; if(base.type==='MeshBasicMaterial')shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=1.0+.20*uCharge*(.6+.4*sin(vCore*18.0-uCharge*7.0));');};materials.set(key,m);}o.material=m;});
  // Meshy models carry their own moving parts (js/meshy3d.js); they are driven from the same cosmetic state
  const meshy=typeof Meshy3D!=='undefined'?Meshy3D.motion(root):null;
  let disposed=false;const motion={state:s,uniforms,meshy,step(dt,v,quiet){advance(s,dt,v,quiet);uniforms.uDrive.value.set(s.left,s.right);uniforms.uCharge.value=quiet?0:s.charge;if(meshy)meshy.step(s,Math.max(0,Math.min(.05,dt)),quiet===undefined?reduced():quiet);},dispose(){if(disposed)return;disposed=true;for(const m of materials.values())m.dispose();materials.clear();if(meshy)meshy.dispose();},materials};root.userData.graphicsMotion=motion;return motion;
 }
 return {PROFILES,state,shot,advance,attach,reduced,delta};
})();
const GraphicsQuality=(()=>{
 const state=()=>({since:0,sum:0,n:0,bad:0,q:'high'});
 function reset(s,now){s.since=now;s.sum=0;s.n=0;s.bad=0;}
 function sample(s,dt,now,{manual=false,hidden=false,loading=false,resolving=false}={}){
  if(manual||hidden||loading||resolving||dt<=0||dt>.5){reset(s,now);return null;}if(now-s.since<6)return null;   // resolving: the resolution governor still has room to step down, so quality waits
  s.sum+=dt;s.n++;if(s.sum<3||s.n<45)return null;const fps=s.n/s.sum;s.sum=0;s.n=0;s.bad=fps<(s.q==='high'?35:21)?s.bad+1:0;
  if(s.bad<2)return null;s.q=s.q==='high'?'low':'2d';reset(s,now);return s.q;
 }
 // Auto starts HIGH unless the device says it is small (owner, Nov 11 2026: the website is the full-quality baseline and
 // Telegram matches it as closely as the device allows; effects scale down only where a device truly can't hold frame rate).
 // iPhones report no memory: they start HIGH and the frame-time watch (sample) and GraphicsResolution step down if needed.
 const initial=({mode='auto',coarse=false,cores=8,memory=null}={})=>mode==='high'?'high':mode==='low'?'low':(memory!==null&&memory<=3)||cores<=2||(coarse&&memory!==null&&memory<4&&cores<=4)?'low':'high';
 return {state,reset,sample,initial};
})();
// Render resolution (Session 5E-2a). One ceiling and one governor for every renderer (battle, Garage, Conquest):
//  - LOW graphics: 1x, fixed.  HIGH on a phone/tablet: up to 2.5x.  HIGH on a desktop: the full device pixel ratio.
//  - a CPU rasterizer (SwiftShader / llvmpipe: GPU-blocklisted browsers, VMs, CI) never goes above 1x.
//  - auto mode: the governor drops the ratio one step only while frame time is really over budget and climbs back when it
//    recovers; a level that failed is retried later each time it fails again (no flicker between two levels).
const GraphicsResolution=(()=>{
 const PHONE_MAX=2.5,DESK_MAX=3,STEP=.25,BUDGET=1000/48,GOOD=1000/56,WINDOW=.5;
 let soft=null;
 const dpr=()=>typeof devicePixelRatio==='number'&&devicePixelRatio>0?devicePixelRatio:1;
 const coarse=()=>typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches;
 // one throwaway context, once per page: is WebGL running on a CPU rasterizer?
 function software(){
  if(soft!==null)return soft;soft=false;
  try{if(typeof document==='undefined')return soft;const c=document.createElement('canvas'),gl=c.getContext('webgl2')||c.getContext('webgl');if(!gl)return soft;
   const d=gl.getExtension('WEBGL_debug_renderer_info'),r=d?gl.getParameter(d.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);soft=/swiftshader|llvmpipe|softpipe|software/i.test(String(r||''));
   const lose=gl.getExtension('WEBGL_lose_context');lose&&lose.loseContext();}catch(e){soft=false;}
  return soft;
 }
 function cap(q,o={}){const d=o.dpr||dpr(),sw=o.software!==undefined?o.software:software();if(q==='low')return Math.min(1,d);if(sw)return Math.min(1,d);return Math.min(d,(o.coarse!==undefined?o.coarse:coarse())?PHONE_MAX:DESK_MAX);}
 const antialias=q=>q!=='low'&&!software();
 // governor: feed it every frame's wall time (ms); it returns the new ratio when it changes, else null
 function governor(max,{min=1,start=max,auto=true}={}){
  const g={max,min:Math.min(min,max),ratio:Math.max(Math.min(start,max),Math.min(min,max)),auto,t:0,frames:[],slow:0,good:0,block:new Map(),fails:new Map(),
   setMax(m){this.max=m;this.min=Math.min(this.min,m);if(this.ratio>m){this.ratio=m;return m;}return null;},
   reset(){this.t=0;this.frames.length=0;this.slow=0;this.good=0;this.probe=null;},
   sample(ms,now){
    if(!this.auto||!(ms>0)||ms>250){if(ms>250)this.reset();return null;}   // a hidden tab or a single hitch is not a frame rate
    this.frames.push(ms);this.t+=ms/1000;if(this.t<WINDOW||this.frames.length<12)return null;
    const a=this.frames.slice().sort((x,y)=>x-y),med=a[a.length>>1];this.frames.length=0;this.t=0;
    this.slow=med>BUDGET?this.slow+1:0;this.good=med<=GOOD?this.good+1:0;
    // the window after a step down: if frames did not get at least 10% faster, resolution was not the limit (a 30 fps cap: iOS
    // Low Power Mode, battery savers, some webviews). Undo the step and leave resolution alone for a minute.
    if(this.probe){const pr=this.probe;this.probe=null;if(med>pr.med*.9){this.ratio=pr.from;this.capped=now+60;this.slow=0;this.good=0;return this.ratio;}}
    if(this.capped&&now<this.capped){this.slow=0;}
    if(this.slow>=2&&this.ratio>this.min){   // over budget for a second: one step down, and this level waits longer before its next try
     const lv=+this.ratio.toFixed(2),f=(this.fails.get(lv)||0)+1;this.fails.set(lv,f);this.block.set(lv,now+Math.min(120,6*2**(f-1)));
     this.probe={from:this.ratio,med};this.ratio=Math.max(this.min,+(this.ratio-STEP).toFixed(2));this.slow=0;this.good=0;return this.ratio;}
    if(this.good>=4&&this.ratio<this.max){   // two seconds with headroom: try one step up unless that level failed recently
     const up=Math.min(this.max,+(this.ratio+STEP).toFixed(2));if((this.block.get(up)||0)>now)return null;this.ratio=up;this.good=0;return up;}
    return null;
   }};
  return g;
 }
 return {cap,antialias,software,governor,PHONE_MAX,BUDGET,GOOD,get dpr(){return dpr();}};
})();
// ---- The LIVE hazard finishes (Session 6B-V1; Checkpoint 42 decision 20) ----
// Six animated premium finishes (PAINTS *_live in js/rules.js name only the fx). Everything about how one moves and glows is a
// row of this table, keyed by fx; the PAINTS lines hold no effect data. Looks only: nothing here is read by the simulation, the
// server or PvP, and every viewer sees the same thing (the clock is the wall clock, so even the phase matches).
// The effect is light ON the painted surface of the Meshy tank, added inside the tank's own shader program (js/meshy3d.js): it
// cannot hide, blur or grow the outline, it puts nothing around the tank, and it never floods the hull with a colour.
//  id: the pattern in the shader below; a: the light, b: its hot core; gain: strength on HIGH; low: strength on LOW (LOW also
//  drops each pattern's second layer); it matches the store card of the same fx (css/app.css .pfx-*).
const LiveFinish=(()=>{
 const T={
  embers:{id:1,a:'#ff7a2e',b:'#ffd58a',gain:1.25,low:.95},   // Meteor Scorch: sparks drifting up over the scorched plates
  rail:{id:2,a:'#39e6ff',b:'#e6ffff',gain:1.05,low:.85},     // Maglev Runner: a band of rail light running nose to tail
  arcs:{id:3,a:'#8fd4ff',b:'#f0fbff',gain:1.3,low:1},        // Arc Charge: short bolts crackling over the plates
  steam:{id:4,a:'#8ff5d2',b:'#e4fff6',gain:1.05,low:.78},      // Vent Breaker: soft breaths of vapour rising up the hull
  dust:{id:5,a:'#ffd9a0',b:'#fff1d6',gain:.98,low:.74},      // Dust Devil: a sand-light swirl turning round the tank
  scan:{id:6,a:'#ff3b30',b:'#ffd0c8',gain:1.3,low:1}};       // Laser Grid: a scan line sweeping the hull and its grid
 const WRAP=668.8;   // seconds: a whole number of rail (1.9 s), scan (2.2 s) and swirl (3.2 s) cycles, so the wrap never shows
 const clock={value:0},reduced=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 let fixed=null,rm=null,rmAt=-1e9;
 function tick(){if(fixed!==null){clock.value=fixed;return;}const now=Date.now();if(now-rmAt>2000){rmAt=now;rm=reduced();}clock.value=rm?1.24:(now%(WRAP*1000))/1000;}   // reduced motion: one still frame of the pattern, as the store card does
 // the uniforms of one Meshy mesh: P = its PAINTS entry (null: no paint). Always present, so every Meshy mesh shares one program.
 function uniforms(U,asset,P){
  const F=P&&P.fx&&T[P.fx]||null,k=asset.info.kind,ok=F&&(k==='chassis'||k==='weapon'||k==='moon'),v=asset.info.meta&&asset.info.meta.visual||{};
  let x0=-.55,x1=v.tip||1.9;if(k==='chassis'){x0=v.x0!==undefined?v.x0:-(v.len||2.4)/2;x1=v.x1!==undefined?v.x1:(v.len||2.4)/2;}
  const A=new THREE.Color(ok?F.a:'#000000'),B=new THREE.Color(ok?F.b:'#000000');
  U.uLive={value:new THREE.Vector4(ok?F.id:0,ok?F.gain:0,x0,1/Math.max(.2,x1-x0)),low:ok?F.low:0};U.uLiveA={value:new THREE.Vector3(A.r,A.g,A.b)};U.uLiveB={value:new THREE.Vector3(B.r,B.g,B.b)};U.uLiveT=clock;
 }
 // fragment shader: p = the surface point in the model's own space (x forward, y up), paint = the painted-armour mask
 const glsl=`uniform vec4 uLive;uniform vec3 uLiveA;uniform vec3 uLiveB;uniform float uLiveT;varying vec3 vMeshyP;
 float lvH(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
 float lvN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(lvH(vec3(i,0.)),lvH(vec3(i+vec2(1.,0.),0.)),f.x),mix(lvH(vec3(i+vec2(0.,1.),0.)),lvH(vec3(i+vec2(1.,1.),0.)),f.x),f.y);}
 vec3 meshyLvTint(){return uLiveA;}
 vec4 meshyLive(float paint){   // rgb: light added to the surface; a: how far the paint itself takes the light's colour (so it reads on a pale hull too)
  if(uLive.x<.5)return vec4(0.);
  vec3 p=vMeshyP;float t=uLiveT,lite=step(uLive.y,0.),u=(p.x-uLive.z)*uLive.w,v=0.,hot=0.;int id=int(uLive.x+.5);
  if(id==1){   // embers: sparks drifting up and back, each with its own twinkle; the plate breathes heat under them
   vec3 c=p*3.1+vec3(t*.14,-t*.45,0.),ci=floor(c),cf=fract(c);float h=lvH(ci),d=length(cf-(.3+.4*vec3(lvH(ci+1.7),lvH(ci+5.3),lvH(ci+9.1)))),r=max(.26+.12*h,fwidth(d)*1.5);
   v=step(.36,h)*smoothstep(r,r*.3,d)*(.55+.45*sin(t*(2.+3.*h)+h*40.));hot=step(.36,h)*smoothstep(r*.5,0.,d);
   // HIGH: heat crawling along cracks in the scorched plate (the contour of a slow noise, lit by a second one drifting through it)
   float vn=lvN(p.xz*3.2+vec2(p.y*2.1,p.y*.7)),vein=smoothstep(max(.05,fwidth(vn)*1.5),0.,abs(vn-.5))*smoothstep(.3,.75,lvN(p.xz*1.3+vec2(t*.22,-t*.13)+p.y));
   v+=(1.-lite)*vein*.75*paint+.06*(.6+.4*sin(t*2.86))*paint;
  }else if(id==2){   // rail: a skewed band of light running nose to tail every 1.9 s, brighter along the hull's lanes
   float ph=fract(t/1.9),e=ph*ph*(3.-2.*ph),d=(u+p.y*.12-(1.3-1.6*e))/.12,lanes=.6+.4*smoothstep(.34,.48,abs(fract(p.z*4.5)-.5));
   v=exp(-d*d)*lanes+.035*lanes;hot=exp(-d*d*10.)*.8;
  }else if(id==3){   // arcs: short jagged bolts that fire for a frame or two, here and there
   vec2 q=vec2(p.x*3.3+p.y*1.9,p.z*3.3-p.y*1.4),qi=floor(q),qf=fract(q);float fr=floor(t*8.),h=lvH(vec3(qi,fr)),h2=lvH(vec3(qi,fr-1.)),on=max(step(.88,h),step(.94,h2)*.6);
   float y0=.5+(lvN(vec2(qf.x*6.+h*30.,fr))-.5)*.75,d=abs(qf.y-y0),w=max(.035,fwidth(qf.y)*1.4),win=smoothstep(0.,.15,qf.x)*smoothstep(1.,.85,qf.x);
   float d1=abs(qf.y-(.5+(lvN(vec2(qf.x*9.+h*71.,fr+3.))-.5)*.9));   // HIGH: a thinner fork beside the bolt
   v=on*(smoothstep(w*2.6,0.,d)+(1.-lite)*.5*smoothstep(w*1.6,0.,d1))*win+on*.1*paint+.035*paint;hot=on*smoothstep(w,0.,d)*win;
  }else if(id==4){   // steam: soft breaths rising up the surface, swelling and thinning
   vec3 c=p*1.6+vec3(0.,-t*.34,0.),ci=floor(c),cf=fract(c);float h=lvH(ci),d=length(cf-(.35+.3*vec3(lvH(ci+1.7),lvH(ci+5.3),lvH(ci+9.1))));
   v=step(.3,h)*smoothstep(.62,.05,d)*(.5+.5*sin(t*.9+h*6.2831853))*(.7+.3*lvN(p.xz*8.+vec2(0.,t*.5)));
   v+=(1.-lite)*.42*smoothstep(.58,.82,lvN(vec2(p.x*5.+p.z*5.,p.y*4.-t*1.3)))*paint;   // HIGH: fine wisps streaming up through the breaths
  }else if(id==5){   // dust: two bands of sand-light turning round the tank (3.2 s), a fainter one against them (2.1 s)
   float a=atan(p.z,p.x)/6.2831853,f1=fract(a+t/3.2+p.y*.22),f2=fract(-a+t/2.1+p.y*.3+.4),grain=.6+.4*lvN(p.xz*11.+vec2(t*.8,0.));
   float band=smoothstep(.16,.3,f1)*smoothstep(.46,.3,f1)+.85*smoothstep(.62,.76,f1)*smoothstep(.92,.76,f1);
   v=(band+.45*(1.-lite)*smoothstep(.2,.4,f2)*smoothstep(.6,.4,f2))*grain;hot=(1.-lite)*band*step(.9,lvH(vec3(floor(p.xz*24.),floor(t*7.))));   // HIGH: grains glinting as the swirl passes
  }else{   // scan: a laser line sweeping the hull and back every 2.2 s, lighting a fine grid as it passes
   float d=abs(u-(.1+.8*(.5-.5*cos(6.2831853*t/2.2)))),w=max(.016,fwidth(u)*1.6);vec2 gq=abs(fract(vec2(p.z,p.y)*6.)-.5);
   v=smoothstep(w*2.6,0.,d)+(1.-lite)*.5*smoothstep(.43,.5,max(gq.x,gq.y))*smoothstep(.17,0.,d);hot=smoothstep(w,0.,d);
  }
  float k=abs(uLive.y)*(.4+.6*paint);return vec4((uLiveA*v+uLiveB*hot*.6)*k,clamp(v*.6,0.,.7)*k);
 }
 `;
 // ---- the same six finishes where there is no Meshy shader: the code-built fallback tank and the 2D view ----
 const hh=(i,k)=>{const x=Math.sin(i*127.1+k*311.7)*43758.5453;return x-Math.floor(x);},ease=p=>p*p*(3-2*p);
 // up to eight small lit shapes for one finish at time t, in a unit frame: x 0 (tail) .. 1 (nose), z -1 .. 1 (side to side):
 // [x, z, half length, half width, turn]. One list drives both views, so they show the same motion as the shader.
 function shapes(fx,t){
  const S=[];
  if(fx==='rail'){const c=1.3-1.6*ease((t/1.9)%1);if(c>-.1&&c<1.1)S.push([c,0,.06,1,0]);}
  else if(fx==='scan')S.push([.1+.8*(.5-.5*Math.cos(6.2831853*t/2.2)),0,.014,1,0]);
  else if(fx==='embers')for(let i=0;i<6;i++){const l=(t*.5+hh(i,1))%1;S.push([.15+.75*hh(i,2)-l*.18,(hh(i,3)*2-1)*.8,.05*Math.sin(Math.PI*l),.05*Math.sin(Math.PI*l)*2.2,.785]);}
  else if(fx==='arcs'){const fr=Math.floor(t*8);for(let i=0;i<4;i++)if(hh(i,fr)>.62)S.push([.15+.7*hh(i+9,fr),(hh(i+5,fr)*2-1)*.7,.13,.045,hh(i+3,fr)*3.14]);}
  else if(fx==='steam')for(let i=0;i<4;i++){const l=(t*.38+hh(i,1))%1,k=.07*Math.sin(Math.PI*l);S.push([.2+.6*hh(i,2)-l*.1,(hh(i,3)*2-1)*.7,k,k*2.4,0]);}
  else if(fx==='dust')for(let i=0;i<2;i++){const a=6.2831853*(t/3.2+i*.5);S.push([.48+.3*Math.cos(a),.8*Math.sin(a),.1,.05,a+1.5708]);}
  return S;
 }
 // the code-built fallback tank (M3.meshOf): ONE small mesh of lit shapes lying on the deck, in the caller's own glow material
 // (no new program, one draw), rewritten each frame from shapes(). d: {fx, x0, x1, y, hw}
 function kit(d,mats){
  const F=T[d.fx];if(!F||!mats||!mats.glow||mats.ghost||typeof THREE==='undefined')return null;
  const N=8,pos=new Float32Array(N*12),col=new Float32Array(N*12),ix=[],c=new THREE.Color(F.a);for(let i=0;i<N;i++){ix.push(i*4,i*4+2,i*4+1,i*4,i*4+3,i*4+2);for(let j=0;j<4;j++){col[i*12+j*3]=c.r;col[i*12+j*3+1]=c.g;col[i*12+j*3+2]=c.b;}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('color',new THREE.BufferAttribute(col,3));g.setIndex(ix);
  const m=new THREE.Mesh(g,mats.glow),L=d.x1-d.x0;m.frustumCulled=false;m.userData.liveFinish=d.fx;
  const lay=()=>{tick();const S=shapes(d.fx,clock.value);
   for(let i=0;i<N;i++){const s=S[i],o=i*12;if(!s){pos.fill(0,o,o+12);continue;}const cx=d.x0+Math.max(0,Math.min(1,s[0]))*L,cz=s[1]*d.hw,hx=s[2]*L,hz=s[3]*d.hw,cs=Math.cos(s[4]),sn=Math.sin(s[4]);
    [[-1,-1],[1,-1],[1,1],[-1,1]].forEach((q,j)=>{const x=q[0]*hx,z=q[1]*hz;pos[o+j*3]=Math.max(d.x0,Math.min(d.x1,cx+x*cs-z*sn));pos[o+j*3+1]=d.y;pos[o+j*3+2]=Math.max(-d.hw,Math.min(d.hw,cz+x*sn+z*cs));});}
   g.attributes.position.needsUpdate=true;};
  lay();m.onBeforeRender=lay;   // laid once now (a still picture renders one frame), then every frame
  return m;
 }
 // the 2D view (js/render.js drawTankPx): the same shapes inside the hull plate (the caller has clipped to it). r: the tank's radius
 function draw2d(ctx,r,fx){
  const F=T[fx];if(!F)return;tick();const S=shapes(fx,clock.value);ctx.fillStyle=F.a;ctx.globalAlpha=fx==='steam'||fx==='dust'?.5:.85;
  for(const s of S){ctx.save();ctx.translate((-1.05+2.17*s[0])*r,s[1]*.56*r);ctx.rotate(s[4]);ctx.fillRect(-s[2]*2.17*r,-s[3]*.56*r,s[2]*4.34*r,s[3]*1.12*r);ctx.restore();}
  ctx.globalAlpha=1;
 }
 return {T,WRAP,glsl,uniforms,tick,clock,shapes,kit,draw2d,of:fx=>T[fx]||null,low(U){if(U.uLive&&U.uLive.low)U.uLive.value.y=-U.uLive.low;},hold(t){fixed=t===undefined?null:t;}};
})();
