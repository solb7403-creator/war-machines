/* LUNAR Conquest world kit — the PARASITE UNITS (Session 5E-2d2, owner Nov 21). The Parasites are greedy humans, not
 * aliens: every unit is a human-built machine, stolen and over-armoured out of greed. Dark scavenged steel under bolted-on
 * plundered plating that never matches (pale LDF ceramic, settler painted panels, hazard stripes), trophies of what they
 * took (other colonies' flags, loot crates, nets, sacks), gaudy gold trim. The infection is the only organic part: red
 * vein growth threading through seams, vents and cockpits (dead dark glass with a red glow behind it).
 *
 *   par-raider    "Scavenger"      stripped scout hull, an OVERSIZED engine, loot nets and cargo racks; low and long
 *   par-breacher  "Siphon"         stolen OXYGEN TANKS stacked on top, a long SIPHON LANCE out front; a siege mortar
 *   par-sentinel  "Hoard Fortress" a titan hull BURIED under plundered armour and loot, a big gaudy turret, a fat cannon
 *   par-command   "Warlord"        a RAISED COMMAND CUPOLA, an ANTENNA MAST, BANNERS of conquered colonies; a pulse projector
 *   par-swarm     "Grabber"        a little buggy: GRAB CLAWS in front, a LOOT SACK on the back (a pack animal, no turret)
 *   par-brute     "Wrecker"        a ram tank: a HUGE BATTERING RAM welded from wreckage fills the front third
 *   par-drone                      a stolen human quad-rotor with plundered parts and red growth (it flies: y 0 .. box height)
 *
 * Model space: metres, +y up, the ground at y = 0, the footprint centred on the origin, the FRONT FACING +z.
 * Every default model stands inside its slot box (js/conquest/slots.js): the game draws it at that size with no extra scale.
 * o.part  undefined = the whole unit (the gun at its pivot) | 'hull' = everything that does not turn | 'gun' = the turning
 *         gun in its OWN frame (pivot at the origin, the barrel toward +z). ConquestParUnits lists every pivot. The Grabber
 *         has no turret: its gun is a pintle stub on the cab roof. The drone's is a twin gun under the chin.
 * o.town  1 = the light town-raid model (one piece, big shapes, 2-3 glow accents, the same on HIGH and LOW, nothing in the
 *         detail batch): raider, sentinel, swarm, brute, drone. It is fitted to the town raid's own footprint, not to the
 *         slot box (width x height x length, standing on y = 0): raider 3.4 x 2.9 x 4.4 (156 triangles), sentinel
 *         5.2 x 4.6 x 6.8 (232), swarm 1.6 x 1.1 x 2.2 (250), brute 6.8 x 5.4 x 7.6 (256), drone 3.4 x 1 x 2.6 centred on
 *         y = 0 (116; the town view lifts it). ConquestParUnits.townSize lists them. (Counted Nov 28: before critic round
 *         2 they were 162, 228, 252, 282 and 116.)
 * o.cmd   'shield' | 'ambush' | 'artillery' | 'carrier' | 'plasma' = a GENERAL (raider, command, sentinel): a tall standard
 *         (a doctrine-colour banner under a glowing 3D emblem: a hex shield, crossed blades, a trio of shells, a winged
 *         drone, an orb in a cage), doctrine light rails on both flanks, painted shoulder plates and gun plates, more gold.
 *         The hull stays in the slot box; the standard rises up to 2.6 m above it (ConquestParUnits.standardTop). The
 *         Hoard Fortress carries its standard on the turret (the gun part), clear of the hoard.
 * o.seed  small variation of trophies and plate colours (silhouettes never change).
 * b.hi === false is LOW: the same silhouette and colour blocks, the small parts dropped. One material, vertex colours. */
