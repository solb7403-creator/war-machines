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
// The effect is thin, sparse light ON the painted armour of the Meshy tank, added inside the tank's own shader program
// (js/meshy3d.js): a few sparks, one rail chevron, two or three bolts, some wisps, a swirl of streaks, a hairline scan. It is
// masked to the paint (nothing on tracks, trim or glass), it fades out where the surface turns edge-on to the viewer (nothing
// on the outline) and it never fills an area with colour: it cannot hide, blur or grow the outline or read as a glow around
// the tank (critic round 1 failed the first build's broad washes as shield / burn / freeze look-alikes).
//  id: the pattern in the shader below; a: the light, b: its hot core; gain: strength on HIGH; low: strength on LOW (LOW also
//  drops each pattern's second layer); it matches the store card of the same fx (css/app.css .pfx-*).
const LiveFinish=(()=>{
 const T={
  embers:{id:1,a:'#ff7a2e',b:'#ffd58a',gain:1.5,low:1.15},   // Meteor Scorch: small sparks drifting up the scorched plates, most of them low on the hull
  rail:{id:2,a:'#39e6ff',b:'#e6ffff',gain:1.25,low:1},       // Maglev Runner: rails of light; a bright bar races them tail to nose
  arcs:{id:3,a:'#cdbcff',b:'#ffffff',gain:1.5,low:1.2},      // Arc Charge: a thin forked bolt snapping across a plate, here, then there. White-violet, not the pilot team's blue
  steam:{id:4,a:'#8ff5d2',b:'#e4fff6',gain:1.1,low:.85},     // Vent Breaker: vent slots breathing plumes that stream aft
  dust:{id:5,a:'#ffd9a0',b:'#fff1d6',gain:1.05,low:.8},      // Dust Devil: two bands of blown sand turning about the tank's middle (and the turret's)
  scan:{id:6,a:'#e23dff',b:'#ffd9ff',gain:1.35,low:1.05}};   // Laser Grid: a hairline sweeping the hull, a fine grid lighting up just behind it. Magenta-violet: the store card's red is the enemy team's colour in a match (Checkpoint 53, PROPOSAL)
 const WRAP=668.8;   // seconds: a whole number of rail (1.9 s), scan (2.2 s) and swirl / vent (3.2 s, 1.6 s) cycles, so the wrap never shows
 const clock={value:0},reduced=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 let fixed=null,rm=null,rmAt=-1e9;
 function tick(){if(fixed!==null){clock.value=fixed;return;}const now=Date.now();if(now-rmAt>2000){rmAt=now;rm=reduced();}clock.value=rm?1.24:(now%(WRAP*1000))/1000;}   // reduced motion: one still frame of the pattern, as the store card does
 // the uniforms of one Meshy mesh: P = its PAINTS entry (null: no paint). Always present, so every Meshy mesh shares one program.
 // uLive: id, gain, the part's tail x, 1 / its length. uLiveH: the height its light thins out at, half the spacing of its rails,
 // how much light reaches above that height, and whether the paint under a line takes its colour (the hull's does). The weapon carries the finish at 0.7 of the hull's strength: the paint itself colours the
 // hull only, and a turret lit as strongly as the hull read as an overlay on stock armour.
 function uniforms(U,asset,P){
  const F=P&&P.fx&&T[P.fx]||null,k=asset.info.kind,hull=k==='chassis',ok=F&&(hull||k==='weapon'||k==='moon'),v=asset.info.meta&&asset.info.meta.visual||{},part=hull?1:.7;
  let x0=-.55,x1=v.tip||1.9;if(hull){x0=v.x0!==undefined?v.x0:-(v.len||2.4)/2;x1=v.x1!==undefined?v.x1:(v.len||2.4)/2;}
  const A=new THREE.Color(ok?F.a:'#000000'),B=new THREE.Color(ok?F.b:'#000000');
  U.uLive={value:new THREE.Vector4(ok?F.id:0,ok?F.gain*part:0,x0,1/Math.max(.2,x1-x0)),low:ok?F.low*part:0};U.uLiveA={value:new THREE.Vector3(A.r,A.g,A.b)};U.uLiveB={value:new THREE.Vector3(B.r,B.g,B.b)};
  U.uLiveH={value:new THREE.Vector4(hull?v.deck||(v.h||.4)*1.5:(v.y||.25)*1.25,(hull?v.trackZ||.6:v.width||.4)*.5,hull?.35:0,hull?1:0)};U.uLiveT=clock;
 }
 // fragment shader: p = the surface point in the model's own space (x forward, y up), paint = the painted-armour mask.
 // Returns rgb: light added to the surface; a: how far the paint under a lit line takes the light's colour (a cyan line on a
 // white hull would otherwise not show). Every pattern is a set of thin lines or points with dark between them.
 const glsl=`uniform vec4 uLive;uniform vec3 uLiveA;uniform vec3 uLiveB;uniform vec4 uLiveH;uniform float uLiveT;varying vec3 vMeshyP;
 float lvH(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
 float lvN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(lvH(vec3(i,0.)),lvH(vec3(i+vec2(1.,0.),0.)),f.x),mix(lvH(vec3(i+vec2(0.,1.),0.)),lvH(vec3(i+vec2(1.,1.),0.)),f.x),f.y);}
 float lvJ(float x,float s){float i=floor(x);return mix(lvH(vec3(i,s,1.)),lvH(vec3(i+1.,s,1.)),fract(x));}
 float lvL(float d,float w){return smoothstep(w,w*.3,d)+.4*smoothstep(w*4.5,0.,d);}   // a line with a soft halo
 float lvTk=.55,lvGy=0.;   // how dark the tint under a shape is, and how far it is greyed (set by the pattern; read after meshyLive has run)
 vec3 meshyLvTint(){return mix(uLiveA,vec3(dot(uLiveA,vec3(.3333))),lvGy)*lvTk;}
 // a pale paint is brighter than white in the shader (the paint is a ratio over the dark factory colour), so a plain mix toward the
 // tint left it white: under a tinted shape the paint is first brought back into range
 vec3 meshyLvMix(vec3 d,float a){return mix(mix(d,min(d,vec3(1.)),smoothstep(0.,.25,a)),meshyLvTint(),a);}
 vec4 meshyLive(float paint){
  if(uLive.x<.5)return vec4(0.);
  vec3 p=vMeshyP;float t=uLiveT,lite=step(uLive.y,0.),u=(p.x-uLive.z)*uLive.w,v=0.,hot=0.,sh=0.,lt=1.;int id=int(uLive.x+.5);
  // facing: 1 where the surface looks at the viewer, 0 where it turns edge-on (the ratio of the pixel's footprint on the surface)
  vec3 gx=dFdx(p),gy=dFdy(p);float ea=dot(gx,gx),eb=dot(gx,gy),ec=dot(gy,gy),em=.5*(ea+ec),er=sqrt(max(0.,.25*(ea-ec)*(ea-ec)+eb*eb)),face=smoothstep(.14,.4,sqrt(max(0.,(em-er)/max(1e-12,em+er))));
  if(id==1){   // embers: small sparks drifting up and back, each with its own twinkle; most of them low on the hull, few on top
   vec3 c=vec3(p.x*10.,p.y*4.6,p.z*10.)+vec3(t*.55,-t*1.5,0.),ci=floor(c),cf=fract(c);float h=lvH(ci),on=step(mix(.66,.8,lite),h);
   vec2 o=cf.xz-(.3+.4*vec2(lvH(ci+1.7),lvH(ci+9.1)));float d=length(vec3(o.x,(cf.y-.5)*.42,o.y)),r=max(.15,fwidth(c.x)*1.3),k=min(1.,.22/r);
   float tw=.5+.5*sin(t*(2.2+3.*h)+h*40.),lw=uLiveH.z+(1.-uLiveH.z)*smoothstep(uLiveH.x*1.05,uLiveH.x*.35,p.y);
   v=on*smoothstep(r,r*.35,d)*tw*lw*k;hot=on*smoothstep(r*.5,0.,d)*tw*lw*k;
  }else if(id==2){   // rail: two rails of light on the deck and one along each side of the hull, each in a dark inlaid channel (so it reads on a white hull); every 1.9 s a bright bar races them from tail to nose, an afterglow behind it
   vec3 n=cross(gx,gy);float top=step(.55*length(n),abs(n.y)),lz=mix(abs(p.y-uLiveH.x*.5),abs(abs(p.z)-uLiveH.y),top),w=max(.016,max(fwidth(p.y),fwidth(p.z))*1.3),line=smoothstep(w,w*.35,lz),halo=smoothstep(w*4.5,0.,lz);
   float ph=fract(t/1.9),e=ph*ph*(3.-2.*ph),d=u-(-.25+1.6*e),head=exp(-d*d/.012),trail=step(d,0.)*exp(d/mix(.4,.2,lite));
   v=line*(.2+1.3*head+.75*trail)+halo*(.55*head+(1.-lite)*.22*trail);hot=line*head;sh=smoothstep(w*2.4,w*1.3,lz);
  }else if(id==3){   // arcs: one thin jagged bolt across a plate for a frame or two, a fork leaving it part way; then dark, then another somewhere else
   vec2 q=vec2(p.x*2.1+p.y*1.3,p.z*2.1-p.y*1.1),qi=floor(q),qf=fract(q);float fr=floor(t*8.),h=lvH(vec3(qi,fr)),h2=lvH(vec3(qi,fr-1.)),now=step(.85,h),on=max(now,step(.85,h2)*.45),s=mix(h2,h,now);
   float y0=.5+(lvJ(qf.x*7.+s*31.,s)-.5)*.6,w=max(.027,fwidth(q.y)*1.25),win=smoothstep(.04,.2,qf.x)*smoothstep(.96,.8,qf.x),y1=y0+(lvJ(qf.x*5.+s*17.,s+2.)-.5)*.5*smoothstep(.35,.9,qf.x);
   v=on*(lvL(abs(qf.y-y0),w)+(1.-lite)*.6*lvL(abs(qf.y-y1),w*.7)+now*.07)*win;hot=on*smoothstep(w*.7,0.,abs(qf.y-y0))*win;   // a faint flash of the plate the instant a bolt lands
  }else if(id==4){   // steam: four louvred vent slots in the deck, each at the head of a dark gunmetal exhaust bay inlaid in the armour (white vapour does not show on a pale hull without a dark ground). Vapour billows out of each slot and rolls aft across its bay, spilling over the edges; every 1.6 s a slot releases pressure (the two rows in turn): it flares white and a dense front of vapour runs the bay
   vec3 n=cross(gx,gy);float top=smoothstep(.4,.6,abs(n.y)/max(1e-9,length(n))),L=.36/uLive.w,pl=0.,sd=0.,lv=0.,ch=0.,fl=0.;
   for(int i=0;i<4;i++){float fi=float(i),sx=mod(fi,2.)*2.-1.,row=floor(fi*.5);vec2 c=vec2(uLive.z+(.31+.37*row)/uLive.w,sx*uLiveH.y*(1.7-.8*row));
    float s=(c.x-p.x)/L,dz=p.z-c.y,bt=fract(t/1.6+row*.5),burst=smoothstep(0.,.05,bt)*exp(-bt*4.5),hw=.06+.13*s+.04*burst,qz=dz+(lvN(vec2(s*3.-t*1.2+fi*5.,fi))-.5)*.1*s;
    float bil=.55*lvN(vec2(s*4.2-t*2.4+fi*3.,qz*9.+fi))+.45*lvN(vec2(s*9.-t*3.6,qz*17.-fi*2.)),fd=(s-bt*1.25)/.2,dens=clamp(.35+.9*smoothstep(.3,.7,bil)+1.4*exp(-fd*fd)*step(bt,.8),0.,1.5);
    float run=step(0.,s)*smoothstep(0.,.04,s)*smoothstep(1.,.55,s)*dens;pl=max(pl,run*smoothstep(1.,.25,abs(qz)/hw));sd=max(sd,(1.-lite)*run*smoothstep(1.,.25,abs(qz-.045)/hw));
    ch=max(ch,step(-.02,s)*smoothstep(1.,.93,s)*smoothstep(.115,.1,abs(dz)));
    float xl=p.x-c.x;float slat=step(0.,xl)*step(xl,.11)*step(abs(dz),.1)*smoothstep(.0085,.0045,abs(mod(xl,.022)-.011));lv=max(lv,slat);fl=max(fl,slat*burst);}
   float co=smoothstep(.3,.85,pl);v=top*(co*.35+lv*.2);hot=top*(co+fl*1.5);sh=top*max(max(lv,ch)*1.12,smoothstep(.1,.3,max(pl,sd))*(1.-co));lt=1.-.6*uLiveH.w;lvTk=.2;lvGy=.8;
  }else if(id==5){   // dust: a small whirlwind that wanders the deck (on the weapon it turns about the pivot). Two arms of blown sand wound about its eye, turning once every 3.2 s: a bright crest leading each, a long darker tail, and fine streamers of sand flowing round the eye inside them. On surfaces that face up only (down a side the arms read as drips); LOW: the hull only (a faint arm on the grey turret read as dirt)
   float a0=6.2831853*t/3.2,hw=uLiveH.w;vec2 q=p.xz-hw*vec2(uLive.z+(.5+.3*sin(a0))/uLive.w,uLiveH.y*.9*sin(2.*a0));float r=length(q),an=atan(q.y,q.x);
   float gn=lvN(p.xz*70.),sg=1.-fract((an-a0+r*3.2)/3.14159265+(lvN(p.xz*9.)-.5)*.16),env=smoothstep(1.2,.65,r)*smoothstep(.02,.12,r),band=smoothstep(.1,.24,sg)*smoothstep(.85,.3,sg)*env,crest=smoothstep(0.,.03,sg)*smoothstep(.16,.05,sg)*env;
   vec2 sp=vec2(r*21.,(an/6.2831853+.5)*6.-t*1.875),si=floor(sp),sf=fract(sp);sf=sf*sf*(3.-2.*sf);float y0=mod(si.y,6.),y1=mod(si.y+1.,6.);   // streamers: thin along r, long round the eye, flowing with it (the lattice closes on itself round the circle: no seam)
   float ln=mix(mix(lvH(vec3(si.x,y0,3.)),lvH(vec3(si.x+1.,y0,3.)),sf.x),mix(lvH(vec3(si.x,y1,3.)),lvH(vec3(si.x+1.,y1,3.)),sf.x),sf.y),fine=min(1.,.07/max(1e-6,fwidth(r)*21.)),li=mix(.5,smoothstep(.55,.8,ln),fine),dk=mix(.5,smoothstep(.5,.25,ln),fine);
   vec3 n=cross(gx,gy);float wp=smoothstep(.4,.6,abs(n.y)/max(1e-9,length(n)));
   v=wp*(crest*(.5+.5*li)+(1.-hw)*band*li*.6);hot=wp*crest*(.35+.5*li);sh=wp*band*(.9+.25*dk)*(.6+.55*gn);lt=1.-.35*hw;lvTk=.14;   // on the hull the tail is darker sand (light on a pale hull does not show), on the grey turret it is lighter
  }else{   // scan: a hairline sweeping the hull and back every 2.2 s; a fine grid shows faintly and lights up just behind the line
   float ph=6.2831853*t/2.2,d=u-(.06+.88*(.5-.5*cos(ph))),beh=max(0.,-d*sign(sin(ph)))+step(0.,d*sign(sin(ph)))*9.;
   vec3 fw=fwidth(p),dg=abs(fract(p*4.5+.5)-.5)/4.5;float fm=max(fw.x,max(fw.y,fw.z));vec3 on=smoothstep(.15,.4,fw/max(1e-9,fm));
   vec3 gw=max(vec3(.004),fw*1.1);float grid=max(on.x*smoothstep(gw.x,gw.x*.3,dg.x),max(on.y*smoothstep(gw.y,gw.y*.3,dg.y),on.z*smoothstep(gw.z,gw.z*.3,dg.z)))*min(1.,.03/max(1e-6,fm));   // far off, where a pixel is a fair part of a grid cell, the lines dim instead of filling in
   hot=lvL(abs(d),max(.004,fwidth(u)*1.1));v=hot+grid*((1.-lite)*.045+.6*exp(-beh/.09));
  }
  lvTk*=1.-.6*lite;   // LOW lights a pale hull to near white, so the same tint shows far less there: darker on LOW
  float k=paint*face;return vec4((uLiveA*v*lt+uLiveB*hot*.8)*k*abs(uLive.y),clamp(max(v,sh*.9),0.,1.)*mix(.92,.97,lite)*k*uLiveH.w);
 }
 `;
 // ---- the same six finishes where there is no Meshy shader: the code-built fallback tank and the 2D view ----
 const hh=(i,k)=>{const x=Math.sin(i*127.1+k*311.7)*43758.5453;return x-Math.floor(x);},ease=p=>p*p*(3-2*p);
 // up to eight small lit shapes for one finish at time t, in a unit frame: x 0 (tail) .. 1 (nose), z -1 .. 1 (side to side):
 // [x, z, half length, half width, turn]. One list drives both views, so they show the same motion as the shader.
 function shapes(fx,t){
  const S=[];
  if(fx==='rail'){const c=-.25+1.6*ease((t/1.9)%1);S.push([.5,-.5,.5,.012,0],[.5,.5,.5,.012,0]);if(c>0&&c<1)S.push([Math.max(0,c-.06),-.5,.08,.035,0],[Math.max(0,c-.06),.5,.08,.035,0]);}
  else if(fx==='scan')S.push([.06+.88*(.5-.5*Math.cos(6.2831853*t/2.2)),0,.008,1,0]);
  else if(fx==='embers')for(let i=0;i<6;i++){const l=(t*.5+hh(i,1))%1;S.push([.15+.75*hh(i,2)-l*.18,(hh(i,3)*2-1)*.8,.022*Math.sin(Math.PI*l),.022*Math.sin(Math.PI*l)*2.2,.785]);}
  else if(fx==='arcs'){const fr=Math.floor(t*8);for(let i=0;i<4;i++)if(hh(i,fr)>.7)S.push([.15+.7*hh(i+9,fr),(hh(i+5,fr)*2-1)*.7,.13,.04,hh(i+3,fr)*3.14]);}   // .04: a bolt is over a pixel thick on the 2D view's small tank
  else if(fx==='steam')for(let i=0;i<4;i++){const l=(t*.38+hh(i,1))%1,k=.1*Math.sin(Math.PI*l);S.push([.2+.6*hh(i,2)-l*.14,(hh(i,3)*2-1)*.7,k,.03,0]);}
  else if(fx==='dust')for(let i=0;i<4;i++){const a=6.2831853*(t/3.2+i*.25);S.push([.48+.26*Math.cos(a),.7*Math.sin(a),.09,.025,a+1.5708]);}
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
  const F=T[fx];if(!F)return;tick();const S=shapes(fx,clock.value);ctx.globalAlpha=fx==='steam'||fx==='dust'?.7:.9;
  // the 2D tank is a few dozen pixels long: a shape is drawn at least 1.3 px thick and 3 px long, with a bright core, or it would not show
  // and a small shape plays on the open deck ahead of the turret (the 2D turret disc and the core sockets cover the rest of the hull)
  for(const s of S){const hl=Math.max(1.5,s[2]*2.17*r*(s[2]<.3?.7:1)),hw=Math.max(.65,s[3]*.56*r*1.6);ctx.save();const sm=s[2]<.3&&s[3]<.5;ctx.translate((-1.05+2.17*(sm?.58+.38*s[0]:s[0]))*r,s[1]*(sm?.8:1)*.56*r);ctx.rotate(s[4]);ctx.fillStyle=F.a;ctx.fillRect(-hl,-hw,hl*2,hw*2);ctx.fillStyle=F.b;ctx.fillRect(-hl*.7,-hw*.4,hl*1.4,hw*.8);ctx.restore();}
  ctx.globalAlpha=1;
 }
 return {T,WRAP,glsl,uniforms,tick,clock,shapes,kit,draw2d,of:fx=>T[fx]||null,low(U){if(U.uLive&&U.uLive.low)U.uLive.value.y=-U.uLive.low;},hold(t){fixed=t===undefined?null:t;}};
})();