(function(root){
'use strict';
const WK=root.ConquestWorldKit,TAU=Math.PI*2,HP=Math.PI/2,PI=Math.PI;

// ------------------------------------------------------------------ shared parts ---------------------------------------
let K,P,tint,mix;   // the kit and the Parasite palette of the model being built
function use(b){K=b.k;P=K.parUnitPal||(K.parUnitPal=Object.assign({},K.pal.par,K.pal.parUnit));tint=K.tint;mix=K.mix;}   // pal.par with the units' own mid values over it (worldkit.js pal.parUnit)
const hz=(s,k)=>WK.hash((s|0)*7919+(k|0)*104729+13),pick=(a,s)=>a[(((s|0)%a.length)+a.length)%a.length];
const lerp3=(a,c,t)=>[a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t,a[2]+(c[2]-a[2])*t];
// cheap box: BASE y, four sides and a top (10 triangles); o.top = top material, o.bot adds the underside
function cb(b,x,y,z,w,h,d,m,o){const x0=x-w/2,x1=x+w/2,z0=z-d/2,z1=z+d/2,y1=y+h,c=[x,y+h/2,z];
 b.quad([x0,y,z1],[x1,y,z1],[x1,y1,z1],[x0,y1,z1],m,c).quad([x0,y,z0],[x1,y,z0],[x1,y1,z0],[x0,y1,z0],m,c).quad([x0,y,z0],[x0,y,z1],[x0,y1,z1],[x0,y1,z0],m,c).quad([x1,y,z0],[x1,y,z1],[x1,y1,z1],[x1,y1,z0],m,c)
  .quad([x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1],(o&&o.top)||m,c);if(o&&o.bot)b.quad([x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1],m,c);return b;}
// armoured block: every edge bevelled on HIGH (the hero masses), a cheap box on LOW
const ab=(b,x,y,z,w,h,d,m,ch=.08)=>b.hi?b.bev(x,y,z,w,h,d,m,{ch}):cb(b,x,y,z,w,h,d,m);
// block with a chamfered top edge only (20 triangles): the edge highlight a camera above the unit sees
function blk(b,x,y,z,w,h,d,m,o={}){if(!b.hi)return cb(b,x,y,z,w,h,d,m,o);const ch=Math.min(o.ch??.06,w*.3,h*.45,d*.3),R=K.rect;
 return b.loft([{p:R(w,d,0,x,z),y},{p:R(w,d,0,x,z),y:y+h-ch},{p:R(w-2*ch,d-2*ch,0,x,z),y:y+h}],r=>r?(o.edge||tint(m,1.32,.014)):m,{topMat:o.top||tint(m,1.06),bot:!!o.bot});}
// faceted skin between 3D rings of one vertex count (c = a point inside), and a convex polygon fan
function skin(b,rings,m,c,o={}){const n=rings[0].length,mf=typeof m==='function'?m:()=>m,e=o.open?n-1:n;for(let r=0;r<rings.length-1;r++){const A=rings[r],B=rings[r+1];for(let i=0;i<e;i++){const j=(i+1)%n,mm=mf(r,i);if(mm)b.quad(A[i],A[j],B[j],B[i],mm,c);}}return b;}
function fan(b,R,m,c){let i=1;for(;i+2<R.length;i+=2)b.quad(R[0],R[i],R[i+1],R[i+2],m,c);if(i+1<R.length)b.tri(R[0],R[i],R[i+1],m,c);return b;}
// a convex side profile [[z,y]...] extruded along x; m = material or (edge index) => material (null skips the face)
function xpr(b,pf,x0,x1,m,o={}){const A=pf.map(p=>[x0,p[1],p[0]]),B=pf.map(p=>[x1,p[1],p[0]]);let cy=0,cz=0;for(const p of pf){cy+=p[1];cz+=p[0];}const c=[(x0+x1)/2,cy/pf.length,cz/pf.length],mf=typeof m==='function'?m:()=>m;
 skin(b,[A,B],(r,i)=>mf(i),c);if(o.capA!==false)fan(b,A,o.cap||mf(-1),c);if(o.capB!==false)fan(b,B,o.cap||mf(-1),c);return b;}
// a short cylinder along x (wheels, drums): faceted rim from x0 to x1, a face at x1, a hub on HIGH
function xwheel(b,x0,x1,y,z,r,n,m,hubM,o={}){const A=[],B=[],c=[x0-(x1-x0)*3,y,z],rot=o.rot||0;for(let i=0;i<n;i++){const a=i/n*TAU+rot,cs=Math.cos(a),sn=Math.sin(a);A.push([x0,y+cs*r,z+sn*r]);B.push([x1,y+cs*r,z+sn*r]);}
 if(!o.flat)skin(b,[A,B],tint(m,1.2,.01),c);fan(b,B,o.face||m,c);
 if(hubM&&b.hi){const H=[],xh=x1+(x1-x0)*.3,rh=r*(o.hub||.42);for(let i=0;i<6;i++){const a=i/6*TAU;H.push([xh,y+Math.cos(a)*rh,z+Math.sin(a)*rh]);}fan(b,H,hubM,c);}return b;}
// a caterpillar track at x = s * xc: an octagonal belt whose tread reads as alternating bars, a dark outer face, road wheels.
// wheels = [[z, y, r]...]; LOW keeps the belt and flat wheel discs.
function track(b,s,xc,w,z0,z1,H,o={}){const cf=o.cf??.5,hf=o.hf??.45,cr=o.cr??.4,hr=o.hr??.4,c=o.c??.1,xi=s*(xc-w/2),xo=s*(xc+w/2),ins=[s*xc,H/2,(z0+z1)/2],
  pf=[[z0+cr,0],[z1-cf,0],[z1,hf],[z1,H-c],[z1-c,H],[z0+c,H],[z0,H-c],[z0,hr]],tA=o.m||tint(P.ironD,.6),tB=tint(tA,1.55,.012),pitch=o.pitch||.32,lod=o.lod??(b.hi?2:1);
 for(let e=1;e<8;e++){const p=pf[e],q=pf[(e+1)%8],L=Math.hypot(q[0]-p[0],q[1]-p[1]),n=lod>1?Math.max(1,Math.round(L/pitch)):1;
  for(let k=0;k<n;k++){const t0=k/n,t1=(k+1)/n;b.quad([xi,p[1]+(q[1]-p[1])*t0,p[0]+(q[0]-p[0])*t0],[xo,p[1]+(q[1]-p[1])*t0,p[0]+(q[0]-p[0])*t0],[xo,p[1]+(q[1]-p[1])*t1,p[0]+(q[0]-p[0])*t1],[xi,p[1]+(q[1]-p[1])*t1,p[0]+(q[0]-p[0])*t1],lod>1?((k+e)%2?tA:tB):tint(tA,1.25),ins);}}
 fan(b,pf.map(p=>[xo,p[1],p[0]]),tint(tA,.75),ins);if(o.inner)fan(b,pf.map(p=>[xi,p[1],p[0]]),tint(tA,.75),ins);
 const wm=o.wheel||P.ironL,hub=o.hub||P.rust;(o.wheels||[]).forEach(([z,y,r],i)=>{if(lod<2&&(o.lowSkip||[]).includes(i))return;xwheel(b,xo,xo+s*(o.wt||.07),y,z,r,lod>1?8:6,i%2&&o.wheel2?o.wheel2:wm,hub,{flat:lod<2,rot:i*.4});});return b;}
// a bolted-on armour plate on the +z plane of the current frame: a raised face inside a lighter chamfer rim (10 triangles),
// corner bolts on HIGH. o.stripe = a painted band (a stolen marking), o.haz = hazard chevrons.
function plate(b,x,y,w,h,m,o={}){const t=o.t??.06,x0=x-w/2,x1=x+w/2,y1=y+h,ch=Math.min(o.ch??.05,w*.2,h*.2),e=o.edge||tint(m,1.34,.014),ins=[x,y+h/2,-1],
  A=[[x0,y,0],[x1,y,0],[x1,y1,0],[x0,y1,0]],B=[[x0+ch,y+ch,t],[x1-ch,y+ch,t],[x1-ch,y1-ch,t],[x0+ch,y1-ch,t]];
 b.quad(B[0],B[1],B[2],B[3],m,ins);for(let i=0;i<4;i++){const j=(i+1)%4;b.quad(A[i],A[j],B[j],B[i],i===0?tint(m,.62):e,ins);}
 // 5E-2d2 critic round 2 (weathering: "flat toy blocks beside a weathered Meshy model"): a dark crease round the plate where it
 // is bolted on (the joint holds the grime), and the plate's lower third a quarter darker
 if(o.joint!==0){const g=o.joint||.05;b.quad([x0-g,y-g,.004],[x1+g,y-g,.004],[x1+g,y1+g,.004],[x0-g,y1+g,.004],P.soot,ins);}
 const zf=t+.006;if(b.hi&&o.grime!==0)b.quad([x0+ch,y+ch,zf-.003],[x1-ch,y+ch,zf-.003],[x1-ch,y+ch+(h-2*ch)*.34,zf-.003],[x0+ch,y+ch+(h-2*ch)*.34,zf-.003],tint(m,.74),ins);
 if(o.haz){const n=o.haz,hw=(w-2*ch)/n;for(let k=0;k<n;k+=2){const xa=x0+ch+k*hw,sl=Math.min(hw*.9,(h-2*ch)*.7);b.quad([xa,y+ch,zf],[xa+hw,y+ch,zf],[Math.min(x1-ch,xa+hw+sl),y1-ch,zf],[Math.min(x1-ch,xa+sl),y1-ch,zf],P.hazardD,ins);}}
 if(o.stripe)b.quad([x0+ch,y+h*(o.sy??.56),zf],[x1-ch,y+h*(o.sy??.56),zf],[x1-ch,y+h*((o.sy??.56)+(o.sh??.2)),zf],[x0+ch,y+h*((o.sy??.56)+(o.sh??.2)),zf],o.stripe,ins);
 if(b.hi&&o.bolts!==0){const bm=o.bolt||P.weld,r=.035,d=ch+.07;b.detail(q=>{for(const [bx,by] of [[x0+d,y+d],[x1-d,y+d],[x1-d,y1-d],[x0+d,y1-d]])q.quad([bx-r,by-r,zf+.012],[bx+r,by-r,zf+.012],[bx+r,by+r,zf+.012],[bx-r,by+r,zf+.012],bm,ins);});}
 return b;}
// a louvred vent on the +z plane of the current frame: the red glow of the infection behind dark slats, in a frame
// 5E-2d2 critic round 2 (the HEART: "one big pulsing red heart per unit, where the infection lives"): the slats were half of
// the opening, so a vent read as a red-and-black grille; they are a third now and o.heart puts a hotter core behind them (both
// glows pulse: the solid shader's own pulse for a glowing vertex colour, no new program)
function vent(b,x,y,w,h,n,o={}){const ins=[x,y+h/2,-1],g=o.glow||P.red,fm=o.frame||P.ironD,f=o.f??.05,x0=x-w/2,x1=x+w/2,y1=y+h,sk=o.heart?.7:.62;
 b.quad([x0,y,.012],[x1,y,.012],[x1,y1,.012],[x0,y1,.012],g,ins);if(o.heart)b.quad([x0+w*.16,y+h*.2,.016],[x1-w*.16,y+h*.2,.016],[x1-w*.16,y1-h*.2,.016],[x0+w*.16,y1-h*.2,.016],P.redHot,ins);
 if(b.hi||o.low){const sh=h/n;for(let k=0;k<n;k++)b.quad([x0,y+sh*(k+sk),.05],[x1,y+sh*(k+sk),.05],[x1,y+sh*(k+1),.02],[x0,y+sh*(k+1),.02],fm,ins);}
 if(b.hi&&f){b.quad([x0-f,y-f,0],[x1+f,y-f,0],[x1+f,y,.06],[x0-f,y,.06],fm,ins).quad([x0-f,y1,.06],[x1+f,y1,.06],[x1+f,y1+f,0],[x0-f,y1+f,0],tint(fm,1.4,.01),ins).quad([x0-f,y-f,0],[x0,y-f,.06],[x0,y1+f,.06],[x0-f,y1+f,0],fm,ins).quad([x1,y-f,.06],[x1+f,y-f,0],[x1+f,y1+f,0],[x1,y1+f,.06],fm,ins);}
 return b;}
// the infection: a thick glowing ROOT creeping from a (where it breaks out: the unit's heart, a seam) to c over a surface
// whose normal is nr. Critic round 1 (Nov 25): hairline veins were one-pixel dashes at phone size. 5E-2d2 critic round 2
// ("red is only the ground pool and 2 px strokes; on LOW the veins vanish completely"): a root is a RAISED GLOWING STRIP at
// least 0.22 m wide on a tank (r .12: three CSS pixels at chase distance on a phone), it runs over TOP and upper side
// faces, where the chase camera looks, bends two or three times, tapers to half and throws a short branch at a bend.
// o.low = a TRUNK: it stays on LOW (two straight pieces, no branch), so LOW keeps fewer veins, never none.
// 5E-2d2 critic round 3 ("the veins read as straight orange strips on a red hull"): a root GROWS now. On HIGH a trunk runs
// a little over half the way with one bend, then FORKS two or three ways (by seed) into twigs that fan out, bend once and
// taper to a point, and throws one short twig off its first bend; the trunk and the first half of every twig carry a
// thin HOT CORE (the kit's hot red) over the red, on a bed of dark tissue wider than before (1.7 x), so it reads as a
// living thing lying on the plate. o.sp = how far the twigs may fan out to each side (a narrow fender), o.n 1 = a plain
// run that joins two roots (no fork). LOW keeps the trunk: two straight pieces, as before.
function vein(b,a,c,nr,o={}){if(!b.hi&&!o.low)return b;const hi=b.hi,amp=o.amp??.16,r=o.r??.12,sd=o.seed||1,m=o.m||P.red,d=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],L=Math.hypot(d[0],d[1],d[2])||1;
 let px=d[1]*nr[2]-d[2]*nr[1],py=d[2]*nr[0]-d[0]*nr[2],pz=d[0]*nr[1]-d[1]*nr[0];const pl=Math.hypot(px,py,pz)||1;px/=pl;py/=pl;pz/=pl;
 // the glowing strip rides on a bed of dark infected tissue (red on an oxide-red hull had nothing to stand against)
 const nl=Math.hypot(nr[0],nr[1],nr[2])||1,up=[nr[0]/nl,nr[1]/nl,nr[2]/nl],bed=o.bed===0?null:mix(P.strap,P.fleshD,1),lift=(p,k)=>[p[0]+up[0]*k,p[1]+up[1]*k,p[2]+up[2]*k],
  at=(t,off)=>[a[0]+d[0]*t+px*off,a[1]+d[1]*t+py*off,a[2]+d[2]*t+pz*off],bw=hi?1.7:1.5,
  seg=(p,q,r0,r1,n,cap,core)=>{if(bed)b.tube(p,q,r0*bw,bed,{n,r2:r1*bw,caps:cap});b.tube(lift(p,r0*.75),lift(q,r1*.75),r0,m,{n,r2:r1,caps:cap});if(core)b.tube(lift(p,r0*1.5),lift(q,r1*1.5),r0*.4,P.redHot,{n:3,r2:r1*.4,caps:cap});};
 if(!hi||o.n===1){const n=hi?4:3;if(o.n===1)seg(a,c,r,r*.8,n,true,hi);else{const mid=at(.5,(hz(sd,1)-.5)*2*amp);seg(a,mid,r,r*.78,n,false,0);seg(mid,c,r*.78,r*.55,n,true,0);}return b;}
 const nf=hz(sd,7)<.45?2:3,tf=.48+.1*hz(sd,3),o1=(hz(sd,1)-.5)*2*amp,k1=at(tf*.5,o1),F=at(tf,(hz(sd,2)-.5)*amp),sp=Math.min(.3*L,o.sp??.34);
 seg(a,k1,r,r*.88,4,false,1);seg(k1,F,r*.88,r*.74,4,false,1);
 for(let i=0;i<nf;i++){const u=(i/(nf-1)-.5)*2,w=sp*u*(.8+.4*hz(sd,10+i)),len=1-.2*Math.abs(u)*hz(sd,20+i),mid=at(tf+(1-tf)*.5*len,w*.7+(hz(sd,30+i)-.5)*amp*.5),tip=at(tf+(1-tf)*len,w);
  seg(F,mid,r*.62,r*.42,3,false,1);seg(mid,tip,r*.42,r*.08,3,true,0);}
 if(o.br!==0){const sg=hz(sd,40)<.5?-1:1,e=at(tf*.5+.2,o1+sg*Math.min(sp*1.1,L*.24));seg(k1,e,r*.5,r*.08,3,true,0);}
 return b;}
// a knot of infected tissue where the growth breaks out of a seam: two soft dark red lumps (never a shell, a spike or a crystal)
function knot(b,x,y,z,r,sd=1){if(!b.hi)return b;const a=hz(sd,1)*TAU;b.ball(x,y-r*.3,z,r*.85,mix(P.strap,P.flesh,1),true);b.ball(x+Math.cos(a)*r*.6,y-r*.2,z+Math.sin(a)*r*.6,r*.55,mix(P.strap,P.fleshL,1),true);return b;}
// a looted crate (stolen supply paint by seed), strapped down
function crate(b,x,y,z,w,h,d,ry=0,o={}){const m=o.m||P.crate;return b.at(x,y,z,ry,q=>{if(q.hi){cb(q,0,0,0,w,h*.8,d,m);cb(q,0,h*.8,0,w+.05,h*.2,d+.05,o.lid||P.crateD,{top:tint(o.lid||P.crateD,1.25)});if(o.strap!==0)cb(q,0,0,0,w*.16,h+.02,d+.08,o.strap||P.strap);if(o.mark)q.quad([-w*.3,h*.2,d/2+.01],[w*.3,h*.2,d/2+.01],[w*.3,h*.55,d/2+.01],[-w*.3,h*.55,d/2+.01],o.mark,[0,0,0]);}else cb(q,0,0,0,w,h,d,m,{top:o.lid||P.crateD});});}
// a loot sack: a slumped, tied bag
function sack(b,x,y,z,r,h,o={}){const m=o.m||P.sack,n=b.hi?6:4,C=K.circ,rot=o.rot||.3,lx=o.lx||0,lz=o.lz||0;
 b.loft([{p:C(r*.78,n,x,z,r*.78*(o.k||1),rot),y},{p:C(r,n,x+lx*.3,z+lz*.3,r*(o.k||1),rot),y:y+h*.3},{p:C(r*.8,n,x+lx*.7,z+lz*.7,r*.8*(o.k||1),rot),y:y+h*.68},{p:C(r*.28,n,x+lx,z+lz,r*.28,rot),y:y+h*.9}],(r2)=>r2===1?tint(m,1.12):m,{smooth:b.hi,topMat:tint(m,.8)});
 if(b.hi)b.loft([{p:C(r*.3,n,x+lx,z+lz,r*.3,rot),y:y+h*.9},{p:C(r*.42,n,x+lx,z+lz,r*.42,rot),y:y+h}],P.strap,{topMat:tint(m,.7)});return b;}
// a rope net thrown over a load: strands over a hump (w x h x d), both diagonals
function net(b,x,y,z,w,h,d,n=4,o={}){if(!b.hi)return b;const m=o.m||tint(P.sack,.82),r=o.r||.022,x0=x-w/2,x1=x+w/2,z0=z-d/2,z1=z+d/2;
 b.detail(q=>{for(let k=0;k<n;k++){const t=(k+.5)/n,t2=(k+1.2)/n;q.tube([x0,y,z0+d*t],[x+w*.05,y+h,z0+d*Math.min(1,t2-.2)],r,m,{n:3});q.tube([x+w*.05,y+h,z0+d*Math.min(1,t2-.2)],[x1,y,z0+d*Math.min(1,t2)],r,m,{n:3});
   q.tube([x0+w*t,y,z0],[x0+w*Math.max(0,t-.15),y+h,z+d*.05],r,m,{n:3});q.tube([x0+w*Math.max(0,t-.15),y+h,z+d*.05],[x0+w*Math.max(0,t-.3),y,z1],r,m,{n:3});}});return b;}
// a flag taken from a conquered colony, hanging on the +z plane of the current frame from its top edge (x, y = top centre):
// two-sided cloth with a sag, a marking band, a torn swallowtail. kind 0 = LDF (blue, pale band), else a settler colour.
function flag(b,x,y,w,h,kind,o={}){const m=kind===0?P.flagLDF:(o.m||pick(P.flagSet,kind)),m2=kind===0?P.flagLDF2:(o.m2||tint(P.sack,1.25)),sw=o.sway??.07,n=b.hi?3:1,tail=o.tail??.22,x0=x-w/2;
 const zAt=t=>Math.sin(t*PI*1.5+(o.ph||0))*sw*t,rows=[];for(let k=0;k<=n;k++){const t=k/n;rows.push([y-h*(1-tail)*t,zAt(t)]);}
 for(const side of [-1,1]){const ins=[x,y-h/2,-side*9];for(let k=0;k<n;k++){const [ya,za]=rows[k],[yb,zb]=rows[k+1];b.quad([x0,ya,za],[x0+w,ya,za],[x0+w,yb,zb],[x0,yb,zb],m,ins);}
  const [yl,zl]=rows[n],yt=y-h,zt=zAt(1.1);if(tail>0){b.tri([x0,yl,zl],[x0+w*.5,yl,zl],[x0+w*.12,yt,zt],m,ins);b.tri([x0+w*.5,yl,zl],[x0+w,yl,zl],[x0+w*.88,yt,zt],m,ins);}
  if(o.band!==0){const t0=o.b0??.22,t1=o.b1??.42,za=zAt(t0)+side*.012,zb=zAt(t1)+side*.012;b.quad([x0,y-h*(1-tail)*t0,za],[x0+w,y-h*(1-tail)*t0,za],[x0+w,y-h*(1-tail)*t1,zb],[x0,y-h*(1-tail)*t1,zb],m2,ins);}}
 return b;}
// an exhaust stack through points: a pipe with a flared lip and the red heat of the infection in its throat
function stack(b,pts,r,m,o={}){const n=b.hi?6:4;for(let i=1;i<pts.length;i++)b.tube(pts[i-1],pts[i],r,m,{n});const a=pts[pts.length-2],e=pts[pts.length-1],L=Math.hypot(e[0]-a[0],e[1]-a[1],e[2]-a[2])||1,d=[(e[0]-a[0])/L,(e[1]-a[1])/L,(e[2]-a[2])/L],at=k=>[e[0]+d[0]*k,e[1]+d[1]*k,e[2]+d[2]*k];
 if(b.hi)b.tube(at(-.12),at(.02),r*1.3,o.lip||tint(m,.6),{n});b.tube(at(-.01),at(.03),r*.92,o.glow||P.redHot,{n,caps:true});return b;}
// gold trim: a thin bar between two points (square section)
const trim=(b,a,c,r=.035,m)=>b.tube(a,c,r,m||P.gold,{n:4});
// a pole with a gold finial
function pole(b,a,c,r,m,fin=1){b.tube(a,c,r,m||P.ironD,{n:b.hi?5:3,r2:r*.75});if(fin&&b.hi)b.gem(c[0],c[1]+.06,c[2],.07,.11,.07,P.gold);return b;}

// frames: run fn on a flank (s = -1 left, +1 right; the plane's +z points outward), the stern, or lying on a deck
const side=(b,s,x,y,z,fn)=>b.at(s*x,y,z,s*HP,fn),stern=(b,x,y,z,fn)=>b.at(x,y,z,PI,fn),deck=(b,x,y,z,fn,ry=0)=>b.at(x,y,z,ry,fn,-HP);
// a disc facing along z (dir = +1 / -1): tank ends, bores, lenses
function zdisc(b,x,y,z,r,n,m,dir=1,rot=0){const R=[];for(let i=0;i<n;i++){const a=i/n*TAU+rot;R.push([x+Math.cos(a)*r,y+Math.sin(a)*r,z]);}return fan(b,R,m,[x,y,z-dir]);}
// a two-sided flat polygon (convex, [dx, dy] from x, y) in the x-y plane, or the z-y plane when across = 1
function poly2(b,pts,x,y,z,m,across){const R=pts.map(p=>across?[x,y+p[1],z+p[0]]:[x+p[0],y+p[1],z]);fan(b,R,m,across?[x-9,y,z]:[x,y,z-9]);fan(b,R,m,across?[x+9,y,z]:[x,y,z+9]);return b;}
// a stolen oxygen tank lying along z: domed ends. 5E-2d2 critic round 2: a DIRTY white (the ends and every other course a
// shade darker), held by two red-brown straps where the humans' two blue bands were; o.blue leaves ONE small blue band (the
// "stolen from the humans" tell); o.heart = the valve end is where the infection lives: the front dome and its port glow
// (pulsing), behind a dead valve wheel (a cross and a rim: a machine part, never an eye).
function otank(b,x,y,z0,z1,r,o={}){const n=b.hi?10:6,L=z1-z0,e=Math.min(r*.55,L*.18),w=o.m||P.tank,w2=tint(w,.86),bd=o.band||P.strapR,a=z0+e,c=z1-e,B=(c-a),T=(za,zb,ra,rb,m)=>b.tube([x,y,za],[x,y,zb],ra,m,{n,r2:rb});
 T(z0,a,r*.6,r,tint(w,.74));T(a,a+B*.14,r,r,w2);T(a+B*.14,a+B*.3,r*1.03,r*1.03,bd);
 if(o.blue){T(a+B*.3,a+B*.42,r,r,w);T(a+B*.42,a+B*.54,r*1.012,r*1.012,P.tankBand);T(a+B*.54,a+B*.7,r,r,w2);}else T(a+B*.3,a+B*.7,r,r,w);
 T(a+B*.7,a+B*.86,r*1.03,r*1.03,bd);T(a+B*.86,c,r,r,w2);T(c,z1,r,r*.6,o.heart?P.red:tint(w,.74));
 zdisc(b,x,y,z0,r*.6,n,tint(w,.6),-1);zdisc(b,x,y,z1,r*.6,n,o.heart?P.redHot:tint(w,.6),1);
 if(o.heart&&b.hi){const zw=z1+.07,rw=r*.5,m=P.ironD;for(const an of [.4,.4+HP]){const cs=Math.cos(an)*rw,sn=Math.sin(an)*rw;b.tube([x-cs,y-sn,zw],[x+cs,y+sn,zw],.045,m,{n:4});}b.tube([x,y,z1],[x,y,zw+.05],.09,m,{n:6,caps:true});
  for(let i=0;i<8;i++){const a0=i/8*TAU+.4,a1=(i+1)/8*TAU+.4;b.tube([x+Math.cos(a0)*rw,y+Math.sin(a0)*rw,zw],[x+Math.cos(a1)*rw,y+Math.sin(a1)*rw,zw],.04,m,{n:3});}}
 return b;}
// a girder: a rusted I-beam between two points (square tube with lighter flanges)
function girder(b,a,c,r,m){b.tube(a,c,r,m||P.rust,{n:4});if(b.hi){const up=r*.86;b.tube([a[0],a[1]+up,a[2]],[c[0],c[1]+up,c[2]],r*.45,tint(m||P.rust,1.35,.01),{n:4});}return b;}
// the dead glass of a cockpit: dark panes on the +z plane of the current frame with the red of the infection glowing behind the sill
function deadGlass(b,x,y,w,h,o={}){const ins=[x,y+h/2,-1],x0=x-w/2,x1=x+w/2;b.quad([x0,y,.01],[x1,y,.01],[x1,y+h,.01],[x0,y+h,.01],P.glassDead,ins);const gh=Math.min(h*.3,o.gh||.05);b.quad([x0,y,.02],[x1,y,.02],[x1,y+gh,.02],[x0,y+gh,.02],o.glow||P.red,ins);
 if(b.hi&&o.cracks!==0){const sd=o.seed||1;for(let k=0;k<(o.cracks||2);k++){const xa=x0+w*(.2+.6*hz(sd,k));b.tube([xa,y+gh,.03],[xa+(hz(sd,k+9)-.5)*w*.3,y+h*(.55+.4*hz(sd,k+5)),.03],.012+.008*hz(sd,k+3),P.redDim,{n:3,r2:.004});}}return b;}

// ---- 5E-2d2 critic round 2: what every unit carries now ----
// Red that survives shade and slopes ("in shade on a slope the pool is hidden and the units turn khaki"): a low glowing strip
// along the hull's lower edge, on the unit itself (it leans outward, so the camera above sees it). pts = the run [x, y, z]
// along the edge, h = its height, inside = a point it faces away from. Steady, never pulsing (the heart pulses).
function skirt(b,pts,h,inside,o={}){const m=o.m||P.redDim,ln=o.lean??.05;for(let i=1;i<pts.length;i++){const p=pts[i-1],q=pts[i],mx=(p[0]+q[0])/2-inside[0],mz=(p[2]+q[2])/2-inside[2],l=Math.hypot(mx,mz)||1,ox=mx/l*ln,oz=mz/l*ln;
  b.quad([p[0]+ox,p[1],p[2]+oz],[q[0]+ox,q[1],q[2]+oz],[q[0],q[1]+h,q[2]],[p[0],p[1]+h,p[2]],m,inside);}return b;}
// a scorch patch: soot burnt onto the +z plane of the current frame (an uneven six-sided blot, r across)
function scorch(b,x,y,r,sd=1,k=1){const R=[];for(let i=0;i<6;i++){const a=i/6*TAU+hz(sd,i)*.7,rr=r*(.55+.45*hz(sd,i+9));R.push([x+Math.cos(a)*rr,y+Math.sin(a)*rr*k,.012]);}return fan(b,R,P.soot,[x,y,-1]);}
// the trophy: ONE small scorched panel of a conquered colony's flag bolted on (critic round 2: the big clean blue-and-white
// stolen panels on the two biggest units read as human LDF machines; the conquered blue stays as a dirty, small trophy).
// On the +z plane of the current frame, x, y = its lower centre.
function trophy(b,x,y,w=.62,h=.44,sd=1){const ins=[x,y+h/2,-1],x0=x-w/2,x1=x+w/2,z=.03;b.quad([x0-.04,y-.04,.008],[x1+.04,y-.04,.008],[x1+.04,y+h+.04,.008],[x0-.04,y+h+.04,.008],P.soot,ins);
 b.quad([x0,y,z],[x1,y,z],[x1,y+h,z],[x0,y+h,z],P.flagLDF,ins);b.quad([x0,y+h*.52,z+.004],[x1,y+h*.52,z+.004],[x1,y+h*.74,z+.004],[x0,y+h*.74,z+.004],P.flagLDF2,ins);
 // burnt: soot eats one corner and a bite out of the top edge
 b.at(0,0,z-.004,0,q=>{scorch(q,x1-w*.14,y+h*.2,w*.3,sd);scorch(q,x0+w*.3,y+h*.92,w*.2,sd+3);});
 if(b.hi)b.detail(q=>{for(const [bx,by] of [[x0+.05,y+.05],[x1-.05,y+h-.05]])q.quad([bx-.03,by-.03,z+.014],[bx+.03,by-.03,z+.014],[bx+.03,by+.03,z+.014],[bx-.03,by+.03,z+.014],P.weld,ins);});return b;}

// ------------------------------------------------------------------ par-raider: the Scavenger ---------------------------
// 2.9 x 2.6 x 5.4. A scout hull stripped to its frame (bare roll cage, a fender torn off, exposed road wheels), low and long,
// in front of an engine far too big for it. 5E-2d2 critic round 2 ("the oversized engine is invisible and two front stacks
// read as claws"): the engine is a BLOCK ONE AND A HALF TIMES THE HULL'S HEIGHT at the rear now (its head 2.24 m against the
// cab's 1.44), wider than the cab, so it stands behind the low hull from the front three-quarter as well as from behind; the
// six swept stacks are gone (two short ones at the stern corners). The HEART is the engine: a glowing grille on its top
// (facing up), one on its stern (facing back), one each side and a slot on its front face over the cab roof. Loot under
// rope nets on rear panniers and a tail basket. Twin guns on a ring over the cab, their shield lower than the engine.
// 5E-2d2 critic round 3 ("the Scavenger reads as a generic small tank from the chase camera: the weakest of the six"),
// inside the same 2.9 x 2.6 x 5.4 slot box (the sim owns the hit box and the muzzle; the gun's pivot has not moved):
//  - the ENGINE BLOCK stands 40% above the turret line (its head 2.4 m; the guns' line is 1.74 m, their shield is lower
//    now and tops out at 1.8 m), with only a low scoop on it;
//  - TWO TALL EXHAUST STACKS, a truck's, stand at the engine's front corners outside its width (2.6 m, the box's full
//    height: 1.6 m of pipe over the fenders), a hot red throat in each and a red vent band round it that faces forward
//    and back, so the engine reads from the FRONT, where the chase camera stands, and from behind;
//  - the hull and its tracks end 1.1 m short of the box's stern and the LOOT RACK OVERHANGS behind them (26% of the
//    hull's length: a cantilevered frame on two struts, crates and sacks under a net, hanging over nothing).
const RAIDER_PIVOT=[0,1.44,.4],RE={z:-.95,y0:1.02,y1:1.7,y2:2.4},RST=-1.62;   // RE: the engine (centre z, the deck, the shoulder where its head flares out over the panniers, its top); RST: the hull's stern (the rack hangs out behind it, to -2.68)
function raiderHull(b,o){const sd=o.seed|0,hi=b.hi,hull=P.hull,hl=P.hullL,dk=P.hullD,st=P.iron,eng=P.ironL,H=P.hullSet,R=K.rect,{z:EZ,y0:E0,y1:E1,y2:E2}=RE;
 const W=[[-.98,.37,.34],[-.25,.37,.34],[.48,.37,.34],[1.22,.37,.34],[1.72,.6,.2],[-1.32,.57,.22]];
 for(const s of [-1,1])track(b,s,1.1,.56,RST,2.05,.9,{cf:.55,hf:.5,cr:.45,hr:.42,wheels:W,wt:.05,hub:s>0?P.goldD:P.rust,wheel2:P.scrap,lowSkip:[4,5]});
 // the tub and the long low hull: a shallow glacis running to a blunt nose (oxide red-brown: lit glacis, shaded flanks)
 cb(b,0,.26,.24,1.66,.4,3.6,P.ironD);
 xpr(b,[[RST+.04,.5],[2.3,.45],[2.62,.62],[2.55,.8],[1.35,1.02],[RST+.04,1.02]],-.86,.86,i=>i===0?null:i===3?hl:i===2?tint(hl,1.12,.01):i===4?hull:dk,{cap:dk});
 // the glacis: ONE pale plundered plate (the accent) and the trophy, a small scorched panel of a conquered colony's flag;
 // the hazard ram bar across the nose is the Scavenger's one hazard element
 b.at(0,.91,1.98,0,q=>{const e=sd%2?1:-1;plate(q,e*.34,-.44,.78,.8,pick(P.plateSet,sd),{t:.05});trophy(q,-e*.42,-.3,.56,.4,sd);if(hi)scorch(q,e*.5,.2,.3,sd+4);},-1.39);   // (.91: on the glacis; at .84 the old plate lay a centimetre under it and never showed)
 if(hi){b.at(0,.5,2.61,0,q=>plate(q,0,0,1.9,.24,P.hazard,{haz:8,t:.07,bolts:0,joint:0,grime:0}));for(const s of [-1,1])b.tube([s*.6,.62,2.5],[s*.6,.62,2.63],.05,P.ironD,{n:4});}else cb(b,0,.5,2.6,1.9,.24,.1,P.hazard);
 // fenders: the right one whole (a patch plate that never matched), the left front torn off; a patch plate on the right flank
 blk(b,1.1,.9,.215,.62,.06,3.63,pick(H,sd),{ch:.03});blk(b,-1.1,.9,-.88,.62,.06,1.44,P.scrap,{ch:.03});
 side(b,1,1.385,.42,.95,q=>plate(q,0,0,1.25,.46,pick(H,sd+2),{t:.04}));if(hi)side(b,-1,1.385,.84,.2,q=>q.quad([0,0,0],[.5,0,0],[.42,.1,.02],[0,.06,0],P.rust,[0,0,-1]));
 // the cab: a faceted pod, dead glass with the red glow behind it
 b.loft([{p:R(1.36,1.8,0,0,.5),y:1.02},{p:R(1.24,1.5,0,0,.42),y:1.3},{p:R(1.02,1.16,0,0,.38),y:1.44}],(r,i)=>r===1?hl:(i===1||i===3)?dk:hull,{topMat:P.ironD});
 b.at(0,1.045,1.385,0,q=>deadGlass(q,0,0,1.1,.24,{seed:sd+2,cracks:3}),-.26);
 if(hi)for(const s of [-1,1])b.at(s*.668,1.07,.5,s*HP,q=>deadGlass(q,0,0,1.0,.19,{seed:sd+s,cracks:1,gh:.035}),-.2);
 // the bare roll cage, run back into the engine
 for(const s of [-1,1]){const n=hi?5:3;b.tube([s*.82,1.02,1.62],[s*.74,1.56,.98],.045,st,{n});b.tube([s*.74,1.56,.98],[s*.74,1.56,-.5],.045,st,{n});if(hi)b.tube([s*.74,1.56,.3],[s*.8,1.02,.3],.035,st,{n:4});}
 // ---- the oversized engine: a block between the panniers, a head wider than the cab ----
 ab(b,0,E0,EZ,1.56,E1-E0,1.2,st,.07);
 b.loft([{p:R(1.6,1.24,.1,0,EZ),y:E1-.06},{p:R(2.14,1.34,.16,0,EZ),y:E1+.14},{p:R(2.14,1.34,.16,0,EZ),y:E2-.12},{p:R(1.9,1.1,.12,0,EZ),y:E2}],(r,i)=>r===0?P.ironD:r===2?tint(eng,1.25,.01):(i%2?tint(eng,.86):eng),{topMat:st});
 // the HEART: the grille on the engine's top (up), on its stern (back), on both sides, and a slot on its front face (over the cab roof and the guns)
 deck(b,0,E2+.006,EZ-.2,q=>vent(q,0,-.3,1.44,.6,3,{low:1,heart:1,frame:P.ironD,f:.06}));
 stern(b,0,E1+.14,EZ-.676,q=>vent(q,0,0,1.5,.44,3,{low:1,heart:1,frame:P.ironD}));
 for(const s of [-1,1])side(b,s,1.076,E1+.16,EZ,q=>vent(q,0,0,.9,.4,3,{low:1,frame:P.ironD}));
 b.at(0,E1+.2,EZ+.676,0,q=>vent(q,0,0,1.5,.42,2,{low:1,heart:1,frame:P.ironD}));
 // a low intake scoop (gold: the Scavenger is proud of this engine), its throat red hot
 xpr(b,[[EZ+.08,E2],[EZ+.44,E2],[EZ+.55,E2+.03],[EZ+.55,E2+.12],[EZ+.4,E2+.14],[EZ+.08,E2+.05]],-.36,.36,i=>i===2?P.redHot:i===3||i===4?P.gold:P.goldD,{cap:P.goldD});
 if(hi)for(const x of [-.13,.13])cb(b,x,E2+.03,EZ+.56,.05,.1,.04,P.ironD);
 // the two tall exhaust stacks (critic round 3): a truck's, at the engine's front corners, outside its width, from the
 // fenders to the top of the box; a heat sleeve low down, a red vent band high up (it faces every way: front and back),
 // a hot throat. One gold, one rust, the rust one a hand shorter: they never matched.
 for(const s of [-1,1]){const x=s*1.24,z=EZ+.45,top=s>0?2.55:2.44,m=s>0?P.goldD:P.rust,n=hi?6:4;
  stack(b,[[x,.96,z],[x,top,z]],.1,m);b.tube([x,top-.5,z],[x,top-.26,z],.118,P.red,{n});
  if(hi){b.tube([x,1.12,z],[x,1.72,z],.14,P.ironD,{n:6});for(const y of [top-.52,top-.38,top-.24])b.tube([x,y,z],[x,y+.035,z],.132,P.ironD,{n:6});b.tube([x,1.9,z],[s*1.06,1.96,z-.1],.03,st,{n:3});}}
 // the growth: roots out of the engine over the TOP faces (down the right fender, down the glacis, over the engine head)
 vein(b,[.98,.98,-.12],[1.14,.98,1.7],[0,1,0],{seed:sd+9,sp:.16,low:1});vein(b,[-.3,1.06,1.44],[-.62,.87,2.36],[0,1,.2],{seed:sd+5,r:.11,low:1});
 if(hi){knot(b,.62,E2+.02,EZ+.3,.14,sd);vein(b,[.6,E2+.02,EZ+.26],[1.0,E2-.06,EZ+.56],[0,1,0],{seed:sd+11,r:.08});vein(b,[-.74,E2+.02,EZ-.2],[-1.07,E1+.2,EZ+.3],[-1,.6,0],{seed:sd+13,r:.1});vein(b,[.3,1.46,.9],[.1,1.46,-.2],[0,1,0],{seed:sd+6,r:.08,amp:.1,sp:.2});}
 // red that survives shade: a glowing strip along the lower edge of both flanks and under the nose
 for(const s of [-1,1])skirt(b,[[s*1.4,.78,RST+.1],[s*1.4,.78,1.9]],.14,[0,.8,0],{lean:.04});skirt(b,[[-.8,.3,2.5],[.8,.3,2.5]],.14,[0,.4,0]);
 // ---- loot: a pannier on each fender beside the engine, and the rack that overhangs the stern, under rope nets ----
 for(const s of [-1,1]){const x=s*1.13;
  if(hi){for(const z of [-1.56,-.76]){b.tube([x-.28,.96,z],[x-.28,1.5,z],.03,st,{n:4});b.tube([x+.28,.96,z],[x+.28,1.42,z],.03,st,{n:4});}b.tube([x+.28,1.42,-1.56],[x+.28,1.42,-.76],.03,st,{n:4});b.tube([x+.28,1.2,-1.56],[x+.28,1.2,-.76],.025,st,{n:4});}
  crate(b,x,.96,-1.3,.5,.4,.46,s*.12,{m:s>0?P.crate:P.crateD,mark:s>0?P.gold:P.flagLDF2});sack(b,x,.96,-.92,.2,.46,{lx:s*.05,lz:.04,rot:s,m:s>0?P.sackL:P.sack});
  if(hi)net(b,x,.96,-1.16,.58,.6,.8,3);}
 // the rack (critic round 3): a deck cantilevered 1.06 m behind the tracks on two struts, a rail round it, loot piled on it
 blk(b,0,.86,-2.14,2.3,.07,1.04,P.scrap,{ch:.03,bot:1});
 for(const s of [-1,1])b.tube([s*.8,.44,RST+.02],[s*.98,.86,-2.58],.055,st,{n:hi?5:3});
 if(hi){for(const s of [-1,1]){for(const z of [-1.7,-2.62])b.tube([s*1.11,.92,z],[s*1.11,1.38,z],.03,st,{n:4});b.tube([s*1.11,1.38,-1.7],[s*1.11,1.38,-2.62],.03,st,{n:4});}b.tube([-1.11,1.38,-2.62],[1.11,1.38,-2.62],.03,st,{n:4});b.tube([-1.11,1.14,-2.62],[1.11,1.14,-2.62],.025,st,{n:4});
  crate(b,-.5,.93,-2.16,.84,.5,.7,.08,{mark:P.gold});crate(b,-.44,1.43,-2.2,.5,.3,.44,-.3,{m:P.crateD,lid:P.gold,strap:P.gold});sack(b,.52,.93,-2.12,.32,.72,{rot:1,lz:-.04,m:P.sackL});b.cyl(.06,.93,-2.42,.19,.5,P.rust,{n:7,topMat:P.ironD});
  net(b,0,.93,-2.16,2.0,.82,.92,4);}
 else{cb(b,-.5,.93,-2.16,.84,.6,.7,P.crate,{top:P.crateD});cb(b,.52,.93,-2.14,.56,.56,.6,P.sackL);}
}
function raiderGun(b,o){const sd=o.seed|0,hi=b.hi,n=hi?10:6,D=doc(o);
 b.cyl(0,0,0,.44,.1,P.ironD,{n,topMat:P.iron});if(hi)b.cyl(0,.1,0,.36,.05,P.gold,{n});
 blk(b,0,.1,.02,.46,.3,.62,P.hullD,{ch:.05});
 // the gun shield: two mismatched plates either side of the cradle; critic round 3: lower still (it tops out at 1.84 m), so the engine stands 40% above the turret line
 for(const s of [-1,1])b.at(s*.4,.08,.36,s*.16,q=>D?plate(q,0,0,.42,.32,D.paint,{t:.05,edge:P.gold,stripe:P.gold,sy:.42,sh:.14,bolt:P.gold,joint:.03,grime:0}):plate(q,0,0,.42,.32,s>0?pick(P.hullSet,sd+1):P.ironL,{t:.05,joint:.03}));
 for(const s of [-1,1]){const x=s*.19,y=.3;b.tube([x,y,.2],[x,y,1.0],.085,P.ironD,{n:hi?7:4});b.tube([x,y,1.0],[x,y,1.66],.052,P.ironL,{n:hi?6:4});b.tube([x,y,1.56],[x,y,1.74],.085,P.ironD,{n:hi?6:4,caps:true});
  if(hi){b.tube([x,y,1.0],[x,y,1.04],.1,P.gold,{n:7});b.tube([x,y,.2],[x,y,.24],.1,P.gold,{n:7});zdisc(b,x,y,1.745,.05,6,P.redLow);}}
 // ammo drums, a red-lit sight
 if(hi){for(const s of [-1,1])xwheel(b,s*.24,s*.44,.22,-.08,.17,8,P.scrap,P.gold);cb(b,0,.4,.1,.12,.06,.26,P.ironD);b.quad([-.05,.405,.235],[.05,.405,.235],[.05,.45,.235],[-.05,.45,.235],P.red,[0,.43,0]);}
}
// the town raider (one piece; 190 triangles: critic round 3 added the two stacks and the rack, it had 156): the same hull,
// the tall engine whose whole top glows (the town raid is watched from above) between two tall stacks with red tops, the
// pale glacis plate, the red strip along both flanks, the loot rack hanging out behind the tracks
function raiderTown(b,o){const {z:EZ,y2:E2}=RE;
 for(const s of [-1,1])track(b,s,1.1,.56,RST,2.05,.9,{cf:.55,hf:.5,cr:.45,hr:.42,lod:0});
 xpr(b,[[RST+.04,.5],[2.3,.45],[2.62,.7],[1.35,1.02],[RST+.04,1.02]],-.86,.86,i=>i===0?null:i===2?P.hullL:P.hull,{cap:P.hullD});
 b.quad([-.2,.76,2.42],[.62,.76,2.42],[.62,.985,1.56],[-.2,.985,1.56],P.plateMil,[0,-2,0]);
 b.loft([{p:K.rect(1.3,1.7,0,0,.5),y:1.02},{p:K.rect(1.02,1.16,0,0,.38),y:1.44}],(r,i)=>i===2?P.glassDead:P.hull,{topMat:P.ironD});b.quad([-.6,1.03,1.365],[.6,1.03,1.365],[.56,1.2,1.21],[-.56,1.2,1.21],P.red,[0,1,0]);
 cb(b,0,1.02,EZ,2.0,E2-1.02,1.3,P.ironL,{top:P.red});
 for(const s of [-1,1]){b.quad([s*1.005,1.7,EZ-.5],[s*1.005,1.7,EZ+.5],[s*1.005,2.24,EZ+.5],[s*1.005,2.24,EZ-.5],P.red,[0,1.8,EZ]);b.quad([s*1.44,.72,RST+.1],[s*1.44,.72,1.9],[s*1.4,.9,1.9],[s*1.4,.9,RST+.1],P.redDim,[0,.8,0]);
  cb(b,s*1.13,.94,-1.14,.56,.5,.84,s>0?P.crate:P.sackL);b.tube([s*.19,1.74,.5],[s*.19,1.74,2.1],.08,P.ironD,{n:3});
  b.tube([s*1.24,.96,EZ+.45],[s*1.24,2.14,EZ+.45],.11,s>0?P.goldD:P.rust,{n:3});b.tube([s*1.24,2.14,EZ+.45],[s*1.24,2.58,EZ+.45],.13,P.red,{n:3});}
 b.quad([-.8,1.6,EZ-.655],[.8,1.6,EZ-.655],[.8,2.26,EZ-.655],[-.8,2.26,EZ-.655],P.red,[0,1.8,EZ]);b.quad([-.8,1.86,EZ+.655],[.8,1.86,EZ+.655],[.8,2.3,EZ+.655],[-.8,2.3,EZ+.655],P.red,[0,1.8,EZ]);
 cb(b,0,E2,EZ+.3,.72,.14,.44,P.goldD,{top:P.gold});cb(b,0,1.44,.42,.7,.4,.6,P.hullD);
 cb(b,0,.86,-2.14,2.2,.1,1.04,P.scrap,{bot:1});cb(b,-.2,.96,-2.16,1.4,.62,.72,P.crate,{top:P.sackL});
}

// ------------------------------------------------------------------ par-breacher: the Siphon ----------------------------
// 4 x 4.3 x 6.2. A mid hull pushed to the back of its footprint by what it carries: three stolen OXYGEN TANKS stacked
// two-and-one under a gantry, and a long SIPHON LANCE on the nose (a hazard-striped ram housing, a hydraulic shaft, a pale
// hardened point) fed by a hose from the tanks. The turning part is a short siege mortar.
// 5E-2d2 critic round 2 (its shape is at the bar; the repaint): the tanks stay the stolen white oxygen tanks, but DIRTY and
// strapped down with red-brown straps, the roots of the infection creeping over them, and the hoses are infected red-brown
// with glowing joints instead of the humans' clean blue; ONE small blue band survives on the top tank ("stolen from the
// humans"). The HEART is the top tank's valve end (a glowing port behind a dead valve wheel) and the lance's coupling.
const BREACHER_PIVOT=[0,1.62,-.3];
function breacherHull(b,o){const sd=o.seed|0,hi=b.hi,hull=P.hull,hl=P.hullL,dk=P.hullD,st=P.iron,H=P.hullSet;
 const W=[[-2.3,.4,.37],[-1.52,.4,.37],[-.74,.4,.37],[.04,.4,.37],[.46,.74,.22],[-2.72,.7,.24]];
 for(const s of [-1,1])track(b,s,1.52,.8,-3.0,.75,1.15,{cf:.55,hf:.6,cr:.5,hr:.52,wheels:W,wt:.05,lowSkip:[4,5],hub:s>0?P.rust:P.goldD});
 cb(b,0,.3,-1.15,2.3,.5,3.5,P.ironD);
 xpr(b,[[-3.0,.62],[.5,.55],[.92,.85],[.86,1.18],[.3,1.62],[-3.0,1.62]],-1.18,1.18,i=>i===0?null:i===3?hl:i===2?tint(hl,1.12,.01):i===4?hull:dk,{cap:dk});
 // sponsons over the tracks, and three patch skirts a side that never matched (one pale plundered plate among them)
 blk(b,1.52,1.15,-1.15,.84,.2,3.7,pick(H,sd+1),{ch:.04});blk(b,-1.52,1.15,-1.15,.84,.2,3.7,pick(H,sd+3),{ch:.04});
 const SK=[[-2.3,1.3,.62],[-1.05,1.16,.5],[.1,1.06,.56]],MR=[pick(H,sd),pick(P.plateSet,sd),pick(H,sd+2)],ML=[pick(H,sd+3),P.ironL,pick(H,sd+1)];
 for(const s of [-1,1])SK.forEach(([z,w,h],k)=>side(b,s,1.925,1.2-h,z,q=>{plate(q,0,0,w,h,(s>0?MR:ML)[k],{t:.05});if(hi&&k===(s>0?2:0))scorch(q,w*.2,h*.55,.26,sd+k);}));
 // the driver's visor on the glacis: dead glass, the red behind it
 b.at(0,1.26,.78,0,q=>deadGlass(q,0,0,1.5,.26,{seed:sd+1,cracks:3}),-.905);
 if(hi)b.at(0,1.47,.52,0,q=>plate(q,0,0,1.7,.2,pick(H,sd+2),{t:.07,grime:0}),-.905);
 // the stern: a louvred engine vent glowing red, two stacks
 stern(b,0,.82,-3.01,q=>vent(q,0,0,1.9,.6,5,{low:1,frame:P.ironD}));
 for(const s of [-1,1])stack(b,[[s*.98,1.62,-2.8],[s*1.02,2.2,-2.84],[s*1.1,2.62,-2.92]],.1,s>0?P.goldD:P.rust);
 // ---- the stolen oxygen: three tanks in a cradle under a gantry ----
 const TZ0=-2.85,TZ1=-1.1,TR=.56,TY=2.32,TY2=3.29;
 for(const z of [-2.45,-1.5])cb(b,0,1.62,z,2.56,.2,.26,P.ironD);
 for(const s of [-1,1])otank(b,s*.6,TY,TZ0,TZ1,TR,{m:s>0?P.tank:tint(P.tank,.88)});otank(b,0,TY2,TZ0,TZ1,TR,{blue:1,heart:1});
 for(const z of [-2.45,-1.5]){const n=hi?5:3;for(const s of [-1,1]){b.tube([s*1.26,1.62,z],[s*1.26,2.95,z],.055,st,{n});b.tube([s*1.26,2.95,z],[s*.42,3.98,z],.055,st,{n});}b.tube([-.42,3.98,z],[.42,3.98,z],.055,st,{n});}
 b.tube([0,3.98,-2.45],[0,3.98,-1.5],.06,st,{n:4});
 blk(b,0,3.9,-1.98,.46,.2,.46,P.ironD,{ch:.05});if(hi){b.tube([0,4.1,-1.98],[0,4.2,-1.98],.035,P.ironL,{n:4});b.cyl(0,4.19,-1.98,.2,.045,P.gold,{n:6,bot:true});}
 // the hose is infected: red-brown, its joints glowing; from the top tank's valve, down the right flank, to the lance
 const hose=mix(P.strap,P.fleshL,1),HP_=[[.3,TY2-.1,-1.02],[.5,3.0,-.82],[.98,2.3,-.74],[1.07,1.74,-.6],[1.07,1.72,.1],[.9,1.56,.5],[.42,1.62,.9],[.2,1.44,1.36]];
 if(hi)b.pipe(HP_,.085,hose,{n:6,joint:P.red});else for(let i=1;i<HP_.length;i++)b.tube(HP_[i-1],HP_[i],.09,hose,{n:3});
 if(hi)for(const s of [-1,1]){b.tube([s*.6,TY,TZ1],[s*.6,TY,TZ1+.12],.11,P.goldD,{n:6,caps:true});b.tube([s*.6,TY,TZ1+.08],[s*.3,TY+.6,TZ1+.12],.05,hose,{n:4});}
 // the infection has found the oxygen: thick roots out of the valve over the white tanks, and along both sponsons
 vein(b,[.12,3.87,-1.3],[.44,3.66,-2.7],[.4,.9,0],{seed:sd+7,sp:.22,low:1});vein(b,[-.3,3.78,-1.2],[-.95,2.76,-1.5],[-.8,.5,0],{seed:sd+9,r:.11,sp:.24,low:1});
 vein(b,[-1.5,1.37,-1.2],[-1.62,1.37,.5],[0,1,0],{seed:sd+4,r:.11,sp:.2,low:1});
 if(hi){knot(b,.1,3.87,-1.2,.14,sd+2);vein(b,[1.0,2.76,-1.4],[1.14,2.2,-2.7],[1,.2,0],{seed:sd+10,r:.1,sp:.2});vein(b,[1.5,1.37,-1.1],[1.42,1.37,.55],[0,1,0],{seed:sd+5,r:.1,sp:.2});vein(b,[-.3,1.36,.68],[-.9,1.64,.1],[0,1,0],{seed:sd+6,r:.09,sp:.2});}
 // ---- the siphon lance: a ram housing on the nose (its hazard sides are the Siphon's one hazard element), the trophy on its roof ----
 // 5E-2d2 critic round 3 ("the spike about a quarter longer, with a bright tip"): the lance ends where it did (3.09 m: the
 // slot box's nose), so the housing stands 0.38 m further back on the glacis and its fat barrel is a short collar: 1.89 m of
 // lance stands out ahead of the housing (it was 1.51), the last 0.3 m of the pale point a glowing HOT TIP.
 const LY=1.08,LZ=.78;ab(b,0,.62,LZ,1.3,.86,.84,dk,.09);
 for(const s of [-1,1])side(b,s,.655,.7,LZ,q=>plate(q,0,0,.72,.66,P.hazard,{haz:5,t:.04,grime:0}));
 deck(b,0,1.485,LZ,q=>trophy(q,sd%2?.16:-.16,-.26,.72,.5,sd));
 // the collar, the shaft, the COUPLING where it feeds (the siphon core: it glows), the pale hardened point, the hot tip
 const n=hi?8:5;b.tube([0,LY,LZ+.4],[0,LY,LZ+.72],.39,P.ironD,{n,caps:true});b.tube([0,LY,LZ+.68],[0,LY,2.06],.22,st,{n});b.tube([0,LY,2.04],[0,LY,2.3],.32,P.red,{n,caps:true});
 b.tube([0,LY,2.28],[0,LY,2.48],.2,P.plateMil,{n:6});b.tube([0,LY,2.48],[0,LY,2.82],.2,tint(P.plateMil,1.2,.02),{n:6,r2:.1});b.tube([0,LY,2.8],[0,LY,3.09],.105,P.redHot,{n:6,r2:.015});
 if(hi){b.tube([0,LY,LZ+.7],[0,LY,LZ+.77],.41,P.goldD,{n});for(const z of [2.02,2.28])b.tube([0,LY,z],[0,LY,z+.05],.35,P.gold,{n});b.tube([0,LY,2.4],[0,LY,2.44],.22,P.ironD,{n:6});b.tube([0,LY,2.78],[0,LY,2.82],.125,P.gold,{n:6});
  for(const s of [-1,1]){b.tube([s*.78,1.0,.6],[s*.46,1.06,1.56],.07,st,{n:5});b.tube([s*.46,1.06,1.56],[s*.28,LY,2.06],.045,P.goldD,{n:5});}}
 // red that survives shade: a glowing strip under the skirts of both flanks, under the lance housing and across the stern
 for(const s of [-1,1])skirt(b,[[s*1.985,.56,-2.95],[s*1.985,.56,.7]],.14,[0,.6,-1.1],{lean:.03});skirt(b,[[-.6,.46,LZ+.43],[.6,.46,LZ+.43]],.14,[0,.5,0]);skirt(b,[[-1.1,.5,-3.02],[1.1,.5,-3.02]],.14,[0,.6,0]);
 // ---- loot: stolen oxygen bottles on the left, a crate and a sack on the right, a conquered colony's flag on a pole ----
 for(let k=0;k<3;k++){const z=-2.5+k*.4;b.cyl(-1.56,1.35,z,.16,.62,P.tank,{n:hi?7:4,band:r=>P.tank,topMat:P.goldD});if(hi)b.cyl(-1.56,1.6,z,.166,.12,P.strapR,{n:7,top:false});}
 if(hi){b.tube([-1.9,1.35,-2.7],[-1.9,1.75,-2.7],.025,st,{n:3});b.tube([-1.9,1.35,-1.5],[-1.9,1.75,-1.5],.025,st,{n:3});b.tube([-1.9,1.75,-2.7],[-1.9,1.75,-1.5],.025,st,{n:3});}
 crate(b,1.56,1.35,-2.3,.62,.44,.7,.1,{mark:P.flagLDF2,m:sd%2?P.crate:P.crateD});sack(b,1.5,1.35,-1.6,.27,.5,{rot:.8,lz:-.05});
 pole(b,[-1.2,1.62,-2.92],[-1.2,4.1,-2.92],.035,st);b.at(-1.2,4.02,-2.92,0,q=>flag(q,-.41,0,.76,.66,pick([1,3,4],sd),{tail:.28}));
}
function breacherGun(b,o){const sd=o.seed|0,hi=b.hi,n=hi?10:6,dk=P.iron;
 b.cyl(0,0,0,.62,.14,P.ironD,{n,topMat:dk});b.cyl(0,.14,0,.52,.3,pick(P.hullSet,sd+1),{n,r2:.46,topMat:dk});if(hi)b.cyl(0,.12,0,.55,.07,P.goldD,{n,top:false});
 for(const s of [-1,1])xpr(b,[[-.34,.44],[.36,.44],[.22,.84],[-.12,.84]],s*.3,s*.4,P.ironL);
 const e=[0,.87,.5],d=[0,.6,.8],at=k=>[0,e[1]+d[1]*k,e[2]+d[2]*k];
 b.tube([0,.42,-.1],e,.27,P.ironD,{n});b.tube(at(-.2),at(.02),.32,P.gold,{n,caps:true});b.tube(at(.01),at(.03),.23,P.weld,{n:hi?8:5,caps:true});
 blk(b,0,.44,-.32,.5,.3,.34,dk,{ch:.05});
 if(hi){b.tube(at(-.5),at(-.42),.3,P.goldD,{n});for(const x of [-.17,0,.17]){b.cyl(x,.74,-.34,.07,.15,P.rust,{n:6,top:false});b.cyl(x,.89,-.34,.07,.09,P.gold,{n:6,r2:.035});}}
}

// ------------------------------------------------------------------ par-sentinel: the Hoard Fortress --------------------
// 5.6 x 6 x 8.6 (critic round 1: it was a low mound, shorter than the Warlord and narrower than the Wrecker; the owner's words:
// "a titan hull buried under layers of plundered armour, crates and trophies, with a big gaudy turret; tall, wide,
// top-heavy"). A titan hull under three patch skirts a side, and on it a SLAB-SIDED TURRET far too big for it: under-cut
// at the ring, then straight walls wider than the tracks (5.3 m against 4.64) with bolted-on slabs of other people's armour,
// a gold parapet, and a LONG FAT GOLD CANNON that reaches well past the nose. Nothing on the HULL stands higher than the
// turret's under-cut (the turret turns over it).
// 5E-2d2 critic round 2 ("Hoard Fortress and Wrecker from the front both read tan box, gold-ringed gun, red slat grille"):
// THE HOARD on the roof is taller and broken in outline. The slot box is 6 m and stays 6 m (slots.js is not this model's
// to change; the first repaint stood 6.59 m and failed conquest-style.mjs), so the height comes from the turret: its roof
// is 0.38 m lower (4.34 m over the ground, the mantlet 0.2 m shorter) and the pile stands 1.64 m over it (it stood 1.34),
// to 5.98 m, with a second tier on the left (the fat sack on a crate): a big crate, a gold-lidded one askew on it and a sack on that at the right rear, a fat
// sack, a drum and a stolen oxygen bottle stepping down to the left, a second stack at the right front, and a conquered
// colony's banner on a pole over the left rear corner. The gaudy gold cannon stays its own. The HEART is the turret ring
// (a glowing band under the turret) and ONE large vent on the turret's left cheek.
const SENTINEL_PIVOT=[0,2.0,-.25];
function sentinelHull(b,o){const sd=o.seed|0,hi=b.hi,hull=P.hull,hl=P.hullL,dk=P.hullD,H=P.hullSet,S=P.plateSet;
 const W=[[-1.8,.47,.45],[-.75,.47,.45],[.3,.47,.45],[1.35,.47,.45],[2.18,.86,.3],[-2.38,.82,.3]];
 for(const s of [-1,1])track(b,s,1.82,1.0,-2.8,2.72,1.3,{cf:.7,hf:.72,cr:.55,hr:.62,wheels:W,wt:.05,lowSkip:[4,5],hub:s>0?P.goldD:P.rust});
 cb(b,0,.34,-.05,2.7,.5,4.9,P.ironD);
 xpr(b,[[-2.8,.65],[2.3,.6],[2.82,1.0],[2.76,1.45],[1.95,2.0],[-2.8,2.0]],-1.34,1.34,i=>i===0?null:i===3?hl:i===2?tint(hl,1.1,.01):i===4?hull:dk,{cap:dk});
 blk(b,1.83,1.3,-.05,1.0,.45,5.45,pick(H,sd+2),{ch:.05});blk(b,-1.83,1.3,-.05,1.0,.45,5.45,pick(H,sd),{ch:.05});
 // buried in plunder: three big skirt slabs a side, none alike (ONE of the six is pale plundered ceramic, one bare steel)
 const SZ=[-1.86,0,1.84],SY=[.7,.62,.74],MR=[pick(H,sd+1),pick(S,sd),pick(H,sd+3)],ML=[P.ironL,pick(H,sd+2),pick(H,sd)];
 for(const s of [-1,1])SZ.forEach((z,k)=>side(b,s,2.325,SY[k],z,q=>{plate(q,0,0,1.74,1.78-SY[k],(s>0?MR:ML)[k],{t:.06});if(hi&&k===(s>0?0:2))scorch(q,.3,.55,.36,sd+k);}));
 // the glacis under two more plates (one pale), the trophy bolted on the other; the hazard bar across the nose is the
 // Hoard Fortress's one hazard element
 b.at(0,1.46,2.75,0,q=>{plate(q,-.66,.06,1.22,.86,pick(H,sd+1),{t:.07});trophy(q,-.66,.26,.74,.5,sd);plate(q,.64,.1,1.24,.8,pick(S,sd+2),{t:.06});},-.975);
 b.at(0,1.0,2.83,0,q=>plate(q,0,0,2.5,.4,P.hazard,{haz:8,t:.06,bolts:0,grime:0}),-.13);
 // the driver's hood: dead glass, a dim red behind it
 blk(b,0,2.0,1.74,1.3,.24,.42,dk,{ch:.05});b.at(0,2.03,1.955,0,q=>deadGlass(q,0,0,1.1,.17,{seed:sd+1,gh:.04,glow:P.redDim,cracks:0}));
 // loot on the sponsons: one big crate and one sack a side (nothing taller than the turret's under-cut)
 crate(b,1.84,1.75,2.05,.84,.5,.9,.08,{mark:P.flagLDF2});sack(b,-1.82,1.75,2.1,.36,.56,{rot:.4,lz:-.05,m:P.sackL});
 for(const s of [-1,1])crate(b,s*1.84,1.75,-2.25,.86,.5,.9,s*.06,{m:s>0?P.crateD:P.crate,mark:P.gold});
 // the stern: ONE large louvred vent glowing red, two fat stacks, and thick roots out of it over the stern deck
 stern(b,0,.78,-2.81,q=>vent(q,0,0,2.1,.8,5,{low:1,frame:P.ironD}));
 for(const s of [-1,1])stack(b,[[s*1.1,2.0,-2.56],[s*1.14,2.5,-2.62],[s*1.2,2.86,-2.72]],.14,s>0?P.rust:P.goldD,{glow:P.redLow});
 vein(b,[.5,1.56,-2.83],[1.0,2.02,-2.3],[0,.6,-1],{seed:sd+3,low:1,n:2});vein(b,[.4,1.5,2.74],[1.1,1.9,2.2],[0,.82,.57],{seed:sd+6,n:2,r:.11,low:1});if(hi)vein(b,[1.06,1.2,-2.83],[2.36,1.2,-2.2],[.6,0,-1],{seed:sd+5,r:.1,n:2});
 // red that survives shade: a glowing strip under the skirts of both flanks, under the nose and across the stern
 for(const s of [-1,1])skirt(b,[[s*2.39,.5,-2.75],[s*2.39,.5,2.6]],.15,[0,.6,0],{lean:.04});skirt(b,[[-1.25,.74,2.7],[1.25,.74,2.7]],.14,[0,.8,0]);skirt(b,[[-1.15,.56,-2.82],[1.15,.56,-2.82]],.14,[0,.6,0]);
}
const ST={TW:5.3,TD:3.7,TZ:-.2,RY:2.34,WY:2.08};   // the turret (gun frame): its width, depth, centre, roof and wall top (5E-2d2 critic round 2: the roof 0.38 m lower, so a taller hoard still ends inside the 6 m slot box)
function sentinelGun(b,o){const sd=o.seed|0,hi=b.hi,R=K.rect,S=P.plateSet,H=P.hullSet,hull=P.hull,n=hi?12:8,D=doc(o),{TW,TD,TZ,RY,WY}=ST,ZF=TZ+TD/2;
 b.cyl(0,0,0,1.5,.26,P.ironD,{n,top:false});
 // the HEART, first half: the infection glows in the turret ring (a hot band inside a red one)
 b.loft([{p:K.circ(1.56,n),y:.03},{p:K.circ(1.56,n),y:.25}],P.red,{top:false,smooth:true});b.loft([{p:K.circ(1.58,n),y:.1},{p:K.circ(1.58,n),y:.18}],P.redHot,{top:false,smooth:true});
 // the slab-sided body: under-cut below (dark: it is in the turret's own shadow), straight oxide walls wider than the tracks, a gold parapet, an oxide roof
 b.loft([{p:R(3.5,2.9,.3,0,TZ),y:.24},{p:R(TW,TD,.2,0,TZ),y:.95},{p:R(TW,TD,.2,0,TZ),y:WY},{p:R(TW-.44,TD-.44,.24,0,TZ),y:RY}],(r,i)=>r===0?P.ironD:r===2?P.gold:(i===4?P.hullL:i===0?P.hullD:hull),{topMat:hull});
 b.loft([{p:R(TW+.06,TD+.06,.22,0,TZ),y:.95},{p:R(TW+.06,TD+.06,.22,0,TZ),y:1.13}],D?D.glow:P.ironD,{top:false});
 // bolted-on slabs of other people's armour on both flanks: ONE pale, the rest patch oxide and bare steel (a general's are in the doctrine colour)
 side(b,1,TW/2,1.2,TZ,q=>{plate(q,.88,0,1.62,.86,D?D.paint:pick(S,sd+1),{stripe:D?P.gold:null,sy:.56,sh:.2,t:.1});plate(q,-.88,.06,1.56,.78,pick(H,sd),{t:.08});});
 side(b,-1,TW/2,1.2,TZ,q=>{plate(q,-.88,0,1.62,.86,D?D.paint:pick(H,sd+2),{stripe:D?P.gold:null,sy:.56,sh:.2,t:.1});plate(q,.88,.04,1.56,.8,P.ironL,{t:.08});if(hi)scorch(q,.7,.5,.4,sd+2);});
 // the front: the mantlet in a gold frame between a patch cheek slab and the HEART's other half: the ONE large vent on the left cheek
 b.at(1.72,1.18,ZF,0,q=>{plate(q,0,0,1.5,.86,pick(H,sd+3),{t:.1});if(hi)scorch(q,.3,.56,.3,sd);});
 b.at(-1.72,1.14,ZF+.005,0,q=>vent(q,0,0,1.46,.88,4,{low:1,heart:1,frame:P.ironD,f:.07}));
 ab(b,0,.62,ZF+.2,2.0,1.3,.44,P.ironD,.08);
 cb(b,0,1.9,ZF+.44,2.06,.12,.07,P.gold);cb(b,0,.6,ZF+.44,2.06,.12,.07,P.gold);for(const s of [-1,1])cb(b,s*.97,.7,ZF+.44,.12,1.22,.07,P.gold);
 // the gun: long, fat and gold, well past the nose
 const y=1.36,nb=hi?10:6,z0=ZF+.38;b.tube([0,y,z0],[0,y,z0+.62],.5,P.ironD,{n:nb});b.tube([0,y,z0+.56],[0,y,4.2],.34,P.gold,{n:nb});b.tube([0,y,4.04],[0,y,4.52],.5,P.gold,{n:nb,caps:true});zdisc(b,0,y,4.526,.3,nb,P.weld);
 for(const z of [z0+.62,3.1])b.tube([0,y,z],[0,y,z+.14],.42,P.goldD,{n:nb,caps:true});
 if(hi){for(const s of [-1,1])b.tube([s*.5,y,4.2],[s*.5,y,4.36],.09,P.weld,{n:5,caps:true});b.tube([.82,1.7,ZF+.3],[.82,1.7,ZF+.9],.09,P.iron,{n:5,caps:true});}
 // the roof: a cupola (dead glass, a dim red behind it) ...
 b.cyl(-1.5,RY,.55,.5,.14,P.ironD,{n:8,top:false});b.cyl(-1.5,RY+.14,.55,.46,.2,P.glassDead,{n:8,top:false,flat:true});b.cyl(-1.5,RY+.13,.55,.475,.05,P.redDim,{n:8,top:false});b.cyl(-1.5,RY+.34,.55,.54,.1,P.goldD,{n:8,topMat:P.hullD});
 // ... and THE HOARD that breaks the top line (to 3.98 here: 5.98 m over the ground): the tall stack at the right rear,
 crate(b,.95,RY,-.8,1.9,.82,1.5,.1,{mark:P.flagLDF2});crate(b,1.2,RY+.82,-.9,1.2,.5,1.0,-.25,{lid:P.gold,strap:P.gold,m:P.crateD});sack(b,1.25,RY+1.32,-.92,.32,.3,{rot:.5,lx:.04,m:P.sackL});
 // stepping down to the left: a drum, a fat sack on a low crate (the second tier), a stolen oxygen bottle; a second stack at the right front
 b.cyl(.2,RY+.82,-.45,.27,.5,P.rust,{n:hi?8:5,topMat:P.ironD});crate(b,-.92,RY,-1.02,1.3,.42,1.24,-.12,{m:P.crateD,strap:0});sack(b,-.86,RY+.42,-1.08,.52,.96,{rot:.6,lx:.06});
 b.cyl(-.2,RY,.5,.28,1.1,P.tank,{n:hi?8:5,topMat:P.goldD});if(hi)b.cyl(-.2,RY+.7,.5,.29,.14,P.strapR,{n:8,top:false});
 crate(b,1.62,RY,.78,.9,.6,.84,-.15,{m:P.crateD,mark:P.gold});if(hi){crate(b,1.7,RY+.6,.72,.5,.36,.5,.4,{strap:0});sack(b,.5,RY,.62,.34,.6,{rot:2,lx:.05,m:P.sackL});net(b,.95,RY,-.8,2.0,1.34,1.6,4,{r:.03});}
 // a banner taken from a conquered colony on a tall pole over the left rear corner (a general flies the standard instead)
 if(!D){pole(b,[-2.1,RY,-1.5],[-2.1,3.97,-1.5],.05,P.ironD,0);b.tube([-2.1,3.92,-1.5],[-1.05,3.92,-1.5],.035,P.goldD,{n:4});b.at(-1.56,3.9,-1.5,0,q=>flag(q,0,0,.98,.92,pick([1,3,4],sd),{ph:1,sway:.06}));}
 // the growth: thick roots out of the cheek vent, up the wall and over the ROOF (where the camera above looks)
 vein(b,[-1.2,1.94,ZF+.04],[-.95,RY+.03,ZF-.3],[0,.5,1],{seed:sd+1,n:1,r:.12,low:1,br:0});vein(b,[-.95,RY+.04,ZF-.3],[-.62,RY+.04,-.5],[0,1,0],{seed:sd+2,n:3,r:.13,low:1});
 vein(b,[2.22,RY+.04,1.3],[2.2,RY+.04,-1.2],[0,1,0],{seed:sd+7,n:3,low:1});
 if(hi){vein(b,[-2.3,1.9,ZF+.04],[-TW/2-.03,1.75,ZF-.5],[-.7,0,.7],{seed:sd+3,r:.1,n:2});vein(b,[-1.4,1.1,ZF+.04],[-.9,.5,ZF-.4],[0,-.3,1],{seed:sd+4,r:.1,n:2});knot(b,-1.72,1.98,ZF+.02,.17,sd+1);}
}

// ------------------------------------------------------------------ par-command: the Warlord ----------------------------
// 4.7 x 6.6 x 5.8. A titan hull turned into a parade float: a conning tower amidships carrying a RAISED COMMAND CUPOLA (an
// overhanging bridge, windows all round), an ANTENNA MAST with a looted dish and a yard of banners, and on both flanks
// tall SHOW PANELS (stolen armour boards in a gold frame) hung with the banners of conquered colonies. The turning part is a
// pulse projector on the fore deck.
// 5E-2d2 critic round 2 (its shape is at the bar; the repaint): oxide red-brown hull, tower and boards with ONE pale board a
// side; the big clean blue-and-white panels are gone (the trophy is one small scorched flag panel on the tower's front);
// the HEART is the cupola: its windows glow red all the way round, hot along the middle.
const COMMAND_PIVOT=[0,1.9,1.3];
function commandHull(b,o){const sd=o.seed|0,hi=b.hi,hull=P.hull,hl=P.hullL,dk=P.hullD,st=P.iron,S=P.plateSet,H=P.hullSet,R=K.rect,TZ=-.85,FK=[1,3,4,5];
 const W=[[-1.8,.45,.43],[-.8,.45,.43],[.2,.45,.43],[1.2,.45,.43],[2.1,.82,.28],[-2.4,.8,.28]];
 for(const s of [-1,1])track(b,s,1.78,1.0,-2.8,2.65,1.25,{cf:.7,hf:.7,cr:.55,hr:.6,wheels:W,wt:.05,lowSkip:[4,5],hub:P.goldD});
 cb(b,0,.32,-.1,2.6,.5,4.8,P.ironD);
 xpr(b,[[-2.8,.65],[2.2,.6],[2.72,.95],[2.66,1.4],[1.95,1.9],[-2.8,1.9]],-1.3,1.3,i=>i===0?null:i===3?hl:i===2?tint(hl,1.1,.01):i===4?hull:dk,{cap:dk});
 blk(b,1.78,1.25,-.08,1.0,.4,5.3,pick(H,sd),{ch:.05});blk(b,-1.78,1.25,-.08,1.0,.4,5.3,pick(H,sd+2),{ch:.05});
 // the glacis: a pale plundered plate, the driver's dead glass above it
 b.at(0,1.42,2.64,0,q=>{plate(q,0,.04,2.1,.5,pick(S,sd),{t:.06});deadGlass(q,0,.6,1.5,.2,{seed:sd+1,gh:.04});},-.956);
 // track skirts forward of the show panels (the right one's hazard sheet is the Warlord's one hazard element)
 for(const s of [-1,1])side(b,s,2.285,.72,1.6,q=>plate(q,0,0,1.5,.92,s>0?P.hazard:pick(H,sd+1),{t:.04,haz:s>0?7:0,grime:s>0?0:1}));
 // ---- the conning tower and the raised cupola ----
 const TM=[pick(H,sd+1),P.ironL,pick(H,sd+3),pick(H,sd)];
 b.loft([{p:R(2.5,2.6,.4,0,TZ),y:1.9},{p:R(2.1,2.2,.35,0,TZ),y:3.25}],(r,i)=>i%2?TM[(i-1)/2]:(i===4?hl:i===0?dk:hull),{top:false});
 b.loft([{p:R(2.1,2.2,.35,0,TZ),y:3.25},{p:R(3.0,3.0,.85,0,TZ),y:3.46},{p:R(3.0,3.0,.85,0,TZ),y:3.62}],(r,i)=>r===0?P.ironD:hl,{top:true,topMat:P.ironD});
 // the HEART: the cupola's windows glow all the way round (a hot band along the middle), dark frames above and below
 b.loft([{p:R(2.9,2.9,.82,0,TZ),y:3.62},{p:R(2.9,2.9,.82,0,TZ),y:4.02}],P.red,{top:false});
 b.loft([{p:R(2.93,2.93,.83,0,TZ),y:3.74},{p:R(2.93,2.93,.83,0,TZ),y:3.9}],P.redHot,{top:false});
 b.loft([{p:R(3.12,3.12,.9,0,TZ),y:4.0},{p:R(3.12,3.12,.9,0,TZ),y:4.14},{p:R(2.2,2.2,.6,0,TZ),y:4.38}],(r)=>r===0?P.gold:o.cmd?P.goldD:hull,{bot:true,topMat:o.cmd?P.goldD:hl});
 R(2.94,2.94,.83,0,TZ).forEach((p,i)=>{if(hi||i%2===0)b.tube([p[0],3.62,p[1]],[p[0],4.02,p[1]],hi?.05:.07,hi?P.gold:P.ironD,{n:hi?4:3});});
 if(hi){for(const [x,z] of [[0,1.47],[0,-1.47],[1.47,0],[-1.47,0]])b.tube([x,3.62,TZ+z],[x,4.02,TZ+z],.045,P.ironD,{n:4});
  // a hatch, a ladder up the stern face, a patch plate on the tower's flank
  b.cyl(.6,4.3,TZ+.3,.3,.1,P.ironD,{n:8,topMat:P.goldD});b.ladder([0,1.92,TZ-1.33],[0,3.3,TZ-1.13],P.ironD,{w:.4});
  side(b,1,1.2,2.05,TZ,q=>plate(q,0,.1,1.2,.9,pick(H,sd+2),{t:.05,stripe:P.goldD,sy:.74,sh:.08}));}
 // the trophy: a small scorched panel of a conquered colony's flag on the tower's front
 b.at(0,2.0,TZ+1.275,0,q=>trophy(q,sd%2?.3:-.3,.3,.84,.58,sd),-.15);
 // ---- the antenna mast: a lattice, a looted dish, a yard of banners, a red lamp ----
 const MZ=TZ-.3,MY=4.36;
 if(hi)b.truss(0,MY,MZ,.56,.2,1.76,st,{step:.6,r:.03});else b.tube([0,MY,MZ],[0,MY+1.76,MZ],.16,st,{n:4,r2:.07});
 b.tube([0,MY+1.76,MZ],[0,6.58,MZ],.022,P.ironL,{n:3});b.cyl(0,MY+1.78,MZ,.07,.15,P.red,{n:5});
 b.tube([-1.3,5.56,MZ],[1.3,5.56,MZ],.035,P.gold,{n:4});for(const s of [-1,1]){b.at(s*.84,5.54,MZ,0,q=>flag(q,0,0,.72,1.0,pick(FK,sd+(s>0?0:2)),{ph:s*2}));if(hi)b.gem(s*1.32,5.56,MZ,.06,.09,.06,P.gold);}
 b.tube([0,4.86,MZ+.3],[0,4.98,MZ+.56],.08,P.plateMil,{n:hi?8:5,r2:.44});zdisc(b,0,4.975,MZ+.55,.43,hi?8:5,P.plateMilD);b.tube([0,4.975,MZ+.55],[0,5.05,MZ+.74],.03,P.gold,{n:3});b.tube([0,4.8,MZ],[0,4.88,MZ+.32],.05,st,{n:4});
 if(hi){b.tube([-.5,6.0,MZ],[.5,6.0,MZ],.02,P.ironL,{n:3});for(const x of [-.5,-.25,.25,.5])b.tube([x,5.88,MZ],[x,6.12,MZ],.014,P.ironL,{n:3});
  for(const s of [-1,1]){b.cable([0,MY+1.7,MZ],[s*1.28,1.92,-2.72],.5,.014,P.ironD,{n:3});b.cable([0,MY+1.5,MZ],[s*2.2,3.2,.3],.3,.014,P.ironD,{n:3});}}
 // ---- the show panels: stolen armour boards in a gold frame (ONE pale board a side), the banners of conquered colonies hung on them ----
 for(const s of [-1,1])side(b,s,2.2,1.5,-1.1,q=>{cb(q,0,0,-.05,3.1,1.74,.1,P.ironD);
  plate(q,-s*.78,.04,1.48,1.66,s>0?pick(S,sd+1):pick(H,sd+1),{t:.06,bolt:P.gold});plate(q,s*.76,.04,1.5,1.5,s>0?pick(H,sd+2):pick(S,sd+3),{t:.06,bolt:P.gold});
  cb(q,0,1.72,-.02,3.2,.1,.2,P.gold);if(hi)for(const x of [-1.56,0,1.56])cb(q,x,-.1,.0,.12,1.86,.12,P.goldD);
  q.at(0,0,.075,0,f=>{flag(f,-s*.78,1.62,.92,1.26,pick(FK,sd+(s>0?1:3)),{sway:.04,ph:s});flag(f,s*.76,1.5,.8,1.0,pick(FK,sd+(s>0?2:0)),{sway:.04,ph:1+s,tail:.3});});});
 if(hi)for(const s of [-1,1])for(const z of [-2.3,.1]){b.tube([s*2.2,3.1,z],[s*(z<-1?1.1:1.3),2.9,z<-1?-1.9:-.1],.04,st,{n:4});}
 // ---- the stern: stacks, vents, loot ----
 stern(b,0,.76,-2.81,q=>vent(q,0,0,1.9,.56,5,{low:1,frame:P.ironD}));
 for(const s of [-1,1])stack(b,[[s*.85,1.9,-2.5],[s*.9,2.5,-2.56],[s*1.0,3.0,-2.7]],.11,s>0?P.goldD:P.rust);
 deck(b,0,1.9,-2.45,q=>vent(q,0,-.18,1.1,.36,3,{low:1,frame:P.ironD}));
 crate(b,1.8,1.65,1.55,.74,.44,.66,.1,{mark:P.gold});sack(b,-1.8,1.65,1.45,.28,.5,{rot:.7,m:P.sackL});
 if(hi){if(!o.cmd){crate(b,-1.78,1.65,2.1,.5,.34,.5,-.2,{m:P.crateD,mark:P.flagLDF2});sack(b,1.82,1.65,2.2,.22,.42,{rot:2});}crate(b,1.72,2.09,1.52,.42,.28,.4,.5,{lid:P.gold,strap:P.gold,m:P.crateD});}
 // the growth: thick roots out of the cupola's windows over its ROOF, down the tower's front and along the fore deck
 vein(b,[-.95,4.3,TZ+1.0],[-.4,4.42,TZ-.75],[0,1,0],{seed:sd+7,n:3,low:1});vein(b,[.9,3.6,TZ+1.5],[.55,2.3,TZ+1.3],[0,.15,1],{seed:sd+2,n:3,r:.11,low:1});
 vein(b,[1.0,1.94,.5],[1.16,1.94,1.9],[0,1,0],{seed:sd+8,n:2,r:.11,low:1});
 if(hi){knot(b,.9,3.62,TZ+1.46,.14,sd);vein(b,[-1.49,3.6,TZ+.2],[-1.2,2.2,TZ-.4],[-1,.15,0],{seed:sd+3,n:3,r:.1});vein(b,[.3,3.64,TZ-1.49],[.8,2.2,TZ-1.3],[0,.15,-1],{seed:sd+4,n:3,r:.1});
  vein(b,[.4,1.93,-2.3],[1.2,1.93,-2.0],[0,1,0],{seed:sd+5,n:2,r:.09});vein(b,[-.6,1.44,2.69],[-1.2,1.0,2.76],[0,.3,1],{seed:sd+6,n:2,r:.09});}
 // red that survives shade: a glowing strip along both flanks over the road wheels, under the nose and across the stern
 for(const s of [-1,1])skirt(b,[[s*2.335,.92,-2.75],[s*2.335,.92,2.5]],.14,[0,1,0],{lean:.03});skirt(b,[[-1.2,.7,2.6],[1.2,.7,2.6]],.14,[0,.8,0]);skirt(b,[[-1.1,.52,-2.82],[1.1,.52,-2.82]],.14,[0,.6,0]);
}
function commandGun(b,o){const sd=o.seed|0,hi=b.hi,n=hi?10:6,nb=hi?8:5,dk=P.hullD,y=.55,D=doc(o);
 b.cyl(0,0,0,.58,.14,P.ironD,{n,topMat:dk});if(hi)b.cyl(0,.1,0,.6,.06,P.gold,{n,top:false});
 for(const s of [-1,1])xpr(b,[[-.32,.14],[.32,.14],[.16,.68],[-.16,.68]],s*.34,s*.47,P.ironL);
 blk(b,0,.26,-.36,.6,.54,.5,D?D.paint:pick(P.hullSet,sd+2),{ch:.05,edge:D?P.gold:null});
 // the projector: a core in three gold coils, a looted horn, three emitter rods
 b.tube([0,y,-.12],[0,y,.92],.15,P.ironD,{n:nb});for(const z of [.1,.36,.62])b.tube([0,y,z],[0,y,z+.11],.27,P.gold,{n:nb,caps:true});
 b.tube([0,y,.84],[0,y,1.16],.2,P.plateMil,{n:nb,r2:.46});zdisc(b,0,y,1.1,.41,nb,P.ironD);
 for(let k=0;k<3;k++){const a=k/3*TAU+HP,c=Math.cos(a),s=Math.sin(a);b.quad([c*.08-s*.035,y+s*.08+c*.035,1.106],[c*.08+s*.035,y+s*.08-c*.035,1.106],[c*.36+s*.035,y+s*.36-c*.035,1.106],[c*.36-s*.035,y+s*.36+c*.035,1.106],P.red,[0,y,0]);
  b.tube([c*.43,y+s*.43,1.12],[c*.2,y+s*.2,1.46],.03,P.gold,{n:4});b.tube([c*.2,y+s*.2,1.44],[c*.17,y+s*.17,1.5],.035,P.redHot,{n:4,caps:true});}
 if(hi)b.tube([.2,.5,-.3],[.3,y+.1,.14],.04,mix(P.strap,P.fleshL,1),{n:4});
}

// ------------------------------------------------------------------ par-swarm: the Grabber ------------------------------
// 1.7 x 1.8 x 2.4. A scavenger buggy, one of a pack (critic round 1: the first one, a pod cab over low yellow pincers, read
// as a crab or a beetle): four fat tyres standing clear of a bare ladder chassis, a roll cage you can see through, a patch
// panel for a hood, and the two things it lives for: a pair of GRAB CLAWS on loader BOOMS and a LOOT SACK bigger than its seat.
// 5E-2d2 critic round 2 ("about 38 px on a phone; claws and sack unreadable; a pack must read as a pack of raiders, not seven
// toy buggies"): the booms are BOLD (0.19 m thick, hazard yellow: the Grabber's one hazard element) with pale steel
// pincers, the sack is pale cream and stands higher than the cage, and the THREE VARIANTS differ in outline, not in
// trim: (0) claws RAISED over the cage and open, one huge cream sack; (1) claws FORWARD holding a stolen crate, a khaki
// sack and a rust drum; (2) claws half raised, two sacks, and a FLAG on a whip. Everything ends inside the 1.4 m slot box,
// which is not this model's to change (the first repaint raised the claws to 1.69 m and the flag to 1.78 m and failed
// conquest-style.mjs): the raised booms start lower on the hood's shoulder and are longer, so they still stand over the
// cage (1.38 m against 1.22), and the flag flies from a short whip at the same height. The HEART is the open cockpit (the
// seat glows red through the cage); a red seam runs down the sack. No turret: the "gun" is a pintle stub.
const SWARM_PIVOT=[0,1.0,-.1];
// a flat steel bar between two points [x, z] (claw fingers): w0 -> w1 wide, t thick, its underside at y (12 triangles)
function bar(b,a,c,w0,w1,y,t,m,o={}){const dx=c[0]-a[0],dz=c[1]-a[1],L=Math.hypot(dx,dz)||1,nx=-dz/L*.5,nz=dx/L*.5,p=[[a[0]+nx*w0,a[1]+nz*w0],[c[0]+nx*w1,c[1]+nz*w1],[c[0]-nx*w1,c[1]-nz*w1],[a[0]-nx*w0,a[1]-nz*w0]],ins=[(a[0]+c[0])/2,y+t/2,(a[1]+c[1])/2],V=(i,yy)=>[p[i][0],yy,p[i][1]];
 for(let i=0;i<4;i++){const j=(i+1)%4;b.quad(V(i,y),V(j,y),V(j,y+t),V(i,y+t),m,ins);}
 b.quad(V(0,y+t),V(1,y+t),V(2,y+t),V(3,y+t),o.top||tint(m,1.2,.012),ins);if(o.bot!==0)b.quad(V(0,y),V(1,y),V(2,y),V(3,y),tint(m,.7),ins);return b;}
// 5E-2d2 critic round 3 ("the Grabber's claws are lost at phone size"): the pincers are 1.6 TIMES AS LONG, half as wide
// again and PALE STEEL (the kit's tooth colour, about #d8c9a8) on shorter booms, so the claw is the biggest pale thing on
// the buggy; and two of the three variants (1 and 2) fly a PENNANT from a whip aerial raked up from a rear corner of the
// rack to the top of the 1.4 m slot box (the buggy's cage is 1.22 m: nothing may stand higher than the box). Found on
// the way: variant 0's raised claws stood 1.49 m, outside the box (the style test builds one seed); every variant ends
// under 1.4 m now.
const SWARM_V=[{ang:1.25,len:.72,open:1,ay:.6,az:.36},{ang:.2,len:.36,open:.55,hold:1,whip:1},{ang:.6,len:.42,open:.8,whip:-1}];   // ay, az: where a boom starts (the raised pair lower and further forward, so it is long and still ends under 1.4 m); whip: the corner its aerial stands on
// one loader boom with its grab claw (s = side): the boom rises at `ang` from the hood's shoulder to a knuckle, a hydraulic
// ram under it, a two-finger pale steel pincer pointing forward. lite = the town model (flat faces, no ram).
function claw(b,s,V,lite){const hi=b.hi,x=s*.32,A=[x,V.ay??.72,V.az??.26],BL=V.len,E=[x,A[1]+Math.sin(V.ang)*BL,A[2]+Math.cos(V.ang)*BL],jaw=P.tooth,tip=tint(P.tooth,1.1,.012),t=.17,y=E[1]-.085,op=V.open;
 b.tube(A,E,lite?.1:.095,P.hazard,{n:lite?3:4});
 if(!lite){b.tube([x,.5,.5],[x,(A[1]+E[1])/2-.03,(A[2]+E[2])/2+.04],.04,P.plateMil,{n:4});b.tube([x-.12,E[1],E[2]],[x+.12,E[1],E[2]],.105,P.goldD,{n:hi?6:4,caps:true});
  if(hi)b.tube([x,A[1]+(E[1]-A[1])*.45,A[2]+(E[2]-A[2])*.45],[x,A[1]+(E[1]-A[1])*.62,A[2]+(E[2]-A[2])*.62],.102,P.hazardD,{n:4});}
 const ez=E[2],o1=.24*op+.07,o2=.19*op+.05;
 bar(b,[x+s*.04,ez],[x+s*o1,ez+.32],.24,.2,y,t,jaw,{bot:lite?0:1});bar(b,[x+s*o1,ez+.27],[x+s*(o1-.17),ez+.58],.2,.07,y,t,tip,{bot:lite?0:1});
 bar(b,[x-s*.04,ez],[x-s*o2,ez+.32],.22,.18,y,t,jaw,{bot:lite?0:1});bar(b,[x-s*o2,ez+.27],[x-s*(o2-.15),ez+.58],.18,.07,y,t,tip,{bot:lite?0:1});
 return E;}
// the loot sack with the infection in its seam: a glowing red line down its back
function lootSack(b,x,y,z,r,h,o){sack(b,x,y,z,r,h,o);b.tube([x,y+h*.14,z-r*.9],[x+(o.lx||0)*.6,y+h*.66,z-r*.8],r*.11,P.red,{n:3});return b;}
function swarmHull(b,o){const sd=o.seed|0,hi=b.hi,vi=((sd%3)+3)%3,V=SWARM_V[vi],st=P.iron,pm=pick(P.hullSet,sd+1),cage=vi===1?P.rust:vi===2?P.ironL:st,wr=.33,nW=hi?9:6,WZ=[.52,-.62];
 // four fat tyres standing clear of the frame, hub caps that never matched
 for(const s of [-1,1])WZ.forEach((z,k)=>xwheel(b,s*.48,s*.76,wr,z,wr,nW,P.tyre,(k?s>0:s<0)?P.goldD:P.ironL,{hub:.56,face:hi?tint(P.tyre,2.2,.03):(k?s>0:s<0)?P.goldD:P.ironL,rot:z}));
 for(const z of WZ)b.tube([-.52,wr,z],[.52,wr,z],.055,P.ironD,{n:4});
 // the bare ladder chassis, an oxide patch panel for a hood, a dim red lamp in the nose
 cb(b,0,.27,-.08,.62,.15,1.86,P.ironD,{bot:1});
 xpr(b,[[.12,.42],[.9,.42],[.96,.54],[.3,.8],[.12,.8]],-.33,.33,i=>i===0?P.ironD:i===2?tint(pm,1.18,.01):i===1?tint(pm,.8):i===3?P.hullL:P.hullD,{cap:tint(pm,.8)});
 b.quad([-.13,.45,.966],[.13,.45,.966],[.13,.52,.966],[-.13,.52,.966],P.redDim,[0,.5,0]);
 // the open cockpit, the HEART: the seat glows red through the cage; a wheel on its column
 cb(b,0,.42,-.3,.5,.42,.12,P.hullD);cb(b,0,.42,-.08,.5,.1,.36,st);b.quad([-.22,.5,-.236],[.22,.5,-.236],[.22,.82,-.236],[-.22,.82,-.236],P.red,[0,.6,-1]);b.quad([-.22,.524,-.24],[.22,.524,-.24],[.22,.524,.08],[-.22,.524,.08],P.redHot,[0,0,0]);
 if(hi){b.tube([0,.74,.12],[0,.9,-.02],.022,P.ironD,{n:3});b.tube([-.1,.9,-.02],[.1,.9,-.02],.03,P.ironD,{n:4});}
 for(const s of [-1,1]){const n=hi?5:3,r=.045;b.tube([s*.36,.78,.14],[s*.33,1.17,-.12],r,cage,{n});b.tube([s*.33,1.17,-.12],[s*.33,1.17,-.5],r,cage,{n});b.tube([s*.33,1.17,-.5],[s*.36,.44,-.76],r,cage,{n});}
 b.tube([-.33,1.17,-.12],[.33,1.17,-.12],.045,cage,{n:hi?5:3});b.tube([-.33,1.17,-.5],[.33,1.17,-.5],.045,cage,{n:hi?5:3});
 // the engine behind the seat: a stern grille glowing red, a stack raked back; one thick root down the hood
 cb(b,0,.42,-.6,.52,.3,.4,st);stern(b,0,.44,-.805,q=>vent(q,0,0,.46,.25,3,{low:1,frame:P.ironD,f:.03}));
 stack(b,[[.3,.72,-.5],[.36,1.0,-.62],[.4,1.26,-.8]],.055,P.rust,{glow:P.redLow});
 vein(b,[.08,.82,.24],[-.1,.6,.9],[0,1,.4],{seed:sd+3,r:.065,amp:.07,sp:.15,low:1});
 // red that survives shade: a glowing strip along both sides of the chassis, between the tyres
 for(const s of [-1,1])skirt(b,[[s*.32,.28,-.92],[s*.32,.28,.84]],.12,[0,.3,0],{lean:.03});
 // the grab claws on their booms; variant 1 carries a stolen crate between them
 let E;for(const s of [-1,1])E=claw(b,s,V,false);
 if(V.hold)crate(b,0,E[1]-.2,E[2]+.3,.3,.3,.3,.15,{m:P.crate,mark:P.flagLDF2,strap:0});
 // the loot hanging off the back in a rack: the sack bigger than the seat; what else rides there changes with the variant
 if(hi){for(const s of [-1,1]){b.tube([s*.36,.5,-.78],[s*.36,.5,-1.17],.026,st,{n:3});b.tube([s*.36,.5,-1.17],[s*.36,.86,-1.18],.026,st,{n:3});}b.tube([-.36,.86,-1.18],[.36,.86,-1.18],.026,st,{n:3});b.tube([-.36,.5,-1.17],[.36,.5,-1.17],.026,st,{n:3});}
 if(vi===0)lootSack(b,0,.5,-.78,.42,.88,{rot:.4,lz:.05,lx:.04,m:P.sackL});
 else if(vi===1){lootSack(b,-.14,.5,-.82,.34,.84,{rot:1.3,lz:.04,m:P.sack});b.cyl(.27,.5,-.94,.16,.5,P.rust,{n:hi?7:5,topMat:P.ironD});}
 else{lootSack(b,-.13,.5,-.84,.31,.72,{rot:.9,lx:.03,m:P.sackL});sack(b,.22,.5,-.9,.25,.56,{rot:2.2,lx:.03,m:tint(P.sack,.8)});}
 // the whip aerial (critic round 3; variants 1 and 2, HIGH and LOW): raked up from a rear corner of the rack, a conquered colony's pennant at its tip
 if(V.whip){const w=V.whip,m=pick([P.flagSet[3],P.flagSet[1],P.flagSet[4]],sd);   /* orange, gold or pale: the conquered blue vanished against the Moon's ground */b.tube([w*.36,.5,-1.1],[w*.42,1.385,-1.17],.026,st,{n:3,r2:.014});
  b.at(w*.42,1.385,-1.165,w>0?PI+.22:-.22,q=>{for(const z of [-9,9]){q.quad([0,0,0],[.34,-.03,0],[.34,-.21,0],[0,-.27,0],m,[0,0,z]);q.tri([.34,-.03,0],[.6,-.12,0],[.34,-.21,0],m,[0,0,z]);}});}
 if(hi&&vi!==2)net(b,0,.5,-.82,.7,.5,.5,2,{r:.018});
}
function swarmGun(b,o){const hi=b.hi;b.cyl(0,.17,-.12,.1,.05,P.ironD,{n:hi?8:5,topMat:P.goldD});cb(b,0,.22,-.1,.15,.09,.2,P.hullD);
 for(const s of [-1,1]){b.tube([s*.04,.26,-.04],[s*.04,.26,.3],.024,P.ironD,{n:hi?5:3});if(hi)b.tube([s*.04,.26,.26],[s*.04,.26,.32],.034,P.goldD,{n:5,caps:true});}
}
// the town Grabber (one piece, 250 triangles; it had 252): the oxide hood, the bold yellow booms, the pale sack, the red seat
function swarmTown(b,o){const sd=o.seed|0,vi=((sd%3)+3)%3,V=[{ang:.9,len:.5,open:1},{ang:.2,len:.36,open:.55},{ang:.6,len:.42,open:.8}][vi],   /* the town model keeps its old height (the raid fits it to its own footprint): the booms a little lower; critic round 3: the same long pale pincers on shorter booms */pm=pick(P.hullSet,sd+1),cage=vi===1?P.rust:vi===2?P.ironL:P.iron;
 for(const s of [-1,1])for(const z of [.52,-.62])xwheel(b,s*.48,s*.78,.33,z,.33,5,P.tyre,null,{face:s>0===(z>0)?P.ironL:P.goldD,rot:.3});
 cb(b,0,.27,-.08,.62,.15,1.86,P.redDim);
 xpr(b,[[.12,.42],[.9,.42],[.96,.54],[.3,.8],[.12,.8]],-.33,.33,i=>i===0?null:i===2||i===3?pm:P.hullD,{cap:tint(pm,.82)});
 cb(b,0,.42,-.3,.5,.42,.12,P.red);cb(b,0,.42,-.6,.52,.3,.4,P.iron);
 for(const s of [-1,1]){b.tube([s*.36,.78,.14],[s*.33,1.17,-.12],.05,cage,{n:3});b.tube([s*.33,1.17,-.12],[s*.33,1.17,-.5],.05,cage,{n:3});b.tube([s*.33,1.17,-.5],[s*.36,.44,-.76],.05,cage,{n:3});claw(b,s,V,true);}
 b.loft([{p:K.circ(.32,4,0,-.82,.32,.4),y:.5},{p:K.circ(.4,4,0,-.82,.4,.4),y:.8},{p:K.circ(.13,4,0,-.78,.13,.4),y:1.32}],r=>r?P.sackL:tint(P.sackL,.9),{topMat:P.strap});
}

// ------------------------------------------------------------------ par-brute: the Wrecker ------------------------------
// 5.4 x 4.6 x 8. A long, low siege hull behind the thing it is named for: ONE HUGE BATTERING RAM welded from wreckage (critic
// round 1: the first ram was a picket of upright slabs in six colours; head-on it read as a fort): a wedge prow, an
// arrowhead in plan, taller than the glacis, carried out of it by a rust beam as thick as a doorway and two push girders.
// 5E-2d2 critic round 2 ("Hoard Fortress and Wrecker from the front both read tan box, gold-ringed gun, red slat grille"):
// the ram is 1.34 TIMES WIDER THAN THE HULL behind it now (5.3 m against 3.95, its foot lip 5.42 m: the 5.4 m slot box's
// full width; the hull, its tracks and its casemate were narrowed inside the same slot box), and it is visibly WELDED FROM WRECKAGE: scarred steel faces under patch plates that
// never matched (oxide, bare steel, one pale, a torn length of hazard barrier on the left face: the Wrecker's one hazard
// element), rust girders along its top. NO gold on it anywhere; the gun is a small plain stub on a small plain turret.
// The HEART is the ram's core: a glowing slit down the prow's tip and a glowing hatch in the ram's top behind it, thick
// roots creeping out over both faces.
const BRUTE_PIVOT=[0,2.6,-2.15];
// 5E-2d2 critic round 3 ("the Wrecker reads as a boxy barge with lit windows": the ram was a solid arrowhead with a
// metre-wide flat tip, its faces swept back 24 degrees, and the heart was three lit rectangles stacked on that tip). It is
// a V-PLOUGH now: two BLADES (0.3 m thick, open behind: the beam and the push girders show between them from above) swept
// back 35 degrees from a sharp prow, a cutting lip pushed forward at the foot, the face leaning back and curling forward
// again at the top; FOUR PALE GIRDER TEETH welded low on the blades stick out 0.6 m ahead of them; and the heart is ONE
// VENT SLIT: the seam down the prow between two rust posts, where the core glows through (a slit 0.2 m wide and 1.9 m
// tall: never a window). The same 5.3 m width, inside the same slot box (the prow's lip at 3.9 m, the teeth at 3.95 m of 4).
const RAM={hw:2.65,z1:1.96,zt:3.74,tw:.1,th:.3,y0:.22,y1:.55,y2:2.5,y3:2.82,lean:.34,lip:.16,curl:.16};
function ramHead(b,o,lite){const sd=o.seed|0,M=P.wreck,H=P.hullSet,{hw,z1,zt,tw,th,y0,y1,y2,y3,lean,lip,curl}=RAM,sl=(zt-z1)/(hw-tw),ti=th*Math.hypot(1,sl),n3=lite?3:4;
 // the two blades: rings of four (outer rear, outer at the prow, inner at the prow, inner rear) at the foot lip, the foot, the lean and the curl
 for(const s of [-1,1]){const ring=(y,dz,ins=0)=>[[s*hw,y,z1+dz],[s*tw,y,zt+dz],[s*tw,y,zt+dz-ti+ins],[s*hw,y,z1+dz-ti+ins]],RG=[ring(y0,lip),ring(y1,0),ring(y2,-lean),ring(y3,curl-lean,.1)],c=[s*(hw+tw)/2,(y0+y3)/2,(z1+zt-ti)/2-lean/2];
  skin(b,RG,(r,i)=>i===0?(r===0?P.ironD:r===2?tint(M,1.15,.01):s<0?M:tint(M,.9)):i===2?P.wreckD:tint(M,.8),c);fan(b,RG[3],tint(M,1.05),[c[0],-9,c[2]]);if(!lite)fan(b,RG[0],P.ironD,[c[0],9,c[2]]);
  // a rust post either side of the seam, a rust girder welded along the top of each blade
  b.tube([s*(tw+.13),y1-.24,zt+.07],[s*(tw+.13),y3+.12,zt+curl-lean+.07],.12,P.rust,{n:n3,caps:!lite});
  if(lite)b.tube([s*tw*2,y3+.06,zt+curl-lean-ti/2],[s*(hw-.1),y3+.06,z1+curl-lean-ti/2],.14,P.rust,{n:3});else girder(b,[s*tw*2,y3+.06,zt+curl-lean-ti/2],[s*(hw-.1),y3+.06,z1+curl-lean-ti/2],.13,P.rust);
  // the teeth: pale girders welded low on the blade, 0.6 m out ahead of its face, cut to a chisel point
  // (a GIRDER, never a spike: a flat web 0.14 m thick, tall where it is welded on, under a wider top flange, its end cut off square on the slant)
  for(const t of [.27,.67]){const x=s*(tw+(hw-tw)*t),zf=zt-(Math.abs(x)-tw)*sl,tm=P.tooth;
   xpr(b,[[zf-.2,1.15],[zf+.5,.97],[zf+.72,.66],[zf+.62,.56],[zf-.2,.78]],x-.07,x+.07,i=>lite&&i>1?null:i===0?tint(tm,1.1,.01):i===1?tm:tint(tm,.7),{cap:tint(tm,.88)});
   if(!lite){b.quad([x-.17,1.165,zf-.2],[x+.17,1.165,zf-.2],[x+.17,.985,zf+.5],[x-.17,.985,zf+.5],tint(tm,1.14,.012),[x,0,zf]);b.quad([x-.17,.985,zf+.5],[x+.17,.985,zf+.5],[x+.13,.68,zf+.725],[x-.13,.68,zf+.725],tm,[x,.6,zf]);
    if(b.hi)cb(b,x,.74,zf+lip*.3-.04,.4,.5,.1,P.wreckD);}}}
 // the HEART: the one vent slit, the seam down the prow (a hot line in the red)
 b.quad([-tw-.03,y1-.1,zt-.03],[tw+.03,y1-.1,zt-.03],[tw+.03,y2-.05,zt-lean-.03],[-tw-.03,y2-.05,zt-lean-.03],P.red,[0,1,0]);b.quad([-.04,y1,zt-.02],[.04,y1,zt-.02],[.04,y2-.15,zt-lean-.02],[-.04,y2-.15,zt-lean-.02],P.redHot,[0,1,0]);
 const L=Math.hypot(hw-tw,zt-z1),ry=Math.atan2(zt-z1,hw-tw),rx=-Math.atan2(lean,y2-y1),ym=.8,zf=t=>-lean*(t-y1)/(y2-y1),BW=L-.2;
 // the LEFT blade: a torn length of hazard barrier welded across it, a rust patch and the trophy above it
 const band=(q,x0,x1)=>{if(!lite)return plate(q,(x0+x1)/2,0,x1-x0,.86,P.hazard,{haz:Math.max(3,Math.round((x1-x0)*3)),t:.05,bolts:0,grime:0});q.quad([x0,0,.02],[x1,0,.02],[x1,.86,.02],[x0,.86,.02],P.hazard,[0,0,-1]);
   const n=Math.max(2,Math.round((x1-x0)*1.3));for(let k=0;k<n;k++){const xa=x0+.1+k*(x1-x0)/n;q.quad([xa,0,.03],[xa+.3,0,.03],[Math.min(x1,xa+.6),.86,.03],[xa+.3,.86,.03],P.hazardD,[0,0,-1]);}};
 b.at(-(hw+tw)/2,ym,(z1+zt)/2+zf(ym)+.012,-ry,q=>{band(q,-BW/2,BW*.2);
  if(lite)q.quad([-.9,1.0,.02],[.3,1.0,.02],[.3,1.56,.02],[-.9,1.56,.02],P.rust,[0,0,-1]);
  else{plate(q,.2,.98,1.1,.6,P.rust,{t:.05});trophy(q,-.78,1.02,.62,.44,sd);vein(q,[BW/2-.05,1.2,.03],[BW*.2+.1,.5,.03],[0,0,1],{seed:sd+6,r:.12});if(q.hi)scorch(q,.75,.5,.4,sd);}},rx);
 // the RIGHT blade: three patch plates (oxide, bare steel, one pale), and the thick root out of the seam across them
 b.at((hw+tw)/2,ym,(z1+zt)/2+zf(ym)+.012,ry,q=>{
  if(lite){q.quad([-.95,-.1,.02],[.0,-.1,.02],[.0,.86,.02],[-.95,.86,.02],pick(H,sd),[0,0,-1]);q.quad([-.6,.98,.02],[.6,.98,.02],[.6,1.56,.02],[-.6,1.56,.02],pick(P.plateSet,sd),[0,0,-1]);}
  else{plate(q,-.5,-.1,1.0,.98,pick(H,sd),{t:.06});plate(q,.56,.1,.92,.76,P.ironL,{t:.05});plate(q,.1,.98,1.24,.58,pick(P.plateSet,sd),{t:.05});if(q.hi)scorch(q,.6,.4,.36,sd+2);}
  if(!lite)vein(q,[-BW/2+.05,.9,.03],[BW/2-.4,1.3,.03],[0,0,1],{seed:sd+5,r:.13,low:1});},rx);
}
function bruteHull(b,o){const sd=o.seed|0,hi=b.hi,hull=P.hull,hl=P.hullL,dk=P.hullD,st=P.iron,S=P.plateSet,H=P.hullSet,R=K.rect,CZ=-2.15;
 const W=[[-3.0,.5,.47],[-2.0,.5,.47],[-1.0,.5,.47],[0,.5,.47],[.74,.94,.3],[-3.45,.9,.3]];
 for(const s of [-1,1])track(b,s,1.5,.82,-3.9,1.3,1.4,{cf:.7,hf:.78,cr:.55,hr:.66,wheels:W,wt:.05,lowSkip:[4,5],hub:P.rust});
 cb(b,0,.36,-1.35,2.2,.55,4.9,P.ironD);
 xpr(b,[[-3.88,.7],[.8,.65],[1.32,1.0],[1.28,1.5],[.7,2.05],[-3.88,2.05]],-1.1,1.1,i=>i===0?null:i===3?hl:i===2?tint(hl,1.1,.01):i===4?hull:dk,{cap:dk});
 blk(b,1.5,1.42,-1.33,.84,.42,5.1,pick(H,sd),{ch:.05});blk(b,-1.5,1.42,-1.33,.84,.42,5.1,pick(H,sd+1),{ch:.05});
 // two long patch skirts a side (one of the four pale, one bare steel)
 const SK=[[-2.75,2.1,.8],[-.55,2.1,.72]],MR=[pick(H,sd+2),pick(S,sd+1)],ML=[P.ironL,pick(H,sd+3)];
 for(const s of [-1,1])SK.forEach(([z,w,y0],k)=>side(b,s,1.915,y0,z,q=>{plate(q,0,0,w,1.8-y0,(s>0?MR:ML)[k],{t:.06});if(hi&&k===(s>0?0:1))scorch(q,.4,.5,.36,sd+k);}));
 // the casemate: patch panels welded over its corners, the driver's dead glass (a dim red behind it)
 const CM=[pick(H,sd+2),P.ironL,pick(H,sd),pick(H,sd+1)];
 b.loft([{p:R(2.1,2.9,.36,0,CZ),y:2.05},{p:R(1.84,2.5,.3,0,CZ),y:2.6}],(r,i)=>i%2?CM[(i-1)/2]:(i===4?hl:i===0?dk:hull),{topMat:dk});
 b.at(0,2.2,CZ+1.4,0,q=>deadGlass(q,0,0,1.1,.28,{seed:sd+1,cracks:0,glow:P.redDim}),-.35);
 // the stern: a louvred grille glowing red, two fat stacks
 stern(b,0,.8,-3.89,q=>vent(q,0,0,1.8,.7,5,{low:1,frame:P.ironD}));
 for(const s of [-1,1])stack(b,[[s*.86,2.05,-3.46],[s*.9,3.5,-3.52],[s*.98,4.4-(s>0?0:.3),-3.66]],.17,s>0?P.ironL:P.rust,{glow:P.redLow});
 // loot on the sponsons: one big crate a side at the stern, fuel drums, a sack
 for(const s of [-1,1])crate(b,s*1.5,1.84,-3.2,.8,.56,1.0,s*.06,{m:s>0?P.crate:P.crateD,mark:s>0?P.gold:P.flagLDF2});
 for(let k=0;k<2;k++)b.cyl(1.5,1.84,-2.1+k*.6,.27,.66,k?P.ironL:P.rust,{n:hi?8:5,topMat:P.ironD});
 sack(b,-1.5,1.84,-2.0,.36,.58,{rot:.5,lz:-.05,m:P.sackL});
 // ---- THE RAM ----
 // the beam out of the glacis and the two push girders
 ab(b,0,.85,1.85,1.16,1.1,2.3,P.rust,.1);cb(b,0,.81,1.2,1.26,1.18,.22,P.ironD);
 for(const s of [-1,1]){girder(b,[s*.95,1.95,.5],[s*1.9,2.3,1.86],.15,P.rust);girder(b,[s*1.3,1.0,1.25],[s*2.2,.9,1.88],.13,P.ironD);}
 ramHead(b,o,false);
 // the growth: roots along the beam, the deck and a sponson (TOP faces)
 vein(b,[.12,1.98,2.7],[-.2,1.98,.85],[0,1,0],{seed:sd+8,low:1});vein(b,[-1.5,1.87,-1.3],[-1.42,1.87,1.0],[0,1,0],{seed:sd+9,r:.11,sp:.2,low:1});
 if(hi)vein(b,[.6,2.08,-.55],[.35,2.08,.6],[0,1,0],{seed:sd+4,r:.1});
 // red that survives shade: a glowing strip under the skirts of both flanks, across the stern, and along the ram's cutting edge
 for(const s of [-1,1])skirt(b,[[s*1.99,.6,-3.85],[s*1.99,.6,1.2]],.15,[0,.7,-1.3],{lean:.04});skirt(b,[[-1.0,.56,-3.9],[1.0,.56,-3.9]],.14,[0,.6,0]);
 skirt(b,[[-(RAM.hw-.06),.3,RAM.z1+RAM.lip],[-RAM.tw,.3,RAM.zt+RAM.lip-.02],[RAM.tw,.3,RAM.zt+RAM.lip-.02],[RAM.hw-.06,.3,RAM.z1+RAM.lip]],.16,[0,.3,1.9],{lean:.05});
}
function bruteGun(b,o){const sd=o.seed|0,hi=b.hi,R=K.rect,H=P.hullSet,n=hi?10:6,nb=hi?8:5,y=.4;
 // small and plain (critic round 2): no gold ring, no gold frame, no glowing ring; the ram is what this machine is
 b.cyl(0,0,0,.8,.16,P.ironD,{n,top:false});
 const CM=[pick(H,sd+2),P.ironL,pick(H,sd+1),pick(H,sd)];
 b.loft([{p:R(1.5,1.6,.3),y:.16},{p:R(1.66,1.76,.34),y:.4},{p:R(1.3,1.4,.28),y:.66}],(r,i)=>r===1?(i%2?P.hullL:P.hull):(i%2?CM[(i-1)/2]:P.hull),{topMat:P.hullD});
 ab(b,0,.2,.8,.7,.4,.26,P.ironD,.05);b.tube([0,y,.9],[0,y,1.46],.17,P.ironD,{n:nb});b.tube([0,y,1.4],[0,y,1.6],.22,P.iron,{n:nb,caps:true});zdisc(b,0,y,1.606,.13,nb,P.weld);
 // a hatch with a dead periscope, loot on the roof
 b.cyl(-.3,.66,-.15,.26,.1,P.ironD,{n:hi?8:5,topMat:P.iron});cb(b,-.3,.76,.02,.2,.12,.12,P.ironD);b.quad([-.38,.79,.082],[-.22,.79,.082],[-.22,.86,.082],[-.38,.86,.082],P.redDim,[-.3,.8,0]);
 if(hi)crate(b,.32,.66,-.24,.56,.3,.5,.2,{mark:P.flagLDF2});
}
// the town Wrecker (one piece, at most the 282 triangles it had): the narrow oxide hull, the wide welded ram with its glowing core
function bruteTown(b,o){const sd=o.seed|0,H=P.hullSet,R=K.rect,CZ=-2.15;
 for(const s of [-1,1])track(b,s,1.5,.82,-3.9,1.3,1.4,{cf:.7,hf:.78,cr:.55,hr:.66,lod:0});
 xpr(b,[[-3.88,.7],[.8,.65],[1.32,1.0],[.7,2.05],[-3.88,2.05]],-1.1,1.1,i=>i===0?null:i===2?P.hullL:P.hull,{cap:P.hullD});
 cb(b,1.5,1.42,-1.33,.84,.42,5.1,pick(H,sd));cb(b,-1.5,1.42,-1.33,.84,.42,5.1,pick(H,sd+1));
 b.loft([{p:R(2.1,2.9,0,0,CZ),y:2.05},{p:R(1.84,2.5,0,0,CZ),y:2.6}],(r,i)=>i===1?P.ironL:i===3?pick(H,sd+2):P.hull,{topMat:P.hullD});
 b.quad([-.9,.8,-3.9],[.9,.8,-3.9],[.9,1.5,-3.9],[-.9,1.5,-3.9],P.red,[0,1,0]);
 b.at(0,2.6,CZ,0,q=>{q.loft([{p:R(1.66,1.76,.34),y:.16},{p:R(1.3,1.4,.28),y:.66}],(r,i)=>i%2?pick(H,sd+i):P.hull,{topMat:P.hullD});q.tube([0,.4,.8],[0,.4,1.6],.2,P.ironD,{n:4});});
 cb(b,0,.85,1.85,1.16,1.1,2.3,P.rust);ramHead(b,o,true);
 for(const s of [-1,1]){b.tube([s*.95,1.95,.5],[s*1.9,2.3,1.86],.16,P.rust,{n:3});b.tube([s*.86,2.05,-3.46],[s*.96,4.0,-3.62],.19,s>0?P.ironL:P.rust,{n:3});
  cb(b,s*1.5,1.84,-3.2,.8,.62,1.0,s>0?P.crate:P.sackL);b.quad([s*2.03,.6,-3.85],[s*2.03,.6,1.2],[s*1.99,.78,1.2],[s*1.99,.78,-3.85],P.redDim,[0,.7,0]);}
}

// ------------------------------------------------------------------ par-drone: the stolen drone --------------------------
// 2.8 x 1.2 x 3 (it flies: y 0 .. 1.2). A human quad-rotor that used to belong to somebody else, a looted crate slung under
// the belly in a net. The turning part is a twin gun under the chin.
// 5E-2d2 critic round 2 ("rotors are static solid discs and the glow washes out the body"; the repaint): the fuselage is
// oxide red-brown patchwork with ONE pale stolen panel and a small scorched flag panel; the rotor guards are thin HOOPS
// now (they were ducts 0.17 m deep: side on, four solid slabs) round thin dark blades, and the style draws a faint blurred
// disc in each (S.drone); the HEART was the dead sensor canopy: the nose and the collar behind it glowed red.
// 5E-2d2 critic round 3 ("its nose is one round glowing red lamp: still a cyclops eye"; the owner's list of what goes names
// "a drone with an eye"): NO lamp in the nose. The nose is a dead, dark canopy under a patch plate, and slung under it on
// a yoke hangs a stolen CAMERA: a rectangular dark housing with TWO small pale lenses side by side under a visor, a wide
// one and a small one beside a gold sensor strip (seen in the game: two equal lenses read as a pair of eyes; a wide lens,
// a small lens and a strip read as a camera module). The infection glows where it has got in: the
// SEAMS (the collar behind the nose and two panel joints round the fuselage, the spine and flank roots, the belly's
// edges) and the four ROTOR HUBS (each motor's cap and a band under it). The town model the same.
const DRONE_PIVOT=[0,.42,.66];
const ring8=(w,h,ch,yc,z)=>{const x=w/2,y=h/2,c=Math.min(ch,x*.9,y*.9);return [[-x+c,yc-y,z],[x-c,yc-y,z],[x,yc-y+c,z],[x,yc+y-c,z],[x-c,yc+y,z],[-x+c,yc+y,z],[-x,yc+y-c,z],[-x,yc-y+c,z]];};
// a rotor guard: a short open duct (outside, inside and both rims), n sides
function duct(b,x,y,z,r,h,m,o={}){const n=o.n||(b.hi?10:6),ri=r-(o.w||.05),mi=tint(m,.55),rim=tint(m,1.3,.012);for(let i=0;i<n;i++){const a0=i/n*TAU,a1=(i+1)/n*TAU,c0=Math.cos(a0),s0=Math.sin(a0),c1=Math.cos(a1),s1=Math.sin(a1),mx=x+(c0+c1)*r,mz=z+(s0+s1)*r,
   A=[x+c0*r,y,z+s0*r],B=[x+c1*r,y,z+s1*r],C=[x+c1*r,y+h,z+s1*r],D=[x+c0*r,y+h,z+s0*r],E=[x+c0*ri,y,z+s0*ri],F=[x+c1*ri,y,z+s1*ri],G=[x+c1*ri,y+h,z+s1*ri],H=[x+c0*ri,y+h,z+s0*ri];
  b.quad(A,B,C,D,m,[x,y+h/2,z]).quad(E,F,G,H,mi,[mx,y+h/2,mz]).quad(D,C,G,H,rim,[x,y-9,z]);if(b.hi)b.quad(A,B,F,E,mi,[x,y+9,z]);}return b;}
// rotor blades: flat bars through the hub at height y (drawn on both faces)
function rotor(b,x,y,z,r,a,m,n=2){for(let k=0;k<n;k++){const an=a+k*PI/n,c=Math.cos(an),s=Math.sin(an),w=.045,V=(t,u)=>[x+c*t-s*u,y,z+s*t+c*u],Q=[V(-r,-w),V(r,-w*.6),V(r,w*.6),V(-r,w)];b.quad(Q[0],Q[1],Q[2],Q[3],m,[x,y-9,z]).quad(Q[0],Q[1],Q[2],Q[3],tint(m,.7),[x,y+9,z]);}return b;}
const DRONE_ROTORS=[[1,1],[-1,1],[1,-1],[-1,-1]].map(([sx,sz])=>[sx*.94,.865,sz*.98,.42]);   // hub x, y, z and blade radius (model space): S.drone lays a blurred disc on each
function droneHull(b,o){const sd=o.seed|0,hi=b.hi,hull=P.hull,hl=P.hullL,st=P.iron,H=P.hullSet;
 // the fuselage: oxide patchwork over a dark belly, ONE pale stolen panel on the right flank; the HEART is the dead sensor canopy
 const RG=[ring8(.36,.2,.06,.66,-.96),ring8(.66,.42,.1,.65,-.7),ring8(.74,.46,.11,.63,.32),ring8(.6,.36,.1,.6,.68),ring8(.58,.34,.1,.6,.74),ring8(.3,.16,.05,.54,1.0)];
 skin(b,RG,(r,i)=>{if(i===0||i===1||i===7)return r===4?tint(P.ironD,1.3):P.ironD;if(r===0)return i===4?tint(st,1.2):st;if(r===3)return P.red;if(r===4)return i===4?pick(H,sd+3):P.ironD;
   if(r===1)return i===4?hull:i===3||i===5?hl:i===2?pick(H,sd):pick(H,sd+2);return i===4?hull:i===3||i===5?hl:i===2?P.plateMil:pick(H,sd+1);},[0,.63,0]);
 fan(b,RG[0],P.ironD,[0,.66,0]);fan(b,RG[5],P.ironD,[0,.54,0]);
 // the seams: two panel joints round the fuselage (top and flanks) where the growth glows through
 for(const [w,h,ch,z] of [[.75,.47,.11,.3],[.67,.43,.1,-.69]])skin(b,[ring8(w,h,ch,.635,z-.022),ring8(w,h,ch,.635,z+.022)],(r,i)=>i===0||i===1||i===7?null:P.redDim,[0,.63,z]);
 // the camera: a dark rectangular housing on a yoke under the nose, two pale lenses in dark rims under a visor
 b.at(0,.425,.99,0,q=>{cb(q,0,-.085,0,.4,.17,.2,P.ironD,{bot:1});const pale=tint(P.plateMil,1.18,.02);
  zdisc(q,-.095,0,.1004,.072,hi?8:6,P.weld);zdisc(q,-.095,0,.103,.05,hi?8:6,pale);zdisc(q,.05,.012,.1004,.048,6,P.weld);zdisc(q,.05,.012,.103,.03,6,pale);
  q.quad([.115,-.05,.102],[.17,-.05,.102],[.17,.05,.102],[.115,.05,.102],P.goldD,[0,0,-9]);
  if(hi){q.quad([-.22,.09,.06],[.22,.09,.06],[.22,.072,.17],[-.22,.072,.17],P.iron,[0,-1,0]);cb(q,0,-.05,-.13,.1,.1,.08,P.goldD);}});
 for(const s of [-1,1])b.tube([s*.2,.58,.88],[s*.2,.47,.96],.022,st,{n:3});
 stern(b,0,.595,-.965,q=>vent(q,0,0,.24,.13,2,{low:1,f:0}));
 side(b,1,.34,.52,-.3,q=>trophy(q,0,0,.4,.24,sd));
 if(hi){side(b,-1,.372,.5,-.3,q=>plate(q,0,0,.36,.26,P.rust,{t:.025,joint:.02}));deck(b,0,.862,-.2,q=>plate(q,.13,-.22,.3,.44,P.ironL,{t:.025,joint:.02}));
  for(const s of [-1,1])trim(b,[s*.235,.865,-.68],[s*.265,.865,.3],.018,P.goldD);
  for(let k=0;k<3;k++)b.quad([-.2,.866,.02+k*.09],[.02,.866,.02+k*.09],[.06,.866,.06+k*.09],[-.16,.866,.06+k*.09],P.hazard,[0,0,0]);}
 // four arms (one replaced with a rust girder), motors, thin dark blades in thin guard hoops that never matched (one torn off)
 const RT=[P.goldD,pick(H,sd),null,P.ironL];
 DRONE_ROTORS.forEach(([hx,ry,hz2,rr],k)=>{const gm=RT[k],sx=Math.sign(hx),sz=Math.sign(hz2),ax=sx*.3,az=sz>0?.24:-.52;
  if(!gm)girder(b,[ax,.68,az],[hx,.68,hz2],.055,P.rust);else b.tube([ax,.68,az],[hx,.68,hz2],.055,st,{n:hi?5:3});
  b.cyl(hx,.54,hz2,.1,.34,P.ironD,{n:hi?7:5,bot:true,topMat:P.red});b.cyl(hx,.79,hz2,.114,.05,P.red,{n:hi?7:5,top:false});   // the hub glows (critic round 3)
  rotor(b,hx,ry,hz2,rr-.03,.5+sx+sz*.3,P.ironD,2);
  if(gm){duct(b,hx,.8,hz2,.45,.05,gm,{w:.04,n:hi?10:6});if(hi)for(const a of [.8,2.9,5.0])b.tube([hx+Math.cos(a)*.1,.76,hz2+Math.sin(a)*.1],[hx+Math.cos(a)*.42,.81,hz2+Math.sin(a)*.42],.016,st,{n:3});}
  else if(hi){b.tube([hx,.7,hz2],[hx+.3,.72,hz2-.26],.025,P.rust,{n:3});b.tube([hx+.3,.72,hz2-.26],[hx+.36,.86,hz2-.2],.025,P.rust,{n:3});b.tube([hx,.7,hz2],[hx-.1,.72,hz2-.4],.025,P.rust,{n:3});}});
 // the loot: a crate slung under the belly in a net, a sack at the tail
 crate(b,0,.09,-.12,.52,.31,.46,.2,{mark:P.flagLDF2,m:sd%2?P.crateD:P.crate});
 if(hi){net(b,0,.09,-.12,.62,.36,.56,3);for(const [x,z] of [[-.3,.14],[.3,.14],[-.3,-.38],[.3,-.38]])b.tube([x*.8,.38,z],[x,.5,z],.016,P.strap,{n:3});sack(b,.04,.14,-.62,.14,.3,{rot:1,m:P.sackL});}
 // a whip aerial with a stolen pennant; the growth: a root from the canopy down the spine, two down the flanks
 pole(b,[-.16,.86,-.56],[-.22,1.18,-.72],.014,st,0);b.at(-.21,1.14,-.7,PI+.3,q=>{const m=pick(P.flagSet,sd+1);for(const z of [-9,9])q.tri([0,0,0],[.3,-.06,0],[0,-.15,0],m,[0,0,z]);});
 vein(b,[.06,.865,.62],[-.1,.865,-.5],[0,1,0],{seed:sd+2,r:.05,amp:.07,sp:.15,low:1});
 if(hi){vein(b,[.22,.86,.6],[.385,.66,.1],[1,.7,0],{seed:sd+3,r:.04,amp:.04,sp:.08});vein(b,[-.2,.86,-.3],[-.345,.66,-.72],[-1,.7,0],{seed:sd+4,r:.04,amp:.04,sp:.08});}
 // red that survives shade: a glowing strip along both edges of the belly
 for(const s of [-1,1])skirt(b,[[s*.37,.44,-.66],[s*.37,.44,.3]],.07,[0,.6,0],{lean:.02});
}
function droneGun(b,o){const hi=b.hi;b.cyl(0,-.1,0,.1,.1,P.ironD,{n:hi?7:5,bot:true,top:false});cb(b,0,-.18,.04,.17,.09,.22,P.hullD,{bot:1});
 for(const s of [-1,1]){b.tube([s*.05,-.12,.1],[s*.05,-.12,.46],.022,P.ironD,{n:hi?5:3});if(hi)b.tube([s*.05,-.12,.42],[s*.05,-.12,.475],.032,P.goldD,{n:5,caps:true});}
 if(hi)b.quad([-.03,-.13,.152],[.03,-.13,.152],[.03,-.17,.152],[-.03,-.17,.152],P.red,[0,-.15,0]);
}
// the town drone (one piece; 136 triangles: critic round 3 took the glowing nose off and added the camera box and the four
// glowing hubs, it had 116): the oxide fuselage with a dark nose, the camera under it, a glowing spine seam and stern,
// dark rotor discs in thin coloured rims with a red hub
function droneTown(b,o){const sd=o.seed|0,H=P.hullSet,pf=[[-.96,.5],[.74,.42],[1.0,.52],[.72,.84],[-.7,.86],[-.96,.72]];
 xpr(b,pf,-.37,.37,i=>i===0?P.ironD:i===1?P.hullD:i===2?P.ironD:i===3?P.hull:i===4?P.hullL:P.red,{capA:false,capB:false});
 fan(b,pf.map(p=>[-.37,p[1],p[0]]),pick(H,sd),[0,.64,0]);fan(b,pf.map(p=>[.37,p[1],p[0]]),P.plateMil,[0,.64,0]);
 b.quad([-.12,.868,-.6],[.12,.868,-.6],[.12,.865,.5],[-.12,.865,.5],P.red,[0,0,0]);
 cb(b,0,.26,.88,.42,.17,.2,P.ironD,{bot:1});b.quad([-.17,.29,.982],[-.03,.29,.982],[-.03,.41,.982],[-.17,.41,.982],P.plateMil,[0,.35,0]);b.quad([.05,.32,.982],[.12,.32,.982],[.12,.39,.982],[.05,.39,.982],P.plateMil,[0,.35,0]);
 const HX=(x,y,z,r,rot)=>Array.from({length:6},(_,i)=>{const a=i/6*TAU+rot;return [x+Math.cos(a)*r,y,z+Math.sin(a)*r];});
 [P.goldD,pick(H,sd),P.rust,P.ironL].forEach((gm,k)=>{const [hx,,hz2]=DRONE_ROTORS[k],sx=Math.sign(hx),sz=Math.sign(hz2);b.tube([sx*.3,.66,sz>0?.24:-.52],[hx,.7,hz2],.07,P.iron,{n:3});
  fan(b,HX(hx,.86,hz2,.46,.3),gm,[hx,-9,hz2]);fan(b,HX(hx,.875,hz2,.4,.3),P.ironD,[hx,-9,hz2]);fan(b,HX(hx,.8,hz2,.46,.3),P.ironD,[hx,9,hz2]);
  const a=.5+sx+sz*.3,c=Math.cos(a)*.36,s=Math.sin(a)*.36,u=.045;b.quad([hx-c+s*u,.89,hz2-s-c*u],[hx+c+s*u,.89,hz2+s-c*u],[hx+c-s*u,.89,hz2+s+c*u],[hx-c-s*u,.89,hz2-s+c*u],P.ironL,[hx,-9,hz2]);
  b.quad([hx-.1,.895,hz2-.1],[hx+.1,.895,hz2-.1],[hx+.1,.895,hz2+.1],[hx-.1,.895,hz2+.1],P.red,[hx,-9,hz2]);});
 cb(b,0,.09,-.12,.52,.33,.46,P.crate,{bot:1});
}

// ------------------------------------------------------------------ the town models -------------------------------------
// One piece, big shapes, two or three glow accents, the same on HIGH and LOW: the town raid draws them instanced (up to 80
// raiders, 48 sentinels, 40 drones, 160 Grabbers and 16 Wreckers at once). Each is drawn at its world proportions and then
// fitted to the footprint the town raid has always used (TOWN: width, height, length in metres; the drone is centred on
// y = 0 because the town view lifts it), so it does NOT have to fit the world slot box.
const TOWN={raider:[3.4,2.9,4.4],sentinel:[5.2,4.6,6.8],swarm:[1.6,1.1,2.2],brute:[6.8,5.4,7.6],drone:[3.4,1,2.6]};
function fit(b,size,centred){const [w,h,d]=size,lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const B of [b.buf.main,b.buf.det])for(let i=0;i<B.P.length;i+=3)for(let k=0;k<3;k++){const v=B.P[i+k];if(v<lo[k])lo[k]=v;if(v>hi[k])hi[k]=v;}
 const sx=w/2/Math.max(-lo[0],hi[0]),sy=h/(hi[1]-lo[1]),sz=d/2/Math.max(-lo[2],hi[2]),y0=centred?-h/2:0;
 for(const B of [b.buf.main,b.buf.det])for(let i=0;i<B.P.length;i+=3){B.P[i]*=sx;B.P[i+1]=(B.P[i+1]-lo[1])*sy+y0;B.P[i+2]*=sz;const nx=B.N[i]/sx,ny=B.N[i+1]/sy,nz=B.N[i+2]/sz,l=Math.hypot(nx,ny,nz)||1;B.N[i]=nx/l;B.N[i+1]=ny/l;B.N[i+2]=nz/l;}}
// 5E-2d2 critic round 2 (the unload in the drill: "units 20 px of yellow on sand, no red on LOW"): the town Hoard Fortress was
// still the pale bone-and-khaki machine under two big blue flags (the first repaint missed it). It is oxide red-brown like
// the world's now: lit glacis, shaded flanks, ONE pale skirt slab and one pale turret slab, the gold parapet and cannon,
// the turret ring glowing red (the heart), a red stern vent, a glowing skirt strip under each flank (two quads more than
// it had: 232 triangles), and the two trophy flags in conquered settlers' colours (never the humans' blue).
function sentinelTown(b,o){const sd=o.seed|0,S=P.plateSet,H=P.hullSet,R=K.rect;
 for(const s of [-1,1])track(b,s,1.82,1.0,-2.8,2.72,1.3,{cf:.7,hf:.72,cr:.55,hr:.62,lod:0});
 xpr(b,[[-2.8,.65],[2.3,.6],[2.82,1.0],[1.95,2.0],[-2.8,2.0]],-1.34,1.34,i=>i===0?null:i===2?P.hullL:i===3?P.hull:P.hullD,{cap:P.hullD});
 cb(b,1.83,1.3,-.05,1.0,.45,5.45,pick(H,sd+2));cb(b,-1.83,1.3,-.05,1.0,.45,5.45,pick(H,sd));
 const SM=[pick(H,sd+1),pick(S,sd),pick(H,sd+3),P.ironL,pick(H,sd)];
 for(const s of [-1,1]){for(let k=0;k<3;k++){const z0=-2.62+k*1.78;b.quad([s*2.34,.72-k%2*.1,z0],[s*2.34,.72-k%2*.1,z0+1.66],[s*2.34,1.72,z0+1.66],[s*2.34,1.72,z0],SM[(k+(s>0?0:2))%5],[0,1,0]);}
  b.quad([s*2.4,.46,-2.7],[s*2.4,.46,2.6],[s*2.35,.64,2.6],[s*2.35,.64,-2.7],P.redDim,[0,.6,0]);}
 b.quad([-1.2,1.13,2.74],[1.2,1.13,2.74],[1.2,1.93,2.045],[-1.2,1.93,2.045],pick(S,sd+2),[0,-2,0]);
 b.quad([-1.0,.76,-2.81],[1.0,.76,-2.81],[1.0,1.34,-2.81],[-1.0,1.34,-2.81],P.red,[0,1,0]);
 b.at(0,2.0,-.25,0,q=>{const CM=[pick(H,sd+1),pick(S,sd+1),pick(H,sd+2),P.ironL];
  q.loft([{p:R(3.3,2.8,.5),y:.2},{p:R(4.0,3.3,.62),y:.68},{p:R(3.86,3.16,.6),y:1.72},{p:R(3.1,2.5,.5),y:2.1}],(r,i)=>r===0?P.red:r===2?P.gold:(i%2?CM[(i-1)/2]:i===0?P.hullD:P.hull),{topMat:P.hullD});
  cb(q,0,.3,1.86,1.7,.9,.4,P.ironD);q.tube([0,.72,2.05],[0,.72,3.02],.34,P.ironD,{n:5});q.tube([0,.72,2.96],[0,.72,3.22],.46,P.gold,{n:5,caps:true});
  cb(q,.55,2.1,-.5,.95,.6,.74,P.crate);cb(q,-.5,2.1,.3,.7,.46,.7,P.sackL);});
 for(const s of [-1,1]){b.tube([s*2.0,1.75,-2.6],[s*2.0,4.7,-2.6],.06,P.ironD,{n:3});const m=pick(P.flagSet,[1,3,4][(sd+(s>0?0:1))%3]);for(const z of [-9,9])b.quad([s*2.0,4.66,-2.6],[s*1.0,4.66,-2.6],[s*1.0,3.6,-2.6],[s*2.0,3.6,-2.6],m,[0,4,-2.6+z]);}
}

// ------------------------------------------------------------------ the generals -----------------------------------------
// A general (o.cmd) is the same unit made unmistakable: a tall STANDARD above everything else on it (a gold-collared pole, a
// yard, a banner in the doctrine colour, and on top a glowing 3D emblem whose SHAPE is the doctrine's own), doctrine-colour
// light rails along both flanks, shoulder plates painted in the doctrine colour, and more gold. Never the Parasite red.
const DOCTRINE={shield:0x48d8ff,ambush:0xffb347,artillery:0xf2f4ff,carrier:0x8dff3a,plasma:0xb07bff};
// (the solid shader shows colour x 2.3 at full emission: these keep the doctrine's own hue instead of burning out to white)
const doc=o=>{const hex=DOCTRINE[o.cmd];if(typeof hex!=='number')return null;const c=K.col(hex),M=(k,a)=>({c:[c[0]*k,c[1]*k,c[2]*k],a,j:0});return {glow:M(.52,1),soft:M(.34,1),cloth:M(.4,1),paint:M(.4,.86)};};
// the emblems: about 1.1 across, centred on the origin, readable from every side
const EMBLEM={
 // shield: a hex shield (two crossed, so it never turns edge-on): a gold rim, a glowing field, a gold boss
 shield(q,D){const hx=(r,z)=>Array.from({length:6},(_,i)=>{const a=i/6*TAU+HP;return [Math.cos(a)*r,Math.sin(a)*r*1.1,z];});
  for(const ry of [0,HP])q.at(0,0,0,ry,f=>{const A=hx(.58,-.06),B=hx(.58,.06);skin(f,[A,B],P.gold,[0,0,0]);fan(f,B,P.goldD,[0,0,-1]);fan(f,A,P.goldD,[0,0,1]);
   for(const s of [-1,1]){fan(f,hx(.47,s*.075),D.glow,[0,0,-s]);fan(f,hx(.15,s*.1),P.gold,[0,0,-s]);}});},
 // ambush: crossed blades (two pairs at right angles): glowing blades, gold guards. 5E-2d2 critic round 3 ("the crossed
 // blades are thin and vanish at 1366x768"): the blades are 1.8 times as wide (0.3 m), the guards and pommels to match, and
 // each pair lies on a DARK BACKING DISC in a thin gold rim (drawn on both of its faces), so the amber X has something to
 // stand against from every side
 ambush(q,D){const dn=q.hi?10:7,dk=(r,z)=>Array.from({length:dn},(_,i)=>{const a=i/dn*TAU+.3;return [Math.cos(a)*r,Math.sin(a)*r-.03,z];});
  for(const ry of [0,HP])q.at(0,0,0,ry,f=>{for(const e of [-1,1]){fan(f,dk(.74,e*.008),P.gold,[0,0,-e*9]);fan(f,dk(.66,e*.02),P.ironD,[0,0,-e*9]);
    for(const s of [-1,1])f.at(0,-.04,e*(.04+s*.008),0,g=>{const one=(pts,m,dz=0)=>fan(g,pts.map(p=>[p[0],p[1],dz]),m,[0,0,-e*9]);
     one([[-.15,-.2],[.15,-.2],[.125,.42],[0,.63],[-.125,.42]],D.glow);one([[-.28,-.31],[.28,-.31],[.28,-.19],[-.28,-.19]],P.gold,e*.005);
     one([[-.07,-.5],[.07,-.5],[.07,-.31],[-.07,-.31]],P.ironL);one([[-.11,-.6],[.11,-.6],[.11,-.49],[-.11,-.49]],P.gold,e*.005);},0,s*.72);}});},
 // artillery: a trio of shells standing nose up: gold cases, glowing warheads
 artillery(q,D){const n=q.hi?7:5;for(const [x,z,y] of [[0,-.2,.12],[-.27,.14,-.04],[.27,.14,-.04]]){q.cyl(x,y-.58,z,.17,.07,P.goldD,{n,bot:true,top:false});q.cyl(x,y-.52,z,.15,.36,P.gold,{n,top:false});q.cyl(x,y-.16,z,.15,.3,D.glow,{n,top:false});q.cyl(x,y+.14,z,.15,.34,D.glow,{n,r2:.035,topMat:P.gold});}},
 // carrier: a winged drone. 5E-2d2 critic round 2 ("the carrier's emblem a filled shape": two thin raised wings read as a
 // bare Y on a stick at phone size): a FILLED swept delta seen from above (nose up, a notch in the tail), two crossed so it
 // never turns edge-on: a gold plate, the glowing wing on both faces a step inside it, a gold spine and two glowing tail fins
 carrier(q,D){const dl=(k,z)=>[[[0,.7*k,z],[-.78*k,-.4*k,z],[0,-.14*k,z]],[[0,.7*k,z],[0,-.14*k,z],[.78*k,-.4*k,z]]];
  for(const ry of [0,HP])q.at(0,-.04,0,ry,f=>{for(const s of [-1,1]){for(const t of dl(1,s*.03))f.tri(t[0],t[1],t[2],P.gold,[0,0,-s]);for(const t of dl(.8,s*.05))f.at(0,.01,0,0,g=>g.tri(t[0],t[1],t[2],D.glow,[0,0,-s]));
    fan(f,[[0,.5,s*.07],[.07,.1,s*.07],[0,-.2,s*.07],[-.07,.1,s*.07]],P.gold,[0,0,-s]);}});
  q.tube([0,-.66,0],[0,-.16,0],.05,P.gold,{n:4});},
 // plasma: an orb in a cage. 5E-2d2 critic round 2 ("the orb larger": a 0.68 m ball behind six gold bars was a dot at phone
 // size): the ball is 1 m across, the cage four thin bars (three on LOW) standing clear of it, so the glow is the shape
 plasma(q,D){const n=q.hi?4:3;q.ball(0,0,0,.5,D.glow,!q.hi);q.cyl(0,-.66,0,.24,.1,P.gold,{n:n+3,bot:true});q.cyl(0,.56,0,.24,.1,P.gold,{n:n+3,bot:true});
  for(let i=0;i<n;i++){const a=i/n*TAU+.4,c=Math.cos(a)*.6,s=Math.sin(a)*.6;q.tube([c*.4,-.6,s*.4],[c,-.24,s],.026,P.gold,{n:3});q.tube([c,-.24,s],[c,.24,s],.026,P.gold,{n:3});q.tube([c,.24,s],[c*.4,.6,s*.4],.026,P.gold,{n:3});}}};
// g = {pole:[x, y, z] the foot of the standard, top: the emblem's centre height, s: its scale, rails:[[x, y, z0, z1]...],
// pads:[[x, y, z, w, d]...] (both mirrored), gold: more trim}
// 5E-2d2 critic round 2 ("a sail on every general, the Hoard Fortress too": its standard stood on the stern deck, behind the
// hoard, and from the front only the tip of the emblem showed): a unit's g.gun = {pole, top, s} plants the standard on the
// TURRET instead (the gun's own frame; it turns with the gun), where the hoard steps down.
function standard(b,o,g){const D=doc(o);if(!D)return;const hi=b.hi,s=g.s,[px,py,pz]=g.pole,top=g.top,yy=top-.74*s,n=hi?6:4;
 b.cyl(px,py,pz,.17*s,.16*s,P.gold,{n:hi?8:5});b.tube([px,py,pz],[px,top-.6*s,pz],.06*s,P.ironD,{n,r2:.05*s});
 b.cyl(px,top-.7*s,pz,.13*s,.12*s,P.gold,{n:hi?8:5,bot:true});
 if(hi)for(let y=py+.7;y<yy-1.5*s;y+=.7)b.cyl(px,y,pz,.085*s,.07,P.gold,{n:6,bot:true});
 b.tube([px-.66*s,yy,pz],[px+.66*s,yy,pz],.04*s,P.gold,{n:4});if(hi)for(const e of [-1,1])b.gem(px+e*.7*s,yy,pz,.07*s,.1*s,.07*s,P.gold);
 b.at(px,yy-.02*s,pz,0,q=>flag(q,0,0,1.1*s,1.42*s,1,{m:D.cloth,m2:P.gold,b0:.1,b1:.18,tail:.2,sway:.05*s}));
 b.tube([px,yy-.1*s,pz-.42*s],[px,yy-.1*s,pz+.42*s],.035*s,P.gold,{n:4});b.at(px,yy-.12*s,pz,HP,q=>flag(q,0,0,.7*s,1.0*s,1,{m:D.soft,m2:P.gold,b0:.12,b1:.22,tail:.3,sway:.04*s,ph:2}));
 b.at(px,top,pz,0,q=>EMBLEM[o.cmd](q,D),0,0,s);}
function general(b,o,g){const D=doc(o);if(!D)return;const hi=b.hi;
 if(!g.gun)standard(b,o,g);
 // the light rails and the painted shoulder plates
 for(const [x,y,z0,z1] of g.rails)for(const e of [-1,1])cb(b,e*x,y,(z0+z1)/2,.08,.11,z1-z0,D.glow);
 for(const [x,y,z,w,d] of g.pads)for(const e of [-1,1]){blk(b,e*x,y,z,w,.12,d,D.paint,{ch:.05,edge:P.gold,top:D.paint});
  if(hi)for(const k of [-1,0,1])b.quad([e*x-w*.3,y+.124,z+k*d*.26-.05],[e*x,y+.124,z+k*d*.26+.07],[e*x,y+.124,z+k*d*.26+.15],[e*x-w*.3,y+.124,z+k*d*.26+.03],P.gold,[0,0,0]).quad([e*x+w*.3,y+.124,z+k*d*.26-.05],[e*x,y+.124,z+k*d*.26+.07],[e*x,y+.124,z+k*d*.26+.15],[e*x+w*.3,y+.124,z+k*d*.26+.03],P.gold,[0,0,0]);}
 if(g.gold)g.gold(b,hi,D);
}
const RAIDER_CMD={pole:[.06,.9,-2.5],top:4.52,s:1,rails:[[1.4,.94,RST+.1,1.95]],pads:[[1.1,.93,1.4,.62,1.1]],   // (5E-2d2 critic round 2: the standard stands at the tail, behind the tall engine; round 3: on the overhanging rack)
  gold(b,hi){for(const s of [-1,1])trim(b,[s*.84,1.03,-.5],[s*.84,1.03,1.55],.035);if(hi)b.loft([{p:K.rect(2.18,1.38,.17,0,RE.z),y:RE.y2-.2},{p:K.rect(2.18,1.38,.17,0,RE.z),y:RE.y2-.12}],P.gold,{top:false});}},
 SENTINEL_CMD={gun:{pole:[-2.0,ST.RY,-1.42],top:5.72,s:1.25},   /* the standard on the turret roof's left rear corner (gun frame: 7.72 m over the ground), where the plain unit flies its stolen banner */rails:[[2.27,1.75,-2.72,2.62]],pads:[[1.83,1.75,2.12,.96,1.05]],
  gold(b,hi){for(const s of [-1,1])trim(b,[s*1.36,2.02,-2.3],[s*1.36,2.02,1.9],.045);if(hi)for(const s of [-1,1])b.gem(s*2.06,1.86,2.68,.09,.16,.09,P.gold);}},
 COMMAND_CMD={pole:[0,6.0,-1.15],top:8.34,s:1.3,rails:[[2.18,3.32,-2.66,.46],[2.26,1.65,.5,2.5]],pads:[[1.78,1.65,2.24,.96,.72]],
  gold(b,hi){for(const s of [-1,1])trim(b,[s*1.32,1.92,-2.7],[s*1.32,1.92,1.9],.045);}};

// ------------------------------------------------------------------ the paint --------------------------------------------
// 5E-2d2 critic round 3 ("toys from another game: flat, saturated, crushed blacks" beside the owner's Meshy tank; a fifth
// of each unit's pixels at a value of 5% or less). One pass over a finished unit's vertex colours (the glowing ones are
// left alone), so no part can be forgotten and nothing costs a triangle:
//  - GRIME, a gradient: the bottom third is mixed toward lunar dust (darker AND dustier, most at the tracks), the top
//    third is a tenth lighter, and every vertex carries its own small tone (the faces that meet there share it), so a
//    big face is never one flat colour;
//  - faces that do not look up take a little of the ground's bounce (green and blue up by a part of what red has over
//    them): in shade the tone mapper's toe drops the two small channels of a red-brown to nothing and the flank read as
//    pure saturated red;
//  - the TOE: nothing on a unit is darker than warm dark steel. The tone mapper shows a colour under about 0.02 as
//    black, and a track face in shade gets a quarter of the light: every colour under 2 x TOE is lifted along a smooth
//    curve (0 -> TOE, 2 x TOE -> itself, the order of the darks kept), neutral-warm, never red. On screen: about #1c1614
//    for the darkest face in shade, #3d3533 in the sun.
// y0 = how far the part sits above the ground (a gun is built round its own pivot), H = the unit's height.
const TOE=[.085,.08,.082],DUST=[.16,.146,.136];   // (a touch of blue in both: the Parasites' warm ambient turns a neutral dark brown, and tracks are steel)
function paint(b,y0,H){let top=0;if(!(H>0)){for(const B of [b.buf.main,b.buf.det])for(let i=1;i<B.P.length;i+=3)if(B.P[i]>top)top=B.P[i];H=top+y0||1;}
 for(const B of [b.buf.main,b.buf.det]){const P=B.P,N=B.N,A=B.A;for(let v=0,j=0,k=0;v<B.n;v++,j+=3,k+=4){if(A[k+3]>0)continue;
   const y=Math.min(1,Math.max(0,(P[j+1]+y0)/H)),s=1-Math.abs(N[j+1]),lo=Math.max(0,1-y/.36),hiT=Math.max(0,(y-.55)/.45),d=.34*lo*lo*(3-2*lo)+.06*s,
    m=(.93+.14*WK.hash(Math.imul(Math.round(P[j]*7),73856093)^Math.imul(Math.round(P[j+1]*7),19349663)^Math.imul(Math.round(P[j+2]*7),83492791)))*(1+.1*hiT*hiT);
   let r=A[k],g=A[k+1],c=A[k+2];g+=.09*s*Math.max(0,r-g);c+=.09*s*Math.max(0,r-c);
   r=(r+(DUST[0]-r)*d)*m;g=(g+(DUST[1]-g)*d)*m;c=(c+(DUST[2]-c)*d)*m;
   const t=Math.max(0,1-Math.max(r,g,c)/(2*TOE[0])),t2=t*t;A[k]=r+TOE[0]*t2;A[k+1]=g+TOE[1]*t2;A[k+2]=c+TOE[2]*t2;}}}

// ------------------------------------------------------------------ what a wreck spills ---------------------------------
// 5E-2d2 critic round 3 ("three to five spilled crates or jars beside each wreck"): the loot a dead machine drops, lying on
// the ground round its footprint (w x d; the unit's own frame, the ground at y = 0): crates tipped on an edge, stolen oxygen
// bottles on their sides, a slumped sack, by seed. o.free(x, z) says where the fallen hull does not lie. The style merges
// it into the wreck's gun mesh (S.unitPose), so it costs no draw; it is charred with the wreck (the wreck's material).
function spill(b,o){use(b);const sd=o.seed|0,w=o.w,d=o.d,n=3+((hz(sd,1)*3)|0),free=o.free||(()=>true),k=Math.min(1.1,Math.max(.62,Math.max(w,d)/6.4));let put=0;
 for(let i=0;i<28&&put<n;i++){const a=hz(sd,10+i)*TAU,rr=1+.34*hz(sd,40+i),x=Math.sin(a)*(w/2+.55)*rr,z=Math.cos(a)*(d/2+.55)*rr,ry=hz(sd,70+i)*TAU,t=(sd+put)%4;if(!free(x,z))continue;put++;
  if(t===0)b.at(x,-.04*k,z,ry,q=>cb(q,0,0,0,.74*k,.5*k,.6*k,P.crate,{top:P.crateD,bot:1}),0,.3);            // a crate tipped on an edge
  else if(t===1)b.at(x,0,z,ry,q=>{q.tube([-.4*k,.19*k,0],[.4*k,.19*k,0],.19*k,P.tank,{n:6,caps:true});q.tube([.12*k,.19*k,0],[.24*k,.19*k,0],.2*k,P.strapR,{n:6});});   // a stolen oxygen bottle on its side
  else if(t===2)b.at(x,0,z,ry,q=>sack(q,0,0,0,.36*k,.5*k,{m:P.sackL,lx:.12*k,k:1.2}));                      // a sack, slumped
  else b.at(x,0,z,ry,q=>{cb(q,0,0,0,.56*k,.36*k,.46*k,P.plateMil,{top:tint(P.plateMil,.8)});cb(q,.5*k,0,.1*k,.5*k,.05*k,.4*k,P.crateD);});}   // a pale stolen case, its lid beside it
 paint(b,0,4);return b;}

// ------------------------------------------------------------------ registration ----------------------------------------
// one slot = hull + gun: o.part picks a half (the gun in its own frame); with no o.part the gun stands at its pivot
function unit(hull,gun,pivot,town,cmd,size){return (b,o)=>{use(b);if(o.cmd&&!(cmd&&typeof DOCTRINE[o.cmd]==='number'))o=Object.assign({},o,{cmd:null});   // not a doctrine, or a unit that is never a general
  if(o.town&&town){const h=b.hi;b.hi=false;try{town(b,o);}finally{b.hi=h;}paint(b,0,0);return fit(b,size,size===TOWN.drone);}const part=o.part;
  if(part!=='gun'){hull(b,o);if(o.cmd&&cmd)general(b,o,cmd);}
  if(part!=='hull'&&gun){const ao=b.aoMin,gs=q=>{gun(q,o);if(o.cmd&&cmd&&cmd.gun)standard(q,o,cmd.gun);};b.aoMin=1;if(part==='gun')gs(b);else b.at(pivot[0],pivot[1],pivot[2],0,gs);b.aoMin=ao;}
  paint(b,part==='gun'?pivot[1]:0,o.h);};}
// (aoMin .72, critic round 3: at .56 the darkening toward the ground alone put the lower hull into the tone mapper's toe; the grime gradient of paint() does that work now)
WK.model('par-raider',unit(raiderHull,raiderGun,RAIDER_PIVOT,raiderTown,RAIDER_CMD,TOWN.raider),{aoH:1.6,aoMin:.72});
WK.model('par-breacher',unit(breacherHull,breacherGun,BREACHER_PIVOT,null,null),{aoH:2.2,aoMin:.72});
WK.model('par-sentinel',unit(sentinelHull,sentinelGun,SENTINEL_PIVOT,sentinelTown,SENTINEL_CMD,TOWN.sentinel),{aoH:2.4,aoMin:.72});
WK.model('par-command',unit(commandHull,commandGun,COMMAND_PIVOT,null,COMMAND_CMD),{aoH:2.4,aoMin:.72});
WK.model('par-swarm',unit(swarmHull,swarmGun,SWARM_PIVOT,swarmTown,null,TOWN.swarm),{aoH:.9,aoMin:.72});
WK.model('par-brute',unit(bruteHull,bruteGun,BRUTE_PIVOT,bruteTown,null,TOWN.brute),{aoH:2.4,aoMin:.72});
WK.model('par-drone',unit(droneHull,droneGun,DRONE_PIVOT,droneTown,null,TOWN.drone),{aoH:.01,aoMin:.82});
// What the game needs to know about each unit: its slot, where the gun group sits (model space), whether it has a town
// model and whether it can be a general; the doctrine colours; the size of each town model (width, height, length; the
// drone's is centred on y = 0); how high a general's standard reaches.
const U=(slot,pivot,town,cmd)=>({slot,pivot,town,cmd});
root.ConquestParUnits={raider:U('par-raider',RAIDER_PIVOT,true,true),breacher:U('par-breacher',BREACHER_PIVOT,false,false),sentinel:U('par-sentinel',SENTINEL_PIVOT,true,true),command:U('par-command',COMMAND_PIVOT,false,true),
 swarm:U('par-swarm',SWARM_PIVOT,true,false),brute:U('par-brute',BRUTE_PIVOT,true,false),drone:U('par-drone',DRONE_PIVOT,true,false),droneRotors:DRONE_ROTORS,spill,
 doctrines:DOCTRINE,townSize:TOWN,standardTop:{raider:RAIDER_CMD.top+.66*RAIDER_CMD.s,sentinel:SENTINEL_PIVOT[1]+SENTINEL_CMD.gun.top+.66*SENTINEL_CMD.gun.s,command:COMMAND_CMD.top+.66*COMMAND_CMD.s}};
})(typeof globalThis!=='undefined'?globalThis:window);
