'use strict';
// =====================================================================
// models3d: every 3D model in the game, built in code from simple shapes. Each model is merged into a few meshes
// (lit, metallic, glowing) so a whole tank costs a handful of draw calls on a cheap phone.
// Model space: tank radius = 1, forward = +x, up = +y, right side = +z. Visual only: nothing here touches the rules.
// Needs THREE (js/vendor/three.lunar.min.js, loaded by render3d.js before anything here is called).
// =====================================================================
const M3=(function(){
// ---------- colors ----------
function hexMul(hex,k){const n=parseInt(String(hex).slice(1),16),f=c=>Math.max(0,Math.min(255,Math.round(c*k))).toString(16).padStart(2,'0');return '#'+f(n>>16)+f((n>>8)&255)+f(n&255);}
function hexMix(a,b,t){const A=parseInt(a.slice(1),16),B=parseInt(b.slice(1),16),f=(x,y)=>Math.round(x+(y-x)*t).toString(16).padStart(2,'0');
 return '#'+f(A>>16,B>>16)+f((A>>8)&255,(B>>8)&255)+f(A&255,B&255);}
const TIERC=['#9fb3c8','#b78bff','#ffcf4a'];   // rarity trim: common, rare, epic (RCOL)
const LEG='#e8f4ff',GOLD='#ffcf4a';
// Lunar Skin is an OVERLAY on the equipped paint, shared by the HF collection and the fallback renderer: the paint stays on the
// big armour panels, Lunar adds dark graphite structure, gold trim/crests and blue energy channels. Stock paint keeps the
// approved black/graphite/gold look. Visual only: no stats, sizes or sockets read this.
const LUNAR=Object.freeze({body:'#171d27',plate:'#303946',gold:'#c2a266',graphite:'#1c222b',frame:'#2b323c',energy:'#45c2ff',core:'#b5f0ff',wisp:'#86dcff'});
const LUNAR_CHANNELS=new Set(['#5fd4ff','#6bcde5','#83c6df']);   // existing cyan seams in the designs; Lunar runs its energy through them
const lunarStock=P=>!P||!P.hull||P.hull==='#2c3a49';

// ---------- the kit: shapes go into buckets, then merge ----------
const kit=()=>({lit:[],shine:[],glow:[]});
const V=a=>new THREE.Vector3(a[0],a[1],a[2]);
function put(k,geo,col,p,r,s,mat){
 const smooth=!!geo.userData.defenderSmooth;
 let g=geo.index?geo.toNonIndexed():geo;if(g!==geo)geo.dispose();
 if(g.attributes.uv)g.deleteAttribute('uv');if(g.attributes.normal&&!smooth)g.deleteAttribute('normal');
 const m=new THREE.Matrix4().compose(V(p||[0,0,0]),new THREE.Quaternion().setFromEuler(new THREE.Euler((r||[0,0,0])[0],(r||[0,0,0])[1],(r||[0,0,0])[2])),V(s||[1,1,1]));
 g.applyMatrix4(m);
 if(m.determinant()<0){const a=g.attributes.position.array;for(let i=0;i<a.length;i+=9)for(let j=0;j<3;j++){const t=a[i+3+j];a[i+3+j]=a[i+6+j];a[i+6+j]=t;}}
 const c=new THREE.Color(col),n=g.attributes.position.count,arr=new Float32Array(n*3);
 for(let i=0;i<n;i++){arr[i*3]=c.r;arr[i*3+1]=c.g;arr[i*3+2]=c.b;}
 g.setAttribute('color',new THREE.BufferAttribute(arr,3));
 k[mat||'lit'].push(g);return g;
}
function merge(list){
 if(!list||!list.length)return null;
 let n=0;for(const g of list)n+=g.attributes.position.count;
 const D=list.some(g=>g.attributes.drive)?new Float32Array(n*4):null;
 const P=new Float32Array(n*3),C=new Float32Array(n*3),N=list.some(g=>g.attributes.normal)?new Float32Array(n*3):null;let o=0;
 for(const g of list){if(D&&g.attributes.drive)D.set(g.attributes.drive.array,o/3*4);P.set(g.attributes.position.array,o);C.set(g.attributes.color.array,o);if(N){if(!g.attributes.normal)g.computeVertexNormals();N.set(g.attributes.normal.array,o);}o+=g.attributes.position.count*3;g.dispose();}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('color',new THREE.BufferAttribute(C,3));
 if(D)g.setAttribute('drive',new THREE.BufferAttribute(D,4));
 if(N)g.setAttribute('normal',new THREE.BufferAttribute(N,3));else g.computeVertexNormals();g.computeBoundingSphere();return g;
}
function driveMark(g,x,y,type,side){const a=new Float32Array(g.attributes.position.count*4);for(let i=0;i<a.length;i+=4)a.set([x,y,type,side],i);g.setAttribute('drive',new THREE.BufferAttribute(a,4));}
const bake=k=>k.meshy?{meshy:k.meshy}:k.hf&&typeof Equipment3D!=='undefined'?Equipment3D.bake(k):({lit:merge(k.lit),shine:merge(k.shine),glow:merge(k.glow)});   // a Meshy model is already baked: pass its descriptor through
// shapes
const B=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
const CY=(rt,rb,h,s)=>new THREE.CylinderGeometry(rt,rb,h,s||10);
const SP=(r,w,h)=>new THREE.SphereGeometry(r,w||10,h||7);
const CO=(r,h,s)=>new THREE.ConeGeometry(r,h,s||8);
const OC=r=>new THREE.OctahedronGeometry(r);
const IC=(r,d)=>new THREE.IcosahedronGeometry(r,d||0);
const TO=(R,t,rs,ts,arc)=>new THREE.TorusGeometry(R,t,rs||4,ts||14,arc||Math.PI*2);
// a solid between two convex outlines (top view [x,z]) at heights y0 and y1: sloped armor, wedges, plows
function loft(bp,tp,y0,y1){
 const pos=[],n=bp.length;let cx=0,cz=0;for(const p of bp.concat(tp)){cx+=p[0];cz+=p[1];}cx/=2*n;cz/=2*n;const cy=(y0+y1)/2;
 const tri=(a,b,c)=>{const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
  const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,mx=(a[0]+b[0]+c[0])/3-cx,my=(a[1]+b[1]+c[1])/3-cy,mz=(a[2]+b[2]+c[2])/3-cz;
  if(nx*mx+ny*my+nz*mz<0)pos.push(a[0],a[1],a[2],c[0],c[1],c[2],b[0],b[1],b[2]);else pos.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2]);};
 const Bv=bp.map(p=>[p[0],y0,p[1]]),Tv=tp.map(p=>[p[0],y1,p[1]]);
 for(let i=0;i<n;i++){const j=(i+1)%n;tri(Bv[i],Bv[j],Tv[j]);tri(Bv[i],Tv[j],Tv[i]);}
 for(let i=1;i<n-1;i++){tri(Bv[0],Bv[i],Bv[i+1]);tri(Tv[0],Tv[i],Tv[i+1]);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));return g;
}
const sc=(pts,sx,sz,dx)=>pts.map(p=>[p[0]*sx+(dx||0),p[1]*sz]);
const mirZ=pts=>pts.map(p=>[p[0],-p[1]]);
function extr(shape,depth){const g=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:5});g.translate(0,0,-depth/2);return g;}
function trackGeo(len,h,th){const s=new THREE.Shape(),r=h/2,l=len/2-r;
 s.moveTo(-l,-r);s.lineTo(l,-r);s.absarc(l,0,r,-Math.PI/2,Math.PI/2,false);s.lineTo(-l,r);s.absarc(-l,0,r,Math.PI/2,Math.PI*1.5,false);return extr(s,th);}
function crescentGeo(R,depth){const s=new THREE.Shape();s.absarc(0,0,R,-Math.PI*0.45,Math.PI*0.45,false);s.absarc(R*0.38,0,R*0.8,Math.PI*0.37,-Math.PI*0.37,true);return extr(s,depth);}
function starGeo(R,depth){const s=new THREE.Shape();for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,q=i%2?R*0.45:R;if(i)s.lineTo(Math.cos(a)*q,Math.sin(a)*q);else s.moveTo(Math.cos(a)*q,Math.sin(a)*q);}return extr(s,depth);}
const sym=f=>{f(-1);f(1);};

// ---------- colors for one tank ----------
function palette(P,team,cls,lunar){
 P=P||{hull:'#2c3a49',tur:'#3b4a5b',trim:'#d5dee7'};
 if(lunar&&lunarStock(P))return {hull:'#20252d',hull2:'#363c44',tur:'#272d36',tur2:'#424952',trim:'#bc904b',dark:'#10151c',metal:'#65717c',track:'#101419',light:'#d9eaff',team:team||'#4d9fff',acc:'#c49a54',shine:true,lunar:true};
 const k=P.hull==='#07080d'||P.hull==='#17131f'?2.1:P.hull==='#a9b6c8'||P.hull==='#aab2c0'?1.05:1.7;
 const C={hull:hexMul(P.hull,k),hull2:hexMul(P.hull,k*0.82),tur:hexMul(P.tur,k),tur2:hexMul(P.tur,k*0.8),trim:P.trim,dark:'#262f3b',metal:'#76818f',track:'#171d25',light:'#e9f1f7',team:team||'#4d9fff',acc:CH[cls]?CH[cls].c:'#3fd0c9',shine:!!P.shine};
 // Lunar over a paint: the paint's armour colours stay; trim, accents and running gear take the Lunar graphite/gold.
 return lunar?Object.assign(C,{trim:'#bc904b',dark:'#10151c',metal:'#65717c',track:'#101419',acc:'#c49a54',shine:true,lunar:true,overlay:true}):C;
}
const PM=C=>C.shine?'shine':'lit';   // metallic paints go on the shiny material

// ---------- flagship Defender design: starter Vanguard, visual geometry ONLY ----------
// The approved tracked flagship is an art-direction prototype for stock Vanguard T0.
// Other chassis, paint ownership, combat hitboxes, weapons and legendary cosmetics are untouched.
// All static shapes still bake into the usual three geometry buckets (lit / shine / glow).
// Chamfered convex plates and smooth machined cylinders, used only by the stock flagship.
// Bevel geometry catches real light; rubber, painted armor and exposed metal stay separate.
function defenderPlate(points,height,bevel){
 const s=new THREE.Shape();points.forEach((p,i)=>i?s.lineTo(p[0],-p[1]):s.moveTo(p[0],-p[1]));s.closePath();
 const g=new THREE.ExtrudeGeometry(s,{depth:height-2*bevel,steps:1,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1,curveSegments:1});
 g.rotateX(-Math.PI/2);g.translate(0,bevel,0);return g;
}
function defenderCylinder(r,h,segments=20){const g=CY(r,r,h,segments);g.userData.defenderSmooth=true;return g;}
function defenderBelt(len,h,depth){
 const loop=(s,l,r)=>{s.moveTo(-l,-r);s.lineTo(l,-r);s.absarc(l,0,r,-Math.PI/2,Math.PI/2,false);s.lineTo(-l,r);s.absarc(-l,0,r,Math.PI/2,Math.PI*1.5,false);};
 const s=new THREE.Shape(),hole=new THREE.Shape(),l=(len-h)/2;loop(s,l,h/2);loop(hole,l,h/2-.065);s.holes.push(hole);return extr(s,depth);
}
function defenderFinish(C){
 if(C.lunar&&!C.overlay)return {body:C.hull,plate:C.hull2,tur:C.tur,edge:C.trim,steel:C.metal,rubber:C.track,recess:C.dark,amber:'#c49a54',ice:'#ffe1a1'};
 if(C.lunar)return {body:hexMul(C.hull,.87),plate:'#363c44',tur:hexMul(C.tur,.86),edge:C.trim,steel:C.metal,rubber:C.track,recess:C.dark,amber:'#c49a54',ice:'#ffe1a1'};
 // Stock gets graphite armor; selected colored/bright paints remain recognizable.
 const stock=C.hull===hexMul('#2c3a49',1.7),base=stock?hexMul(C.hull,.48):hexMul(C.hull,.87);
 return {body:base,plate:stock?'#35424d':hexMul(C.hull2,1.02),tur:stock?'#29343e':hexMul(C.tur,.86),edge:hexMix(C.trim,'#45505a',.72),steel:'#697987',rubber:'#10171d',recess:'#0a1118',amber:'#ff9d55',ice:'#66c9ff'};
}
function defenderChassis(k,C,gems,M,pm){
 const F=defenderFinish(C),{amber,ice}=F;
 const plate=(pts,y,h,c,b=.025)=>put(k,defenderPlate(pts,h,b),c,[0,y,0],null,null,'shine');
 const deck=[[-1.12,-.55],[.60,-.56],[1.12,-.39],[1.26,-.19],[1.26,.19],[1.12,.39],[.60,.56],[-1.12,.55]];
 // Long wedge glacis, chamfered armored keel and recessed central seam. No hover slab.
 put(k,loft(deck,sc(deck,.86,.82,-.08),.24,.58),F.body,null,null,null,'shine');
 plate([[-1.02,-.46],[.45,-.46],[.91,-.25],[1.04,0],[.91,.25],[.45,.46],[-1.02,.46]],.55,.11,F.plate);
 sym(side=>{
  const prow=[[.24,side*.055],[1.08,side*.035],[1.18,side*.18],[.94,side*.37],[.32,side*.43]];
  put(k,loft(prow,sc(prow,.82,.86,-.02),.40,.60),F.body,null,null,null,'shine');
  plate([[.46,side*.055],[.99,side*.045],[1.05,side*.13],[.85,side*.28],[.45,side*.31]],.60,.045,F.plate,.012);
  put(k,B(.50,.026,.025),amber,[.68,.615,side*.34],[0,side*.17,-.08],null,'shine');
  // Independent wide track pod; an open belt reveals the wheel train instead of a solid block.
  trackAssembly(k,F,{len:2.61,h:.48,w:.38,z:side*.91,y:.25,wheels:7,detail:true});
  // Raised fender leaves wheels and lower suspension exposed. Overlapping sloped plates.
  plate([[-1.13,side*.61],[.88,side*.61],[1.12,side*.77],[.99,side*1.07],[-1.13,side*1.07]],.52,.075,F.body,.018);
  for(let i=0;i<3;i++){
   const x=-.99+i*.57;
   plate([[x,side*.68],[x+.46,side*.66],[x+.52,side*.98],[x+.02,side*1.035]],.59,.065,i%2?F.body:F.plate,.014);
   put(k,B(.31,.012,.018),F.edge,[x+.24,.671,side*.98],null,null,'shine');
   put(k,B(.10,.022,.025),amber,[x+.08,.664,side*.91],null,null,'shine');
  }
  // Headlamps live in dark armored sockets, with tiny lenses rather than emissive white slabs.
  plate([[.77,side*.59],[1.19,side*.70],[1.10,side*.97],[.79,side*.98]],.43,.105,F.plate,.018);
  put(k,B(.025,.070,.22),F.recess,[1.15,.49,side*.80],[0,-side*.32,0]);
  put(k,B(.029,.024,.095),ice,[1.169,.499,side*.80],[0,-side*.32,0],null,'glow');
  put(k,B(.03,.017,.040),amber,[1.174,.463,side*.87],null,null,'glow');
  // Deliberate team identification survives paints and warm stock accents.
  put(k,B(.22,.017,.038),C.team,[.46,.667,side*.70],null,null,'glow');
  // Tow eyes, rear exhaust lip and service hatches are readable from the back/side.
  put(k,TO(.065,.018,5,12),F.steel,[1.12,.32,side*.40],[0,Math.PI/2,0],null,'shine');
  put(k,B(.13,.09,.21),F.recess,[-1.12,.53,side*.72]);
  put(k,B(.018,.025,.12),'#b84827',[-1.19,.54,side*.72],null,null,'glow');
  M.halos.push([1.17,.49,side*.80,ice,.18]);
 });
 // Rear engine grilles: recessed slats, retaining bolts and armor-lipped cooling channels.
 plate([[-1.13,-.42],[-.63,-.42],[-.63,.42],[-1.13,.42]],.61,.05,F.recess,.012);
 for(let i=0;i<7;i++)sym(side=>put(k,B(.27,.014,.035),F.steel,[-.93,.673,side*(.10+i*.040)],[0,0,.09],null,'shine'));
 sym(side=>put(k,B(.35,.021,.022),amber,[-.94,.69,side*.445],null,null,'shine'));
 put(k,defenderCylinder(.49,.065,28),F.recess,[0,.71,0]);
 put(k,defenderCylinder(.43,.04,28),F.steel,[0,.755,0],null,null,'shine');
 cores(k,C,gems,-.90,.715,[-.25,0,.25]);
 M.ty=.777;M.tc=amber; // Existing attachment height and weapon interchange contract.
}
function defenderPulseTurret(k,C,M,pm){
 const F=defenderFinish(C),{amber,ice}=F;
 const plate=(pts,y,h,c,b=.02)=>put(k,defenderPlate(pts,h,b),c,[0,y,0],null,null,'shine');
 const outline=[[-.64,-.42],[.06,-.49],[.43,-.32],[.57,-.16],[.57,.16],[.43,.32],[.06,.49],[-.64,.42]];
 put(k,defenderCylinder(.43,.07,28),F.recess,[0,.035,0]);
 put(k,loft(outline,sc(outline,.84,.8,-.03),.065,.295),F.tur,null,null,null,'shine');
 plate([[-.52,-.27],[.08,-.31],[.34,-.15],[.34,.15],[.08,.31],[-.52,.27]],.29,.065,F.plate);
 sym(side=>{
  // Articulated angular turret cheeks with a dark reveal between separate armor leaves.
  plate([[-.58,side*.30],[-.04,side*.40],[.53,side*.20],[.42,side*.40],[-.06,side*.56],[-.60,side*.47]],.15,.09,F.body,.018);
  plate([[-.44,side*.32],[-.08,side*.34],[.28,side*.24],[.04,side*.45],[-.45,side*.44]],.29,.043,F.plate,.012);
  put(k,B(.40,.021,.018),amber,[-.26,.228,side*.493],[0,side*.12,0],null,'shine');
  for(let i=0;i<4;i++)put(k,B(.040,.055,.018),F.recess,[-.43+i*.073,.22,side*.498],[0,0,-.24]);
  // Small surface insignia; never the legendary fins, halo or orbiting ornament.
  put(k,TO(.067,.011,4,15,Math.PI*1.45),F.edge,[-.39,.225,side*.514],[0,0,.4],null,'shine');
  put(k,B(.095,.018,.025),C.team,[.07,.35,side*.29],null,null,'glow');
 });
 // Armored trunnion, polished exposed barrel and a finite modular thermal jacket.
 put(k,defenderCylinder(.18,.44,20),F.steel,[.40,.215,0],[Math.PI/2,0,0],null,'shine');
 put(k,B(.29,.21,.31),F.recess,[.53,.225,0]);
 put(k,defenderCylinder(.094,1.23,24),F.steel,[1.12,.245,0],[0,0,Math.PI/2],null,'shine');
 for(const x of [.69,1.05,1.42]){
  put(k,defenderCylinder(.137,.21,12),F.body,[x,.245,0],[0,0,Math.PI/2],null,'shine');
  put(k,TO(.138,.010,5,16),amber,[x-.095,.245,0],[0,Math.PI/2,0],null,'shine');
  sym(side=>put(k,B(.115,.029,.025),F.recess,[x,.25,side*.133]));
 }
 // Chamfered top spine and muzzle brake, slots and a recessed dark bore.
 plate([[.56,-.055],[1.53,-.055],[1.63,-.035],[1.63,.035],[1.53,.055],[.56,.055]],.345,.045,F.plate,.010);
 put(k,B(.64,.011,.023),amber,[.97,.40,0],null,null,'shine');
 put(k,defenderCylinder(.148,.22,8),F.plate,[1.73,.245,0],[0,0,Math.PI/2],null,'shine');
 put(k,defenderCylinder(.112,.016,24),F.edge,[1.85,.245,0],[0,0,Math.PI/2],null,'shine');
 put(k,defenderCylinder(.087,.019,24),F.recess,[1.861,.245,0],[0,0,Math.PI/2]);
 sym(side=>{put(k,B(.10,.055,.012),F.recess,[1.73,.245,side*.14]);put(k,B(.065,.018,.013),amber,[1.70,.32,side*.105],null,null,'shine');});
 // Low armored optic and hatch. Roof furniture stays below the cannon's dominant silhouette.
 plate([[-.44,-.19],[-.23,-.19],[-.20,.04],[-.47,.04]],.35,.026,F.recess,.010);
 put(k,defenderCylinder(.11,.032,20),F.edge,[-.36,.39,-.07],null,null,'shine');
 put(k,B(.24,.08,.14),F.body,[-.03,.38,-.14],null,null,'shine');
 put(k,B(.018,.030,.085),ice,[.095,.391,-.14],null,null,'glow');
 put(k,CY(.012,.012,.15,6),F.steel,[-.49,.45,.21],null,null,'shine');
 M.tips.push([1.88,.245,0]);M.halos.push([1.87,.245,0,ice,.15]);
}

// Standard visual catalog v2. IDs/tiers are render selections, never equipment or stat definitions.
const VISUAL_VERSION=2;
// Class size ladder (model space; battle draws it x R x class ds x TANK_VIS). Scout: low and narrow; Vanguard: the
// approved Defender-sized middle; Titan: longer, wider, much taller. ring = turret socket height (meta.ty).
const CHASSIS_VISUALS={
 scout:[
  {len:1.84,trackZ:.58,trackW:.23,h:.30,deck:.40,ring:.47,armor:0,shape:'dart',wheels:4},
  {len:2.04,trackZ:.56,trackW:.25,h:.31,deck:.41,ring:.49,armor:1,shape:'split',wheels:5},
  {len:1.98,trackZ:.66,trackW:.22,h:.27,deck:.35,ring:.45,armor:2,shape:'outrigger',wheels:3}],
 vanguard:[
  {len:2.61,trackZ:.91,trackW:.38,h:.48,deck:.66,ring:.777,armor:0,shape:'defender',wheels:7},
  {len:2.56,trackZ:.90,trackW:.38,h:.48,deck:.70,ring:.78,armor:1,shape:'bastion',wheels:6},
  {len:2.70,trackZ:.93,trackW:.38,h:.48,deck:.71,ring:.80,armor:2,shape:'paladin',wheels:6}],
 titan:[
  {len:2.94,trackZ:1.00,trackW:.46,h:.58,deck:.84,ring:.90,armor:0,shape:'siege',wheels:7},
  {len:2.90,trackZ:.95,trackW:.44,h:.58,deck:.86,ring:.92,armor:1,shape:'ram',wheels:7},
  {len:3.10,trackZ:.98,trackW:.48,h:.62,deck:.90,ring:.96,armor:2,shape:'four-pod',wheels:4}]
};
// Hull-plate fitting seat [x,y,z] on each family chassis' own fender/shelf surface (the Defender keeps its original seat).
const FAM_FIT={'scout:0':[-.13,.44,.58],'scout:1':[-.55,.475,.63],'scout:2':[-.06,.425,.58],'vanguard:1':[-.30,.645,.88],'vanguard:2':[-.40,.72,1.12],
 'titan:0':[-.30,.84,1.0],'titan:1':[-.40,.90,1.08],'titan:2':[-.72,.90,1.06]};
const WEAPON_VISUALS={
 pulse:[{tip:1.88,y:.245,bore:.087,kind:'segmented',width:.46},{tip:1.94,y:.25,bore:.10,kind:'capacitor',width:.49},{tip:2.02,y:.26,bore:.12,kind:'accelerator',width:.52}],
 twin:[{tip:1.74,y:.22,bore:.047,kind:'feed',width:.45},{tip:1.88,y:.23,bore:.055,kind:'drums',width:.50},{tip:1.98,y:.24,bore:.06,kind:'rotary',width:.55}],
 siege:[{tip:1.88,y:.29,bore:.16,kind:'breech',width:.50},{tip:2.0,y:.31,bore:.18,kind:'recoil',width:.55},{tip:2.12,y:.35,bore:.16,kind:'split-brake',width:.59}]
};
const visualTier=t=>Math.max(0,Math.min(2,Number.isFinite(Number(t))?Math.trunc(Number(t)):0));
function armorPart(k,pts,y,h,col,b=.018){put(k,defenderPlate(pts,h,b),col,[0,y,0],null,null,'shine');}
function wheelAssembly(k,F,x,y,z,r,detail){
 const side=Math.sign(z)||1;
 put(k,defenderCylinder(r,.028,detail?16:12),F.recess,[x,y,z],[Math.PI/2,0,0]);
 put(k,defenderCylinder(r*.78,.037,detail?14:10),F.steel,[x,y,z+side*.019],[Math.PI/2,0,0],null,'shine');
 put(k,defenderCylinder(r*.55,.043,detail?12:10),F.body,[x,y,z+side*.034],[Math.PI/2,0,0],null,'shine');
 put(k,defenderCylinder(r*.24,.05,8),F.edge,[x,y,z+side*.05],[Math.PI/2,0,0],null,'shine');
 for(let j=0;j<(detail?3:2);j++){const a=j*Math.PI*2/(detail?3:2);put(k,CY(.012,.012,.016,6),F.edge,[x+Math.cos(a)*r*.64,y+Math.sin(a)*r*.64,z+side*.046],[Math.PI/2,0,0],null,'shine');}
}
function trackAssembly(k,F,o){
 const {len,h,w,z,y=h/2+.01,wheels=5,detail=false,center=0}=o,side=Math.sign(z),a=(len-h)/2,r=h/2;
 put(k,defenderBelt(len,h,w),F.rubber,[center,y,z]);
 const pad=(x,py,ang)=>{const cy=py-y,L=4*a+2*Math.PI*r,ph=Math.abs(x)<=a+.001?(cy>0?x+a:Math.PI*r+3*a-x):x>0?2*a+Math.acos(Math.max(-1,Math.min(1,cy/r)))*r:4*a+Math.PI*r+Math.acos(Math.max(-1,Math.min(1,-cy/r)))*r;
 const mark=g=>driveMark(g,center+x,py,2+ph/L,side);
 mark(put(k,B(detail?.092:.115,.039,w+.015),F.steel,[center+x,py,z],[0,0,ang],null,'shine'));if(detail)mark(put(k,B(.068,.055,w*.53),F.rubber,[center+x,py,z],[0,0,ang]));};
 const n=detail?19:13;for(let i=0;i<n;i++){const x=-a+i*2*a/(n-1);pad(x,y+r,0);pad(x,y-r,0);}
 for(const end of [-1,1])for(let i=1;i<7;i++){const q=i*Math.PI/7;pad(end*(a+Math.sin(q)*r),y+Math.cos(q)*r,-end*q);}
 for(let i=0;i<wheels;i++){const x=center-a+2*a*i/(wheels-1),end=i===0||i===wheels-1;wheelAssembly(k,F,x,end?y:y-.035,z+side*(w/2+.015),r*(end?.77:.66),detail);}
 for(const x of [-a*.5,a*.5]){
  put(k,B(.25,.035,.025),F.steel,[center+x,y+.06,z+side*(w/2+.055)],[0,0,.38],null,'shine');
  put(k,defenderCylinder(.024,.24,8),F.steel,[center+x,y+.155,z+side*w/2],[0,0,Math.PI/2],null,'shine');
  for(let j=0;j<4;j++)put(k,TO(.039,.009,3,8),F.amber,[center+x-.09+j*.04,y+.155,z+side*w/2],[0,Math.PI/2,0],null,'shine');
 }
}
function ventBank(k,F,x,y,z,n=5,axis='deck'){
 put(k,B(.34,axis==='deck'?.022:.12,.22),F.recess,[x,y,z]);
 for(let i=0;i<n;i++)put(k,B(.26,.014,.022),F.steel,[x,y+.019,z-.085+i*.17/(n-1)],null,null,'shine');
}
function sensorBlock(k,F,x,y,z,team){
 put(k,B(.16,.075,.15),F.body,[x,y,z],null,null,'shine');put(k,B(.014,.027,.085),team||F.ice,[x+.086,y+.006,z],null,null,'glow');
}
function mountSocket(k,F,y){put(k,defenderCylinder(.48,.06,24),F.recess,[0,y-.055,0]);put(k,defenderCylinder(.43,.035,24),F.steel,[0,y-.0175,0],null,null,'shine');}
// ---------- nine-chassis family: one authored design per class/tier ----------
// Shared by the HF collection and this foundation fallback through an authoring sink, so both renderers draw the same
// silhouettes: S={high, put(geo,mat,color,p,r,scale), mark(geo,x,y,type,side)}; mat is an HF surface id
// (paint|steel|gold|rubber|energy). Class sizes come from CHASSIS_VISUALS. Everything above the deck stays at or below
// the turret ring (meta.ty), so any gun can traverse a full circle without touching armour. Visual only.
function famFinish(P,lunar){P=P||{};const stock=!!lunar&&lunarStock(P);
 // Lunar keeps the approved stock composition (body / graphite plate / gold) and swaps the black body for the paint.
 return {paint:stock?LUNAR.body:P.hull||'#374959',plate:lunar?LUNAR.plate:P.tur||P.hull||'#536372',edge:lunar?LUNAR.gold:P.trim||'#a7b3bc',gold:'#c2a266',steel:'#a2acb8',rubber:'#192028',dark:'#121b25',ice:'#c0eaff',tail:'#b94528',lunar:!!lunar,lunarStock:stock,plateUp:P.tur||P.hull||'#536372'};}
function famTools(S){
 const high=!!S.high,seg=high?16:8;
 const put=(g,m,c,p,r,s)=>S.put(g,m,c,p||[0,0,0],r||[0,0,0],s);
 const box=(x,y,z)=>new THREE.BoxGeometry(x,y,z);
 const cyl=(r,h,n)=>{const g=new THREE.CylinderGeometry(r,r,h,n||seg);g.userData.defenderSmooth=true;return g;};
 // bevelled slab from a top-view outline [x,z], extruded up by h from y=0
 function plate(pts,h,b=.014){if(!high)b=Math.min(b,.008);const s=new THREE.Shape();pts.forEach((p,i)=>i?s.lineTo(p[0],-p[1]):s.moveTo(p[0],-p[1]));s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth:Math.max(.005,h-2*b),bevelEnabled:b>0,bevelThickness:b,bevelSize:b,bevelSegments:1,curveSegments:1});g.rotateX(-Math.PI/2);g.translate(0,b,0);return g;}
 const slab=(pts,y,h,m,c,b)=>put(plate(pts,h,b),m,c,[0,y,0]);
 function panel(x,y,z,l,w,h,m,c,b=.012){const t=Math.min(l,w)*.16;return slab([[-l/2+t,-w/2],[l/2-t,-w/2],[l/2,-w/2+t],[l/2,w/2-t],[l/2-t,w/2],[-l/2+t,w/2],[-l/2,w/2-t],[-l/2,-w/2+t]].map(([a,d])=>[a+x,d+z]),y,h,m,c,b);}
 // vertical slab from a side-elevation outline [x,y], thickness t centred on z
 function wall(pts,z,t,m,c,b=.01){const g=plate(pts.map(([x,y])=>[x,-y]),t,b);g.rotateX(Math.PI/2);return put(g,m,c,[0,0,z-t/2]);}
 function slope(g,x0,x1,drop,base,span=.28){const p=g.attributes.position;for(let i=0;i<p.count;i++){const f=Math.max(0,Math.min(1,(p.getX(i)-x0)/(x1-x0)));if(p.getY(i)>base)p.setY(i,p.getY(i)-drop*f*Math.min(1,(p.getY(i)-base)/span));}if(g.attributes.normal)g.deleteAttribute('normal');return g;}
 // a solid between two outlines; sl=[x0,x1,drop,base,span] slopes its top toward +x (glacis)
 function block(bp,tp,y0,y1,m,c,sl){const g=loft(bp,tp,y0,y1);if(sl)slope(g,...sl);return put(g,m,c);}
 function pipe(a,b,r,c,m='steel'){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),v=B.clone().sub(A),g=cyl(r,v.length(),high?10:6);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.clone().normalize()));return put(g,m,c,A.add(B).multiplyScalar(.5).toArray());}
 function bolt(x,y,z,axis='y',c='#b0bbc6',r=.014){if(!high)return;put(cyl(r,.013,6),'steel',c,[x,y,z],axis==='z'?[Math.PI/2,0,0]:axis==='x'?[0,0,Math.PI/2]:[0,0,0]);}
 // louvres: slats run along x (n across z); grille: slats run across z (n along x)
 function vents(F,x,y,z,l,w,n){panel(x,y,z,l+.04,w+.04,.012,'rubber',F.dark,.004);for(let i=0;i<(high?n:Math.ceil(n/2));i++){const k=high?n:Math.ceil(n/2);put(box(l,.014,.015),'steel','#6f7e8c',[x,y+.017,z-w/2+(i+.5)*w/k],[.18,0,0]);}if(high)for(const s of [-1,1])bolt(x+s*l*.43,y+.026,z+w*.42);}
 function grille(F,x,y,z,l,w,n){panel(x,y,z,l+.04,w+.04,.012,'rubber',F.dark,.004);const k=high?n:Math.ceil(n/2);for(let i=0;i<k;i++)put(box(.016,.014,w),'steel','#6f7e8c',[x-l/2+(i+.5)*l/k,y+.017,z],[0,0,.25]);}
 function crest(r,d){const rr=.85*r,dx=.38*r,x=(r*r-rr*rr+dx*dx)/(2*dx),y=Math.sqrt(r*r-x*x),a=Math.atan2(y,x),b=Math.atan2(y,x-dx),s=new THREE.Shape(),n=high?16:8;
  for(let i=0;i<=n;i++){const t=a+i*(Math.PI*2-2*a)/n;const X=Math.cos(t)*r,Y=Math.sin(t)*r;i?s.lineTo(X,Y):s.moveTo(X,Y);}
  for(let i=1;i<n;i++){const t=-b-i*(Math.PI*2-2*b)/n;s.lineTo(dx+Math.cos(t)*rr,Math.sin(t)*rr);}s.closePath();
  return new THREE.ExtrudeGeometry(s,{depth:Math.max(.003,d-.004),bevelEnabled:high,bevelThickness:.002,bevelSize:.003,bevelSegments:1,curveSegments:1});}
 // headlamp: dark socket and a lens facing +x
 function lamp(F,x,y,z,w=.12){panel(x-.03,y-.03,z,.09,w+.05,.06,'rubber',F.dark,.005);put(box(.018,.022,w),'energy',F.ice,[x+.018,y+.002,z]);}
 // One tracked run (one side): open belt, articulated shoes, road wheels. Pods share one length/height and sit at
 // +-center, so the existing track shader (meta.track) drives every pod. Wheels and shoes carry drive markers.
 function track(F,o,s){
  const c=o.center||0,r=o.height/2,half=(o.length-o.height)/2,z=o.offset,beltY=r+.03,depth=o.depth;
  const shape=new THREE.Shape(),hole=new THREE.Shape(),loop=(sh,l,rr)=>{sh.moveTo(-l,-rr);sh.lineTo(l,-rr);sh.absarc(l,0,rr,-Math.PI/2,Math.PI/2);sh.lineTo(-l,rr);sh.absarc(-l,0,rr,Math.PI/2,Math.PI*1.5);};
  loop(shape,half,r);loop(hole,half,r-.05);shape.holes.push(hole);put(new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:high?6:3}),'rubber',F.rubber,[c,beltY,s*z-depth/2]);
  const mark=(g,x,y,type)=>{if(type===2){const rad=r+.005,cy=y-beltY,L=4*half+2*Math.PI*rad;const ph=Math.abs(x)<=half+.001?(cy>0?x+half:Math.PI*rad+3*half-x):x>0?2*half+Math.acos(Math.max(-1,Math.min(1,cy/rad)))*rad:4*half+Math.PI*rad+Math.acos(Math.max(-1,Math.min(1,-cy/rad)))*rad;type=2+ph/L;}S.mark(g,x+c,y,type,s);return g;};
  const pad=(x,y,ang)=>{mark(put(box(high?.082:.11,.035,depth+.02),'steel','#626c76',[c+x,y,s*z],[0,0,ang]),x,y,2);if(high)mark(put(box(.066,.022,depth*.676),'rubber','#171c20',[c+x,y+.022,s*z],[0,0,ang]),x,y,2);};
  const count=Math.max(5,Math.round(o.length*(high?6.6:3.4)));for(let i=0;i<count;i++)for(const v of [-1,1])pad(-half+i*2*half/(count-1),beltY+v*(r+.005),0);
  const ends=high?(r>.2?8:6):3;for(const e of [-1,1])for(let i=1;i<ends;i++){const a=i*Math.PI/ends;pad(e*(half+Math.sin(a)*(r+.005)),beltY+Math.cos(a)*(r+.005),-e*a);}
  for(let i=0;i<o.wheels;i++){const x=-half+i*2*half/(o.wheels-1),rr=i===0||i===o.wheels-1?o.end:o.road,zz=s*(z+depth/2+.02),y=beltY-.01;
   mark(put(cyl(rr,.072),'rubber',F.rubber,[c+x,y,zz],[Math.PI/2,0,0]),x,y,1+rr);mark(put(cyl(rr*.79,.078),'steel','#4e5f70',[c+x,y,zz+s*.007],[Math.PI/2,0,0]),x,y,1+rr);
   mark(put(cyl(rr*.57,.086),'paint',F.paint,[c+x,y,zz+s*.014],[Math.PI/2,0,0]),x,y,1+rr);mark(put(cyl(rr*.24,.096,high?10:6),'gold',F.gold,[c+x,y,zz+s*.025],[Math.PI/2,0,0]),x,y,1+rr);
   if(high)for(let j=0;j<5;j++){const a=j*Math.PI*2/5;mark(put(cyl(.011,.010,6),'steel','#b4bdc5',[c+x+Math.cos(a)*rr*.66,y+Math.sin(a)*rr*.66,zz+s*.049],[Math.PI/2,0,0]),x,y,1+rr);}
  }
  return {half,r,beltY,top:beltY+r+.04};
 }
 function cores(F,gems,x,y,zs){zs.forEach((z,i)=>{put(cyl(.10,.05,8),'rubber',F.dark,[x,y,z]);const g=gems&&gems[i];if(g&&GEM[g])put(new THREE.OctahedronGeometry(.085),'energy',GEM[g].c,[x,y+.08,z],[0,0,0],[1,1.3,1]);});}
 // turret ring at meta.ty (radius R) and an optional armoured collar down to the deck
 function ring(F,o,R){if(o.ring-o.deck>.085)put(cyl(R+.05,o.ring-.07-o.deck+.02,high?24:12),'paint',F.plate,[0,(o.ring-.07+o.deck-.02)/2,0]);put(cyl(R+.035,.040,high?24:12),'rubber',F.dark,[0,o.ring-.055,0]);put(cyl(R,.036,high?24:12),'steel',F.steel,[0,o.ring-.018,0]);if(high)for(let i=0;i<8;i++){const a=i*Math.PI/4;bolt(Math.cos(a)*R*.9,o.ring+.005,Math.sin(a)*R*.9);}}
 return {high,put,box,cyl,plate,slab,panel,wall,slope,block,pipe,bolt,vents,grille,crest,lamp,track,cores,ring};
}
// the highest armour surface over (x,z): non-indexed triangles, same test the Vault tooth uses on the baked hull
function famSurfaceY(geos,x,z){let best=-1;for(const g of geos){const a=g.attributes.position.array;
 for(let i=0;i<a.length;i+=9){const x0=a[i],z0=a[i+2],x1=a[i+3],z1=a[i+5],x2=a[i+6],z2=a[i+8],d=(z1-z2)*(x0-x2)+(x2-x1)*(z0-z2);if(Math.abs(d)<1e-9)continue;
  const l0=((z1-z2)*(x-x2)+(x2-x1)*(z-z2))/d,l1=((z2-z0)*(x-x2)+(x0-x2)*(z-z2))/d,l2=1-l0-l1;if(l0<-1e-6||l1<-1e-6||l2<-1e-6)continue;const y=l0*a[i+1]+l1*a[i+4]+l2*a[i+7];if(y>best)best=y;}}return best;}
// Lunar Skin premium layer, authored once for all nine family chassis (and reused by the Vanguard T0 starter):
// graphite inlay plates with fine gold frame piping, crisp crescents, blue energy conduits ('lunar' surface: the one material
// that pulses) and a moon core in the hood crescent. Everything is attached flush to existing armour faces; no fins, no
// floating parts. Returns the real seams/vents the ghost-flame wisps rise from (renderer effect anchors, visual only).
function famLunar(T,F,cls,anchor,vp,hull){
 const {put,box,cyl,pipe,slab,wall,crest,high}=T,G=LUNAR.graphite,gold=F.gold,wisps=[];
 const [sx,sy,sz,flat]=anchor.side,cr=cls==='scout'?.085:cls==='titan'?.14:.12,L=cr*2.25,Rf=cr*1.75,top=cr*.80,bot=cr*.82,c=cr*.36;
 const outline=[[-L,0],[-L+c,top],[Rf-c,top],[Rf,0],[Rf-c,-bot],[-L+c,-bot]];
 for(const s of [-1,1]){
  if(flat){
   // the medallion lies on a flat shoulder: [x, z] outline, raised along +y
   const pts=outline.map(([u,v])=>[sx+u,s*sz+v]),y=sy+.009;
   slab(pts,sy-.002,.010,'steel',G,.003);
   const edges=high?pts.map((p,i)=>[p,pts[(i+1)%pts.length]]):[[pts[1],pts[2]],[pts[4],pts[5]]];for(const [a,b] of edges)pipe([a[0],y,a[1]],[b[0],y,b[1]],.0055,gold,'gold');
   const g=crest(cr,.008);g.rotateX(-Math.PI/2);put(g,'gold',gold,[sx,y,s*sz]);
   put(box(L-c*.6-cr*.95,.008,.016),'lunar',LUNAR.energy,[sx-(L-c*.6+cr*.95)/2,y+.002,s*sz]);
   put(box(Rf-c*.6-cr*.85,.008,.012),'lunar',LUNAR.energy,[sx+(Rf-c*.6+cr*.85)/2,y+.002,s*sz]);
   wisps.push([sx-L+c*.6,y+.006,s*sz]);continue;
  }
  // vertical side face at z = s*sz, outward +s*z
  const pts=outline.map(([u,v])=>[sx+u,sy+v]),z=d=>s*(sz+d);
  wall(pts,z(.003),.010,'steel',G,.003);
  const edges=high?pts.map((p,i)=>[p,pts[(i+1)%pts.length]]):[[pts[1],pts[2]],[pts[4],pts[5]]];for(const [a,b] of edges)pipe([a[0],a[1],z(.009)],[b[0],b[1],z(.009)],.0055,gold,'gold');
  put(crest(cr,.008),'gold',gold,[sx,sy,s>0?sz+.009:-(sz+.013)]);
  put(box(L-c*.6-cr*.95,.016,.008),'lunar',LUNAR.energy,[sx-(L-c*.6+cr*.95)/2,sy,z(.011)]);
  put(box(Rf-c*.6-cr*.85,.012,.008),'lunar',LUNAR.energy,[sx+(Rf-c*.6+cr*.85)/2,sy,z(.011)]);
  wisps.push([sx-L+c*.6,sy,z(.014)]);
 }
 // gold crown around the turret ring base, on the deck/collar under the rotating turret
 if(anchor.ring)T.put(new THREE.TorusGeometry(anchor.ring[1]+.045,.016,high?6:4,high?40:20),'gold',gold,[0,anchor.ring[0],0],[Math.PI/2,0,0]);
 // Hood: graphite lozenge inlay seated on the measured armour surface (follows the glacis pitch), gold frame, crest, moon core.
 const r=cls==='scout'?.10:.15,hx=anchor.hood[0],at=x=>Math.max(...[0,-.6*r,.6*r].map(zz=>famSurfaceY(hull,x,zz)));
 let y0=at(hx);if(y0<0)y0=anchor.hood[1];const ya=at(hx-r*1.3),yb=at(hx+r*1.3),pitch=ya>0&&yb>0?Math.max(-.6,Math.min(.6,Math.atan2(yb-ya,r*2.6))):0;
 const seat=(g,lift)=>{g.translate(0,lift,0);g.rotateZ(pitch);g.translate(hx,y0,0);return g;};
 const H=[[-r*1.45,0],[-r*.95,r*1.05],[r*1.05,r*1.05],[r*1.5,0],[r*1.05,-r*1.05],[-r*.95,-r*1.05]];
 put(seat(T.plate(H,.010,.003),-.002),'steel',G);
 const he=high?H.map((p,i)=>[p,H[(i+1)%H.length]]):[[H[1],H[2]],[H[4],H[5]]];
 for(const [a,b] of he){const A=new THREE.Vector3(a[0],.009,a[1]),B=new THREE.Vector3(b[0],.009,b[1]),v=B.clone().sub(A),g=cyl(.0055,v.length(),high?8:6);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize()));g.translate((A.x+B.x)/2,.009,(A.z+B.z)/2);put(seat(g,0),'gold',gold);}
 const hc=crest(r,.008);hc.rotateX(-Math.PI/2);put(seat(hc,.009),'gold',gold);
 put(seat(cyl(r*.30,.008,high?16:8),.013),'lunar',LUNAR.core);
 for(const s of [-1,1])put(seat(box(r*1.5,.006,.014),.012),'lunar',LUNAR.energy,[0,0,s*r*.80]);
 return {wisps:wisps.concat(vp.slice(0,2)),hood:[hx,y0+.02,0]};
}
// mirror a top-view outline [x,z] to the other side (z -> -z)
const famSide=(pts,s)=>pts.map(([x,z])=>[x,z*s]);
function famChassis(cls,tier,P,team,gems,lunar,S){
 const o=CHASSIS_VISUALS[cls][tier],F=famFinish(P,lunar),halos=[],vp=[],hull=[];
 // Lunar: every existing trim line becomes real gold piping and the designs' cyan seams carry the pulsing Lunar energy.
 if(lunar){const sink=S,ch=(m,c)=>m==='energy'&&LUNAR_CHANNELS.has(c);
  S=Object.assign({},sink,{put:(g,m,c,p,r,s)=>{const trim=m==='steel'&&c===F.edge,q=g.parameters;
   // a long, thin trim box: gold piping on top, a blue channel laid just beneath it on the same face
   if(trim&&p&&g.type==='BoxGeometry'&&q.height<=.016&&Math.max(q.width,q.depth)>=.28)sink.put(new THREE.BoxGeometry(q.width*.94,.010,q.depth*.82),'lunar',LUNAR.energy,[p[0],p[1]-q.height/2-.007,p[2]],r,s);
   // over a paint, secondary plates below the deck line (fenders, skirts, lower shields) are the graphite structure; at roof
   // level they keep the paint (its turret colour), so glacis, roof and upper side armour read as the player's paint
   if(m==='paint'&&c===F.plate&&!F.lunarStock){if(!g.boundingBox)g.computeBoundingBox();if(g.boundingBox.max.y+(p?p[1]:0)>o.deck-.03)c=F.plateUp;}
   const out=sink.put(g,trim?'gold':ch(m,c)?'lunar':m,ch(m,c)?LUNAR.energy:c,p,r,s);if(m==='paint'&&out)hull.push(out);return out;}});}
 const T=famTools(S),high=T.high;
 const {put,box,cyl,slab,panel,wall,block,pipe,bolt,lamp}=T;
 // real vent / radiator positions: the Lunar ghost-flame wisps rise from these
 const vents=(F,x,y,z,l,w,n)=>{T.vents(F,x,y,z,l,w,n);vp.push([x,y+.03,z]);},grille=(F,x,y,z,l,w,n)=>{T.grille(F,x,y,z,l,w,n);vp.push([x,y+.03,z]);};
 // every pod on one tank shares one length/height and sits at +-center, so one track uniform drives them all
 let run=null;const tt=o.h+.075;   // tt: top of the tread shoes; fenders and hull overhangs start above it
 const drive=(extra,centers=[0])=>{const t=Object.assign({length:o.len,height:o.h,depth:o.trackW,offset:o.trackZ,wheels:o.wheels,road:Math.min(.20,o.h*.32),end:o.h*.39},extra||{});for(const s of [-1,1])for(const c of centers)T.track(F,Object.assign({},t,{center:c}),s);run={len:t.length,c:centers.length>1?Math.abs(centers[0]):0};};
 const head=(x,y,z,w)=>{for(const s of [-1,1]){lamp(F,x,y,s*z,w);halos.push([x+.02,y,s*z,'#bdeaff',.10]);}};
 const teamBar=(x,y,z,l=.18)=>{for(const s of [-1,1])put(box(l,.018,.026),'energy',team,[x,y,s*z]);};
 const tierBar=(x,y,z)=>{if(tier)for(const s of [-1,1])put(box(.12,.011,.022),'steel',TIERC[tier],[x,y,s*z]);};
 const tails=(x,y,z)=>{for(const s of [-1,1])put(box(.018,.025,.10),'energy',F.tail,[x,y,s*z]);};
 let anchor={hood:[o.len*.25,o.deck+.004],side:[-.2,o.h*.62,o.trackZ+o.trackW/2+.03]},coreAt=[-(o.len/2-.15),[-.22,0,.22]],ringR=cls==='scout'?.36:cls==='titan'?.47:.43;
 const key=cls+':'+tier;
 if(key==='scout:0'){
  // SCOUT: smallest machine. Narrow dart hull riding between two bare, compact four-wheel tracks on exposed arms.
  drive({length:1.70,road:.082,end:.104});
  const bp=[[-.86,-.27],[.30,-.29],[.82,-.08],[.95,0],[.82,.08],[.30,.29],[-.86,.27]];
  block(bp,bp.map(([x,z])=>[x*.93-.03,z*.80]),.11,o.deck,'paint',F.paint,[.10,.95,.15,.20,.20]);
  slab([[-.80,-.20],[.10,-.215],[.10,.215],[-.80,.20]],o.deck-.026,.034,'paint',F.plate,.01);
  block([[.12,-.035],[.86,-.012],[.86,.012],[.12,.035]],[[.12,-.02],[.80,-.006],[.80,.006],[.12,.02]],o.deck-.05,o.deck+.012,'steel',F.edge,[.12,.86,.12,o.deck-.06,.10]);
  for(const s of [-1,1]){
   for(const x of [-.56,.0,.50]){pipe([x,.21,s*.24],[x,.21,s*(o.trackZ-o.trackW/2+.02)],.026,'#7b8792');put(box(.05,.09,.05),'steel','#5c6772',[x,.25,s*.38]);}
   slab(famSide([[-.80,o.trackZ-.115],[.64,o.trackZ-.115],[.78,o.trackZ-.05],[.66,o.trackZ+.115],[-.80,o.trackZ+.115]],s),tt,.022,'paint',F.paint,.006);
   put(box(1.0,.012,.016),'steel',F.edge,[-.10,tt+.028,s*(o.trackZ+.07)]);
   pipe([-.78,.30,s*.16],[-.97,.30,s*.16],.032,F.steel);put(cyl(.026,.02,8),'rubber',F.dark,[-.975,.30,s*.16],[0,0,Math.PI/2]);
   put(box(.20,.016,.02),'energy',team,[-.10,.30,s*.285]);
  }
  vents(F,-.58,o.deck+.002,0,.24,.22,5);head(.70,.29,.13,.07);tails(-.87,.25,.20);tierBar(-.42,o.deck+.012,.17);
  anchor={hood:[.48,o.deck-.02],side:[-.25,.26,.285]};coreAt=[-.77,[-.14,0,.14]];
 }else if(key==='scout:1'){
  // STRIDER: longer speed recon. Blunt chisel nose, split shield pods over each track, rear speed fins, sensor pod.
  drive({length:1.92,road:.086,end:.108});
  const bp=[[-.98,-.31],[.52,-.31],[1.0,-.19],[1.0,.19],[.52,.31],[-.98,.31]];
  block(bp,[[-.94,-.26],[.40,-.26],[.78,-.17],[.78,.17],[.40,.26],[-.94,.26]],.11,o.deck,'paint',F.paint,[.30,1.0,.12,.22,.18]);
  put(box(.04,.07,.40),'steel',F.edge,[.99,.17,0]);
  for(const s of [-1,1]){
   const zi=o.trackZ-o.trackW/2-.01,zo=o.trackZ+o.trackW/2+.03;
   // split shield pods: a cap over the tread and a raked outer shield clear of the wheels, front and rear
   for(const [x0,x1] of [[.10,.86],[-.98,-.22]]){
    block(famSide([[x0,zi-.01],[x1,zi-.01],[x1+.12,(zi+zo)/2],[x1,zo+.15],[x0,zo+.15]],s),famSide([[x0+.03,zi+.01],[x1-.05,zi+.01],[x1+.04,(zi+zo)/2],[x1-.05,zo+.13],[x0+.03,zo+.13]],s),tt,tt+.05,'paint',F.plate);
    wall([[x0,.13],[x1,.13],[x1+.12,.25],[x1+.12,tt+.01],[x0,tt+.01]],s*(zo+.125),.045,'paint',F.paint,.008);
    put(box((x1-x0)*.7,.012,.016),'steel',F.edge,[(x0+x1)/2,.22,s*(zo+.15)]);
   }
   wall([[-1.0,o.deck-.01],[-.74,o.deck-.01],[-.88,.52],[-1.02,.52]],s*.24,.026,'paint',F.plate,.006);
   put(box(.20,.015,.018),'energy',team,[.48,tt+.055,s*(zi+.06)]);
  }
  for(const s of [-1,1])vents(F,-.64,o.deck+.002,s*.14,.30,.10,4);
  panel(.66,o.deck,-.17,.13,.11,.085,'steel',F.steel,.006);put(box(.015,.03,.06),'energy','#6bcde5',[.73,o.deck+.05,-.17]);
  head(.95,.29,.15,.07);tails(-.99,.26,.22);tierBar(-.40,o.deck+.012,.18);
  anchor={hood:[.55,o.deck-.035],side:[-.60,.20,o.trackZ+o.trackW/2+.035]};coreAt=[-.86,[-.15,0,.15]];
 }else if(key==='scout:2'){
  // PHANTOM: lowest scout. Faceted stealth lens hull, swept wing shoulders over four separated articulated pods.
  const pc=.53;drive({length:.84,wheels:3,road:.072,end:.088},[-pc,pc]);
  const bp=[[-.98,-.14],[-.62,-.27],[.30,-.28],[.90,-.10],[1.02,0],[.90,.10],[.30,.28],[-.62,.27],[-.98,.14]];
  block(bp,bp.map(([x,z])=>[x*.92-.02,z*.62]),.10,o.deck,'paint',F.paint,[.20,1.02,.11,.20,.15]);
  block([[-.70,-.05],[.50,-.06],[.70,0],[.50,.06],[-.70,.05]],[[-.66,-.025],[.44,-.03],[.60,0],[.44,.03],[-.66,.025]],o.deck-.01,o.deck+.035,'paint',F.plate);
  put(box(.24,.028,.04),'steel',F.steel,[1.10,.19,0]);put(box(.02,.02,.03),'energy','#6bcde5',[1.225,.19,0]);
  for(const s of [-1,1]){
   slab(famSide([[.56,.22],[.06,.80],[-.38,.80],[-.30,.22]],s),tt,.04,'paint',F.plate,.01);
   put(box(.50,.012,.016),'steel',F.edge,[-.06,tt+.045,s*.62],[0,s*.85,0]);
   for(const c of [-pc,pc]){
    slab(famSide([[c-.40,o.trackZ-.12],[c+.34,o.trackZ-.12],[c+.42,o.trackZ],[c+.34,o.trackZ+.12],[c-.40,o.trackZ+.12]],s),tt,.026,'paint',F.paint,.006);
    pipe([c,.15,s*.22],[c,.15,s*(o.trackZ-o.trackW/2)],.03,'#7b8792');put(cyl(.05,.05,10),'gold',F.gold,[c,.15,s*(o.trackZ-o.trackW/2-.02)],[Math.PI/2,0,0]);
   }
   put(box(.022,.018,.10),'energy',team,[-.93,.37,s*.28]);
   wall([[-1.0,.25],[-.80,.25],[-.86,.40],[-.98,.40]],s*.30,.024,'paint',F.plate,.005);
  }
  put(box(.06,.04,.62),'steel',F.steel,[-.92,.37,0]);put(box(.03,.012,.50),'energy','#6bcde5',[-.95,.394,0]);
  grille(F,-.55,o.deck+.004,0,.22,.20,5);head(.86,.25,.09,.05);tails(-.99,.22,.12);tierBar(-.30,o.deck+.012,.15);
  anchor={hood:[.52,o.deck-.045],side:[-.08,tt+.042,.55,'flat']};coreAt=[-.78,[-.12,0,.12]];
 }else if(key==='vanguard:1'){
  // SENTINEL: defensive medium. Upright squared prow and bumper, tall vertical side walls, square forward shoulder
  // shields standing proud of the tracks, a tall armoured sensor housing on the rear deck.
  drive();
  const zi=o.trackZ-o.trackW/2,zo=o.trackZ+o.trackW/2;
  block([[-1.24,-zi+.04],[1.10,-zi+.04],[1.22,-zi+.14],[1.22,zi-.14],[1.10,zi-.04],[-1.24,zi-.04]],[[-1.22,-zi+.06],[1.12,-zi+.06],[1.18,-zi+.14],[1.18,zi-.14],[1.12,zi-.06],[-1.22,zi-.06]],.16,.57,'paint',F.paint);
  // squared casemate with near-vertical sides standing on flat fender shelves over the tracks
  block([[-1.26,-zi-.02],[1.04,-zi-.02],[1.20,-zi+.12],[1.20,zi-.12],[1.04,zi+.02],[-1.26,zi+.02]],[[-1.24,-zi+.05],[.96,-zi+.05],[1.08,-zi+.16],[1.08,zi-.16],[.96,zi-.05],[-1.24,zi-.05]],tt,o.deck,'paint',F.paint,[.80,1.2,.07,.6,.10]);
  for(const s of [-1,1]){slab(famSide([[-1.27,zi-.04],[1.12,zi-.04],[1.24,zi+.10],[1.24,zo+.06],[-1.27,zo+.06]],s),tt,.05,'paint',F.plate,.01);
   put(box(2.0,.012,.016),'steel',F.edge,[-.15,tt+.056,s*(zi+.02)]);if(high)for(let i=0;i<6;i++)bolt(-1.1+i*.4,tt+.055,s*(zo+.01));}
  put(box(.11,.40,1.22),'paint',F.plate,[1.25,.39,0],[0,0,.10]);put(box(.07,.07,1.52),'steel',F.steel,[1.32,.24,0]);
  for(const z of [-.36,0,.36])put(box(.02,.30,.012),'rubber',F.dark,[1.31,.40,z],[0,0,.10]);
  slab([[-.95,-.50],[.30,-.50],[.30,.50],[-.95,.50]],o.deck-.02,.04,'paint',F.plate,.012);put(box(.30,.03,.30),'paint',F.plate,[.62,o.deck,0]);if(high)for(const z of [-.1,.1])bolt(.62,o.deck+.016,z);
  for(const s of [-1,1]){
   // upright walls hang over the tread run, clear of the road wheels; the square shoulder shield stands proud
   wall([[.40,.45],[1.24,.45],[1.32,.52],[1.32,.755],[.40,.755]],s*(zo+.085),.07,'paint',F.plate,.012);
   wall([[.40,.70],[1.30,.70],[1.30,.755],[.40,.755]],s*(zo-.005),.12,'paint',F.plate,.008);
   wall([[-1.26,.45],[.40,.45],[.40,tt+.05],[-1.26,tt+.05]],s*(zo+.035),.05,'paint',F.paint,.01);
   for(const x of [-.92,-.48,-.04])put(box(.018,.22,.012),'rubber',F.dark,[x,.57,s*(zo+.056)]);
   if(high)for(const x of [-1.15,-.70,-.26,.25])bolt(x,.50,s*(zo+.058),'z');
   put(box(.70,.012,.02),'steel',F.edge,[.86,.70,s*(zo+.122)]);put(box(.22,.02,.02),'energy',team,[.62,.60,s*(zo+.122)]);
   put(box(.14,.06,.20),'rubber',F.dark,[-1.27,.50,s*.62]);put(box(.03,.03,.14),'energy',F.tail,[-1.30,.50,s*.62]);
  }
  panel(-1.02,o.deck,.40,.22,.20,.075,'paint',F.plate,.012);put(box(.02,.03,.12),'energy','#83c6df',[-.905,o.deck+.045,.40]);pipe([-1.10,o.deck+.07,.40],[-1.10,o.deck+.075,.52],.012,F.steel);
  vents(F,-.95,o.deck+.02,-.30,.26,.26,6);head(1.30,.47,.40,.12);tierBar(-.35,o.deck+.022,.54);
  anchor={hood:[.80,o.deck-.05],side:[-.40,.58,zo+.062]};coreAt=[-1.12,[-.24,0,.24]];
 }else if(key==='vanguard:2'){
  // PALADIN: elite medium assault. Three stacked chevron glacis layers, flared angular cheek armour, two-tier skirts
  // with a trim line, reinforced flank modules and rear cooling banks.
  drive();
  const zi=o.trackZ-o.trackW/2,zo=o.trackZ+o.trackW/2;
  block([[-1.30,-zi+.03],[.95,-zi+.03],[1.32,-.40],[1.32,.40],[.95,zi-.03],[-1.30,zi-.03]],[[-1.28,-zi+.05],[.92,-zi+.05],[1.24,-.38],[1.24,.38],[.92,zi-.05],[-1.28,zi-.05]],.16,.58,'paint',F.paint);
  block([[-1.32,-.98],[.62,-.98],[1.38,-.22],[1.42,0],[1.38,.22],[.62,.98],[-1.32,.98]],[[-1.30,-.94],[.56,-.94],[1.24,-.20],[1.28,0],[1.24,.20],[.56,.94],[-1.30,.94]],tt,o.deck-.02,'paint',F.paint,[.55,1.42,.10,.6,.09]);
  const chev=(xa,w,d,y,t,c)=>{const p=[[xa,0],[xa-.72,w],[xa-.72-d,w],[xa-d,0],[xa-.72-d,-w],[xa-.72,-w]];T.put(T.plate(p,t,.012),'paint',c,[0,y,0]);};
  chev(1.36,.70,.18,.585,.06,F.plate);chev(1.18,.62,.16,.61,.06,F.paint);chev(1.00,.54,.15,.635,.07,F.plate);
  for(const s of [-1,1]){
   block(famSide([[.50,.94],[1.16,.86],[1.30,.98],[.78,zo+.05],[.44,zo+.03]],s),famSide([[.54,.95],[1.08,.89],[1.18,.98],[.76,zo+.01],[.50,zo]],s),tt+.005,o.deck-.01,'paint',F.plate);
   // two-tier skirt: a raked upper strip and a row of lower leaves, both clear of the road wheels
   block(famSide([[-1.30,zo+.01],[.42,zo+.01],[.42,zo+.075],[-1.30,zo+.075]],s),famSide([[-1.30,zo-.04],[.42,zo-.04],[.42,zo+.005],[-1.30,zo+.005]],s),.53,o.deck-.03,'paint',F.paint);
   for(let i=0;i<4;i++){const x=-1.20+i*.42;wall([[x,.455],[x+.38,.455],[x+.36,.535],[x+.02,.535]],s*(zo+.06),.04,'paint',i%2?F.paint:F.plate,.008);}
   put(box(1.70,.014,.02),'steel',F.edge,[-.44,.535,s*(zo+.085)]);
   for(const x of [-.78,-.24])panel(x,o.deck-.02,s*.80,.34,.26,.11,'paint',F.plate,.014);
   if(high)for(const x of [-.78,-.24])for(const d of [-.1,.1])bolt(x+d,o.deck+.095,s*.80);
   put(box(.20,.02,.026),'energy',team,[.80,.64,s*(zo+.03)],[0,s*.14,0]);
   pipe([-1.33,.52,s*.55],[-1.33,o.deck-.03,s*.55],.045,F.steel);put(cyl(.04,.02,10),'rubber',F.dark,[-1.33,o.deck-.02,s*.55]);
   vents(F,-1.02,o.deck,s*.40,.30,.22,6);
  }
  head(1.22,.58,.90,.10);tails(-1.33,.40,.72);tierBar(-.50,o.deck+.012,.55);
  anchor={hood:[.80,o.deck+.01],side:[-.56,.495,zo+.082]};coreAt=[-1.18,[-.24,0,.24]];
 }else if(key==='titan:0'){
  // TITAN "Siege Warden": a faceted arrowhead hull whose flanks rake down over the widest tracks, layered slope armour
  // split by energy seams, overlapping skirt scales above exposed suspension struts, pointed track horns, an undercut
  // beak and twin radiator stacks at the stern.
  drive({length:2.70,road:.19,end:.225});   // a shorter run: the arrowhead nose and tapered stern project beyond the tracks
  const zi=o.trackZ-o.trackW/2,zo=o.trackZ+o.trackW/2,glow='#5fd4ff',a=Math.atan2(o.deck-tt,.36);
  block([[-1.40,-zi+.04],[1.02,-zi+.04],[1.44,-.30],[1.44,.30],[1.02,zi-.04],[-1.40,zi-.04]],[[-1.38,-zi+.06],[1.0,-zi+.06],[1.38,-.28],[1.38,.28],[1.0,zi-.06],[-1.38,zi-.06]],.18,.66,'paint',F.paint);
  block([[1.0,-.62],[1.50,-.18],[1.58,0],[1.50,.18],[1.0,.62]],[[1.0,-.50],[1.40,-.12],[1.46,0],[1.40,.12],[1.0,.50]],.16,.46,'paint',F.plate);
  put(box(.05,.05,.40),'steel',F.edge,[1.52,.20,0]);
  const up=[[-1.48,-.98],[-1.24,-1.20],[.62,-1.20],[1.38,-.52],[1.50,0],[1.38,.52],[.62,1.20],[-1.24,1.20],[-1.48,.98]];
  const top=[[-1.40,-.70],[-1.20,-.84],[.50,-.84],[1.06,-.40],[1.16,0],[1.06,.40],[.50,.84],[-1.20,.84],[-1.40,.70]];
  block(up,top,tt,o.deck,'paint',F.paint);
  // raised armoured roof with recessed seams
  slab([[-1.30,-.62],[-1.10,-.74],[.42,-.74],[.86,-.34],[.86,.34],[.42,.74],[-1.10,.74],[-1.30,.62]],o.deck-.02,.04,'paint',F.plate,.012);
  for(const s of [-1,1]){
   // three layered plates on each raked flank, seams lit between them
   for(const [x0,x1] of [[-1.18,-.64],[-.58,-.04],[.02,.46]]){const w=.30,g=T.plate([[x0,-w/2],[x1,-w/2],[x1-.05,w/2],[x0+.05,w/2]],.032,.01);put(g,'paint',x0<-1?F.plate:x0<0?F.paint:F.plate,[0,(o.deck+tt)/2+.02*Math.cos(a),s*(1.02+.02*Math.sin(a))],[s*a,0,0]);}
   for(const x of [-.61,-.01,.49])pipe([x,o.deck+.004,s*.84],[x,tt+.004,s*1.20],.009,glow,'energy');
   pipe([.50,o.deck+.005,s*.84],[1.06,o.deck+.005,s*.40],.009,glow,'energy');
   // overlapping skirt scales over the tread run; suspension struts stand exposed between the road wheels
   for(let i=0;i<5;i++){const x=-1.12+i*.42;wall([[x,.545],[x+.42,.545],[x+.46,tt+.045],[x-.02,tt+.045]],s*(zo+(i%2?.085:.055)),.045,'paint',i%2?F.plate:F.paint,.01);put(box(.30,.012,.014),'steel',F.edge,[x+.22,.60,s*(zo+(i%2?.11:.08))]);}
   for(let i=0;i<6;i++){const x=-1.06+(i+.5)*2.12/6;pipe([x,.14,s*1.27],[x,.36,s*1.27],.026,'#7b8792');pipe([x,.36,s*1.27],[x,.54,s*1.27],.015,F.edge);put(cyl(.034,.03,10),'gold',F.gold,[x,.36,s*1.27]);}
   // pointed horns over the track fronts, each carrying a headlamp
   block(famSide([[.90,zi],[1.24,zi+.05],[1.40,(zi+zo)/2],[1.24,zo+.02],[.90,zo+.02]],s),famSide([[.90,zi+.03],[1.16,zi+.07],[1.28,(zi+zo)/2],[1.16,zo-.02],[.90,zo-.02]],s),tt,tt+.10,'paint',F.plate);
   pipe([.92,tt+.105,s*(zo-.05)],[1.30,tt+.06,s*(zi+.14)],.008,glow,'energy');
   // stern radiator stacks: thin heat-sink fins in an armoured frame, clear of the core sockets and below the gun line
   // radiator banks recessed into the stern hump: heat-sink fins flush with its roof
   panel(-1.30,o.ring+.04,s*.38,.26,.40,.012,'rubber',F.dark,.004);vp.push([-1.30,o.ring+.08,s*.38]);
   for(let i=0;i<6;i++)put(box(.016,.03,.36),'steel',i%2?'#7d8994':F.steel,[-1.41+i*.045,o.ring+.065,s*.38]);
   pipe([-1.12,o.ring+.058,s*.62],[-1.44,o.ring+.058,s*.62],.009,glow,'energy');
   put(box(.03,.07,.20),'energy','#ff7a3a',[-1.455,.55,s*.46]);put(box(.06,.12,.28),'rubber',F.dark,[-1.425,.55,s*.46]);
   put(box(.26,.022,.028),'energy',team,[.20,o.deck+.004,s*.79]);
  }
  // the raked stern hump: the hull rises toward the rear like a crouched predator, below the gun line
  block([[-1.47,-.74],[-.92,-.74],[-.92,.74],[-1.47,.74]],[[-1.44,-.66],[-1.12,-.66],[-1.12,.66],[-1.44,.66]],o.deck-.01,o.ring+.055,'paint',F.plate);
  put(box(.03,.03,1.30),'steel',F.edge,[-1.115,o.ring+.058,0]);
  // armoured spine ridge running down the glacis, team chevron either side
  block([[.55,-.07],[1.48,-.02],[1.48,.02],[.55,.07]],[[.55,-.03],[1.36,-.008],[1.36,.008],[.55,.03]],.60,o.deck+.035,'paint',F.plate,[1.0,1.48,.22,.62,.25]);
  for(const s of [-1,1])pipe([1.06,o.deck-.008,s*.30],[1.34,.75,s*.06],.011,team,'energy');
  head(1.36,tt+.05,1.0,.09);tierBar(-.30,o.deck+.016,.60);
  anchor={hood:[.74,o.deck+.02],side:[-.30,.625,zo+.11]};coreAt=[-.80,[-.24,0,.24]];
 }else if(key==='titan:1'){
  // BULWARK "Bastion Ram": a moving fortress. Battered (inward-leaning) bastion walls in three segments with glowing
  // slits and buttresses, a raked V-plow with ribbed faces, corner battlement towers at the stern, a recessed deck.
  drive({road:.19,end:.225});
  const zi=o.trackZ-o.trackW/2,zo=o.trackZ+o.trackW/2,glow='#5fd4ff',top=o.ring-.01;
  block([[-1.42,-zi+.03],[1.30,-zi+.03],[1.42,-zi+.12],[1.42,zi-.12],[1.30,zi-.03],[-1.42,zi-.03]],[[-1.40,-zi+.05],[1.28,-zi+.05],[1.38,-zi+.12],[1.38,zi-.12],[1.28,zi-.05],[-1.40,zi-.05]],.18,.65,'paint',F.paint);
  block([[-1.46,-1.04],[-1.30,-1.14],[1.22,-1.14],[1.40,-.98],[1.40,.98],[1.22,1.14],[-1.30,1.14],[-1.46,1.04]],[[-1.42,-.94],[-1.28,-1.02],[1.10,-1.02],[1.26,-.88],[1.26,.88],[1.10,1.02],[-1.28,1.02],[-1.42,.94]],tt,o.deck,'paint',F.paint);
  // the plow: two raked wings meeting in a prow, faces ribbed, a dark throat behind
  for(const s of [-1,1]){
   const bw=famSide([[1.12,1.30],[1.30,1.30],[1.66,0],[1.52,0]],s),tw=famSide([[.96,1.24],[1.12,1.24],[1.50,0],[1.36,0]],s);block(bw,tw,.06,.74,'paint',F.plate);
   // a second, layered armour band across the upper plow face, trimmed along its lower edge
   const fl=k=>[[1.30-.18*k,1.30-.06*k],[1.66-.16*k,0]],band=(k,dx)=>{const [o2,t2]=fl(k);return famSide([[o2[0]+dx,o2[1]],[t2[0]+dx,0],[t2[0]+dx-.10,0],[o2[0]+dx-.10,o2[1]]],s);};
   block(band(.52,.035),band(.92,.035),.06+.68*.52,.06+.68*.92,'paint',F.paint);
   {const [o2,t2]=fl(.52);pipe([t2[0]+.04,.06+.68*.52,0],[o2[0]+.04,.06+.68*.52,s*o2[1]],.014,F.edge);}
  }
  put(box(.06,.70,.06),'paint',F.plate,[1.60,.40,0],[0,0,.24]);put(box(.16,.40,.50),'rubber',F.dark,[1.40,.30,0]);
  for(const s of [-1,1]){
   // three battered wall segments with slits between them and buttresses on the outer face
   // wall heads lean further in toward bow and stern, so the fortress reads as an elongated hexagon from above
   const lean=x=>x>.30?-(x-.30)/.84*.10:x<-.66?-(-.66-x)/.82*.08:0;
   for(const [x0,x1] of [[-1.48,-.66],[-.60,.24],[.30,1.14]]){
    block(famSide([[x0,1.28],[x1,1.28],[x1,1.33],[x0,1.33]],s),famSide([[x0+.03,1.22+lean(x0+.03)],[x1-.03,1.22+lean(x1-.03)],[x1-.03,1.29+lean(x1-.03)],[x0+.03,1.29+lean(x0+.03)]],s),.12,top,'paint',x0<-1||x0>0?F.plate:F.paint);
    put(box(x1-x0-.12,.014,.012),'rubber',F.dark,[(x0+x1)/2,.50,s*1.32]);if(high)for(const d of [.15,.5,.85])bolt(x0+(x1-x0)*d,.40,s*1.33,'z');
    const xb=(x0+x1)/2;block(famSide([[xb-.08,1.32],[xb+.08,1.32],[xb+.08,1.37],[xb-.08,1.37]],s),famSide([[xb-.05,1.28+lean(xb)],[xb+.05,1.28+lean(xb)],[xb+.05,1.30+lean(xb)],[xb-.05,1.30+lean(xb)]],s),.12,.78,'paint',F.paint);
    pipe([x0+.03,top+.004,s*(1.255+lean(x0+.03))],[x1-.03,top+.004,s*(1.255+lean(x1-.03))],.010,F.edge);
   }
   for(const x of [-.63,.27])put(box(.03,.55,.03),'energy',glow,[x,.50,s*1.29]);
   slab(famSide([[-1.46,1.06],[1.18,1.06],[1.18,1.24],[-1.46,1.24]],s),o.deck-.03,.03,'paint',F.dark,.006);
   // forward shoulder towers on the wall heads
   block(famSide([[.52,.98],[1.16,.98],[1.28,1.08],[1.20,1.20],[.52,1.24]],s),famSide([[.58,1.03],[1.08,1.03],[1.16,1.08],[1.10,1.15],[.58,1.20]],s),o.deck-.02,top,'paint',F.plate,[.9,1.30,.06,o.deck,.08]);
   pipe([.62,top+.004,s*1.04],[1.10,top+.004,s*1.04],.008,glow,'energy');
   // stern battlement towers (crenellated) beside the core sockets
   block(famSide([[-1.46,.52],[-1.02,.52],[-1.02,1.0],[-1.46,1.0]],s),famSide([[-1.42,.56],[-1.06,.56],[-1.06,.96],[-1.42,.96]],s),o.deck-.01,o.ring+.03,'paint',F.plate);
   for(const z of [.60,.78,.94])put(box(.30,.035,.08),'paint',F.paint,[-1.24,o.ring+.045,s*z]);
   put(box(.24,.02,.03),'energy',team,[-1.24,o.ring-.02,s*1.005]);
   put(box(.16,.10,.26),'rubber',F.dark,[-1.48,.62,s*.72]);put(box(.03,.04,.18),'energy',F.tail,[-1.565,.62,s*.72]);
   put(box(.30,.022,.03),'energy',team,[-.15,.70,s*1.335]);
  }
  slab([[-.20,-.86],[.60,-.86],[.60,.86],[-.20,.86]],o.deck-.015,.035,'paint',F.plate,.01);
  grille(F,-.78,o.deck+.004,0,.32,.50,6);head(1.34,.66,.60,.12);tierBar(-.30,o.deck+.016,.78);
  anchor={hood:[.76,o.deck+.02],side:[-.85,.45,1.318]};coreAt=[-1.24,[-.25,0,.25]];
 }else{
  // COLOSSUS "Dreadnought": the Epic flagship. A stepped, angular warship rather than a slab: a dark ram prow under a
  // three-plate stepped glacis, an octagonal citadel with sloped walls, terraced sponsons over four track pods (the front
  // pair raked down toward the bow), a deep waist cutaway exposing the pylons and hydraulics, layered skirts, a raised
  // command bridge and an engine deck with twin exhaust stacks per side. Paint panels / gunmetal frame / trim carry the shape.
  const pc=.80;drive({length:1.42,wheels:4,road:.20,end:.24},[-pc,pc]);
  const zi=o.trackZ-o.trackW/2,glow='#5fd4ff',gm='#4b5661',gm2='#323b46';
  const yT=(y1,x0,x1,drop,x)=>y1-drop*Math.max(0,Math.min(1,(x-x0)/(x1-x0)));
  // gunmetal keel between the pods and a dark faceted ram prow under the glacis
  block([[-1.50,-zi+.03],[1.28,-zi+.03],[1.48,-.50],[1.48,.50],[1.28,zi-.03],[-1.50,zi-.03]],[[-1.48,-zi+.05],[1.24,-zi+.05],[1.42,-.48],[1.42,.48],[1.24,zi-.05],[-1.48,zi-.05]],.18,.70,'steel',gm);
  block([[1.18,-.46],[1.58,-.16],[1.66,0],[1.58,.16],[1.18,.46]],[[1.18,-.40],[1.54,-.12],[1.61,0],[1.54,.12],[1.18,.40]],.18,.35,'steel',gm2);
  // stepped multi-plate glacis: three arrowhead plates, each raked toward the bow and stepped back from the one below
  const G=[[.62,.74,.34,1.00,1.62,.18,'paint',F.paint,[[.62,.74],[1.24,.66],[1.58,.20],[1.62,0]],[[.62,.70],[1.20,.62],[1.50,.18],[1.54,0]]],
   [.50,.82,.70,.90,1.44,.12,'paint',F.plate,[[.50,.68],[1.06,.60],[1.40,.18],[1.44,0]],[[.50,.64],[1.02,.56],[1.34,.15],[1.38,0]]],
   [.36,.90,.80,.75,1.20,.10,'paint',F.paint,[[.36,.64],[.86,.56],[1.16,.16],[1.20,0]],[[.36,.60],[.82,.52],[1.10,.13],[1.14,0]]]];
  const full=h=>h.concat(h.slice(0,-1).reverse().map(([x,z])=>[x,-z]));
  for(const [,y1,y0,x0,x1,drop,m,c,bp,tp] of G){block(full(bp),full(tp),y0,y1,m,c,[x0,x1,drop,y0+.04,y1-y0-.04]);
   const e=tp.slice(1);for(let i=0;i<e.length-1;i++)for(const s of [-1,1])pipe([e[i][0],yT(y1,x0,x1,drop,e[i][0])+.004,s*e[i][1]],[e[i+1][0],yT(y1,x0,x1,drop,e[i+1][0])+.004,s*e[i+1][1]],.007,F.edge);}
  // octagonal citadel with sloped walls, inset roof plates split by lit seams
  block([[-1.00,-.78],[-.80,-.86],[.40,-.86],[.70,-.66],[.70,.66],[.40,.86],[-.80,.86],[-1.00,.78]],[[-.96,-.68],[-.76,-.76],[.36,-.76],[.62,-.58],[.62,.58],[.36,.76],[-.76,.76],[-.96,.68]],tt-.005,o.deck,'paint',F.paint);
  for(const s of [-1,1]){slab(famSide([[-.90,.48],[.26,.48],[.48,.60],[.32,.72],[-.72,.72],[-.90,.62]],s),o.deck-.02,.04,'paint',F.plate,.01);pipe([-.88,o.deck+.005,s*.455],[.26,o.deck+.005,s*.455],.008,glow,'energy');}
  vents(F,-.60,o.deck+.004,-.58,.26,.12,5);vents(F,-.60,o.deck+.004,.58,.26,.12,5);
  // raised command bridge behind the turret: sloped front with a vision slit, periscopes on the roof
  block([[-1.46,-.62],[-1.04,-.62],[-.98,-.50],[-.98,.50],[-1.04,.62],[-1.46,.62]],[[-1.42,-.54],[-1.14,-.54],[-1.10,-.44],[-1.10,.44],[-1.14,.54],[-1.42,.54]],.88,1.02,'paint',F.plate);
  put(box(.03,.022,.80),'energy',F.ice,[-1.035,.955,0],[0,0,.70]);put(box(.05,.05,.86),'rubber',F.dark,[-1.05,.95,0],[0,0,.70]);
  for(const z of [-.30,.30]){put(box(.08,.022,.10),'steel',gm,[-1.28,1.031,z]);put(box(.012,.014,.07),'energy',F.ice,[-1.237,1.032,z]);}
  put(box(.30,.012,.016),'steel',F.edge,[-1.28,1.026,0]);
  // engine deck and stern: chamfered rear hull, grille, recessed exhaust ports, tail lights
  block([[-1.66,-.58],[-1.40,-.72],[-.98,-.72],[-.98,.72],[-1.40,.72],[-1.66,.58]],[[-1.62,-.54],[-1.38,-.66],[-.98,-.66],[-.98,.66],[-1.38,.66],[-1.62,.54]],.30,.86,'paint',F.paint);
  grille(F,-1.55,.86,0,.12,.60,5);
  for(const s of [-1,1]){put(cyl(.13,.03,high?18:10),'steel',F.steel,[-1.655,.58,s*.34],[0,0,Math.PI/2]);put(cyl(.10,.034,high?16:8),'rubber',F.dark,[-1.658,.58,s*.34],[0,0,Math.PI/2]);put(cyl(.055,.036,high?12:8),'energy','#ff8a3d',[-1.66,.58,s*.34],[0,0,Math.PI/2]);}
  tails(-1.665,.78,.46);put(box(.02,.05,.30),'steel',gm,[-1.67,.42,0]);
  for(const s of [-1,1]){
   // terraced sponsons over the pods: the front pair rakes down toward the bow, the rear pair stays high at the stern
   block(famSide([[.30,.86],[1.08,.86],[1.44,1.00],[1.22,1.34],[.30,1.34]],s),famSide([[.33,.90],[1.04,.90],[1.36,1.01],[1.17,1.29],[.33,1.29]],s),tt-.005,.87,'paint',F.paint,[.30,1.44,.15,.72,.15]);
   block(famSide([[.36,.94],[.98,.94],[1.22,1.03],[1.08,1.18],[.36,1.18]],s),famSide([[.39,.97],[.94,.97],[1.15,1.04],[1.03,1.15],[.39,1.15]],s),.70,.93,'paint',F.plate,[.30,1.44,.15,.72,.15]);
   pipe([.39,yT(.93,.30,1.44,.15,.39)+.004,s*1.15],[1.03,yT(.93,.30,1.44,.15,1.03)+.004,s*1.15],.007,F.edge);
   block(famSide([[-.30,.86],[-1.32,.86],[-1.56,1.00],[-1.40,1.34],[-.30,1.34]],s),famSide([[-.33,.90],[-1.28,.90],[-1.50,1.01],[-1.35,1.29],[-.33,1.29]],s),tt-.005,.80,'paint',F.paint);
   block(famSide([[-.28,.94],[-1.16,.94],[-1.30,1.03],[-1.20,1.18],[-.28,1.18]],s),famSide([[-.31,.97],[-1.13,.97],[-1.25,1.04],[-1.16,1.15],[-.31,1.15]],s),.76,.86,'paint',F.plate);
   put(box(.82,.012,.016),'steel',F.edge,[-.72,.866,s*1.155]);
   // twin exhaust stacks on the rear terrace
   for(const x of [-1.24,-1.38]){put(cyl(.055,.24,high?14:8),'steel',gm,[x,.92,s*1.04]);put(cyl(.068,.024,high?14:8),'steel',F.steel,[x,1.024,s*1.04]);put(cyl(.042,.008,high?12:6),'rubber',F.dark,[x,1.036,s*1.04]);}
   vp.push([-1.31,1.04,s*1.04]);
   // layered skirts: a full-length back plate with staggered raked leaves in front over the forward pod, one heavy slab aft
   wall([[.30,.44],[1.22,.44],[1.34,.56],[1.34,.72],[.30,.72]],s*1.335,.04,'paint',F.plate,.008);
   for(let i=0;i<3;i++){const a=.34+i*.32;wall([[a,.40],[a+.26,.40],[a+.30,.64],[a+.04,.64]],s*1.375,.035,'paint',F.paint,.007);if(high)for(const y of [.46,.58])bolt(a+.15+(y-.40)*.15,y,s*1.394,'z');if(i<2)put(box(.012,.14,.01),'energy',glow,[a+.30,.53,s*1.357]);}
   wall([[-1.50,.56],[-1.42,.42],[-.40,.42],[-.34,.50],[-.34,.72],[-1.50,.72]],s*1.375,.035,'paint',F.paint,.008);
   put(box(1.0,.012,.012),'steel',F.edge,[-.88,.705,s*1.394]);if(high)for(const x of [-1.38,-.42])for(const y of [.48,.64])bolt(x,y,s*1.394,'z');
   put(box(.18,.022,.012),'energy',team,[-.48,.60,s*1.396]);put(box(.22,.022,.03),'energy',team,[.70,yT(.93,.30,1.44,.15,.70)+.012,s*1.06]);
   put(box(.03,.04,.16),'energy',F.tail,[-1.56,.80,s*1.10],[0,s*.6,0]);
   // waist cutaway: gunmetal bulkhead, A-frame pylon with a gold node, hydraulic rams and a sponson-to-sponson ram
   put(box(.56,.24,.10),'steel',gm,[0,.66,s*.82]);for(const x of [-.18,0,.18])put(box(.03,.20,.012),'steel',gm2,[x,.66,s*.875]);
   for(const dx of [-1,1])pipe([dx*.14,.80,s*.80],[0,.42,s*1.30],.045,F.steel);
   pipe([0,.42,s*.82],[0,.42,s*1.30],.06,'#7b8792');put(cyl(.12,.06,12),'gold',F.gold,[0,.42,s*1.30],[Math.PI/2,0,0]);put(cyl(.05,.05,10),'steel',F.dark,[0,.42,s*1.33],[Math.PI/2,0,0]);
   for(const dx of [-1,1]){pipe([0,.44,s*1.30],[dx*.14,.60,s*1.28],.03,'#7b8792');pipe([dx*.14,.60,s*1.28],[dx*.24,.70,s*1.26],.018,F.edge);}
   pipe([.31,.80,s*1.10],[.02,.80,s*1.10],.042,gm);pipe([.02,.80,s*1.10],[-.31,.80,s*1.10],.022,F.steel);put(cyl(.055,.03,10),'steel',F.steel,[.31,.80,s*1.10],[0,0,Math.PI/2]);
  }
  head(1.42,.38,.30,.09);tierBar(-.30,o.deck+.012,.50);
  anchor={hood:[.88,o.deck-.04],side:[-.90,.57,1.3935]};coreAt=[-.90,[-.24,0,.24]];
 }
 T.ring(F,o,ringR);
 T.cores(F,gems,coreAt[0],Math.min(o.deck+.05,o.ring-.11),coreAt[1]);
 const lunarMeta=lunar?famLunar(T,F,cls,Object.assign({ring:[o.ring-.052,ringR]},anchor),vp,hull):undefined;
 return {k:null,anims:[],meta:{ty:o.ring,bob:0,halos,trail:[],tc:F.edge,profile:key,legend:lunar?'lunar-black-gold':undefined,lunar:lunarMeta,track:[(run.len-o.h)/2,o.h/2+.005,o.h/2+.03,run.c]}};
}
// Foundation sink: the same designs in the classic lit/shine/glow buckets (no textures needed).
function famFoundation(cls,tier,P,team,gems,lunar){
 const k=kit(),bucket={energy:'glow',lunar:'glow',rubber:'lit',paint:'shine',steel:'shine',gold:'shine'};
 const r=famChassis(cls,tier,P,team,gems,lunar,{high:false,put:(g,m,c,p,rot,s)=>put(k,g,c,p,rot,s,bucket[m]||'lit'),mark:driveMark});
 r.k=k;r.meta.visual=VISUAL_VERSION;return r;
}
function standardChassis(cls,tier,P,team,gems,lunar=false){
 const o=CHASSIS_VISUALS[cls][tier];
 if(o.shape!=='defender')return famFoundation(cls,tier,P,team,gems,lunar);
 const k=kit(),A=[],C=palette(P,team,cls,lunar),M={ty:o.ring,halos:[],trail:[],tc:defenderFinish(C).amber,bob:0,visual:VISUAL_VERSION};
 defenderChassis(k,C,gems,M,PM(C));return {k,anims:A,meta:M};
}
function turretHousing(k,F,C,o,tier,arch){
 const w=o.width,back=arch==='siege'?-.66:-.56;
 const p=[[back,-w],[.14,-w],[.49,-w*.65],[.58,0],[.49,w*.65],[.14,w],[back,w]];
 put(k,defenderCylinder(.43,.06,24),F.recess,[0,.03,0]);put(k,loft(p,sc(p,.84,.80,-.025),.06,.29),F.tur,null,null,null,'shine');
 armorPart(k,sc(p,.70,.65,-.08),.285,.055,F.plate);
 sym(s=>{
  armorPart(k,[[back+.06,s*w*.75],[.05,s*w*.73],[.38,s*w*.40],[.17,s*(w+.08)],[back+.06,s*(w+.04)]],.16,.09,F.body,.015);
  put(k,B(.29,.018,.022),F.amber,[-.24,.25,s*(w+.055)],null,null,'shine');
  if(tier)ventBank(k,F,-.29,.35,s*(w-.05),4+tier);
  put(k,B(.12,.018,.024),C.team,[.02,.35,s*w*.60],null,null,'glow');
 });
 sensorBlock(k,F,-.06,.38,-.16,C.team);
}
function barrelUnit(k,F,o,x0,z,r,style){
 const x1=o.tip,y=o.y,len=x1-x0;
 put(k,defenderCylinder(r,len,16),F.steel,[(x0+x1)/2,y,z],[0,0,Math.PI/2],null,'shine');
 // Segmented jacket, collars and recessed cooling slots; muzzle bore is dark geometry.
 const n=style==='heavy'?2:3;
 for(let i=0;i<n;i++){
  const x=x0+.13+(len-.35)*i/Math.max(1,n-1);
  put(k,defenderCylinder(r*1.35,.15,12),F.body,[x,y,z],[0,0,Math.PI/2],null,'shine');
  put(k,TO(r*1.36,.010,4,12),F.amber,[x-.067,y,z],[0,Math.PI/2,0],null,'shine');
  sym(s=>put(k,B(.08,r*.28,.015),F.recess,[x,y,z+s*r*1.34]));
 }
 put(k,defenderCylinder(r*1.57,.18,style==='heavy'?8:12),F.plate,[x1-.10,y,z],[0,0,Math.PI/2],null,'shine');
 put(k,defenderCylinder(r*.98,.014,16),F.edge,[x1-.003,y,z],[0,0,Math.PI/2],null,'shine');
 put(k,defenderCylinder(r*.77,.018,16),F.recess,[x1+.003,y,z],[0,0,Math.PI/2]);
}
function standardWeapon(arch,tier,P,team,lunar=false){
 const o=WEAPON_VISUALS[arch][tier],C=palette(P,team,'vanguard',lunar),F=defenderFinish(C),k=kit(),A=[],M={tips:[],halos:[],visual:VISUAL_VERSION};
 if(C.overlay)F.plate=hexMul(C.hull2,1.02);   // turret plates keep the paint under Lunar
 if(arch==='pulse'&&tier===0){defenderPulseTurret(k,C,M,PM(C));return {k,anims:A,meta:M};}
 turretHousing(k,F,C,o,tier,arch);
 if(C.lunar)sym(s=>put(k,B(.28,.012,.016),LUNAR.energy,[.16,.30,s*o.width*.40],null,null,'glow'));   // Lunar blue channels on the roof
 if(arch==='pulse'){
  barrelUnit(k,F,o,.53,0,o.bore,'energy');
  for(let i=0;i<(tier===2?5:3);i++){const x=.64+i*.24;put(k,TO(o.bore*1.55,.020,4,16),i%2?F.steel:F.ice,[x,o.y,0],[0,Math.PI/2,0],null,i%2?'shine':'glow');}
  if(tier===2){sym(s=>put(k,B(1.2,.07,.08),F.plate,[1.15,o.y,s*.20],null,null,'shine'));const a=kit();put(a,TO(.18,.018,4,16,Math.PI*1.5),F.amber,[0,0,0],[0,Math.PI/2,0],null,'shine');A.push({k:a,p:[.72,o.y,0],axis:'x',spd:3});}
  else sym(s=>put(k,defenderCylinder(.13,.32,12),F.body,[-.30,.21,s*.52],[Math.PI/2,0,0],null,'shine'));
  M.tips.push([o.tip+.012,o.y,0]);
 }else if(arch==='twin'){
  const z=tier===2?.25:.21;
  sym(s=>{
   barrelUnit(k,F,o,.48,s*z,o.bore,'repeater');
   put(k,B(.44,.17,.17),F.plate,[-.12,.20,s*(tier?.54:.46)],null,null,'shine');
   if(tier){put(k,defenderCylinder(.16,.15,16),F.body,[-.25,.23,s*.59],[Math.PI/2,0,0],null,'shine');put(k,defenderCylinder(.085,.17,12),F.edge,[-.25,.23,s*.61],[Math.PI/2,0,0],null,'shine');}
   if(tier===2){put(k,B(.30,.18,.25),F.plate,[-.43,.36,s*.49],null,null,'shine');const r=kit();for(const d of [-1,1])put(r,B(.6,.035,.035),F.steel,[.1,d*.10,0],null,null,'shine');put(r,TO(.115,.018,4,12),F.amber,[.36,0,0],[0,Math.PI/2,0],null,'shine');A.push({k:r,p:[1.10,o.y,s*z],axis:'x',spd:8*s});}
   else for(let i=0;i<3;i++)put(k,B(.05,.055,.028),F.amber,[-.31+i*.10,.30,s*.47],null,null,'shine');
   M.tips.push([o.tip+.012,o.y,s*z]);
  });
  put(k,B(.45,.06,.17),F.recess,[.46,.10,0]);
 }else{
  if(tier===2)sym(s=>barrelUnit(k,F,o,.50,s*.235,o.bore,'heavy'));else barrelUnit(k,F,o,.50,0,o.bore,'heavy');
  // Broad trunnion and recoil cylinders give artillery a fundamentally different profile.
  put(k,B(.48,.29,.54),F.body,[.38,.23,0]);
  sym(s=>{put(k,defenderCylinder(.06,.76,12),F.steel,[.79,.39,s*.30],[0,0,Math.PI/2],null,'shine');put(k,defenderCylinder(.09,.31,12),F.body,[.50,.39,s*.30],[0,0,Math.PI/2],null,'shine');
   if(tier)armorPart(k,[[.38,s*.22],[1.30,s*.21],[1.48,s*.32],[.50,s*.40]],.08,.10,F.plate);
   if(tier===2){put(k,B(.27,.24,.075),F.plate,[o.tip-.13,o.y,s*.29],[0,s*.18,0],null,'shine');put(k,B(.13,.08,.018),F.recess,[o.tip-.12,o.y,s*.333]);}
  });
  if(tier===2){armorPart(k,[[-.72,-.26],[-.37,-.26],[-.37,.26],[-.72,.26]],.20,.22,F.plate);sym(s=>ventBank(k,F,-.57,.45,s*.24,6));}
  if(tier===2)sym(s=>M.tips.push([o.tip+.012,o.y,s*.235]));else M.tips.push([o.tip+.012,o.y,0]);
 }
 for(const p of M.tips)M.halos.push([...p,F.ice,arch==='siege'?.20:.13]);
 return {k,anims:A,meta:M};
}
// Public factories: one final legendary identity, shared by every renderer.
// Moonbeam presentation size per chassis class (visual only; kits stay class-less and unscaled in cache).
// Renderers apply it once, on a weapon child group: tips/halos/anim pivots stay in the kit's own space.
// Moonbeam size per chassis (class x tier), applied once on the renderer's wg group: compact and seated on the light
// Phantom, biggest and most imposing on the Colossus, never longer than the hull. Visual only.
const MOON_SCALE=Object.freeze({scout:Object.freeze([.70,.68,.61]),vanguard:Object.freeze([.76,.78,.80]),titan:Object.freeze([.84,.86,.92])});
const weaponScale=(arch,cls,tier)=>{if(arch!=='moon')return 1;const row=MOON_SCALE[cls]||MOON_SCALE.vanguard;return row[visualTier(tier)];};
// The owner's Meshy models (js/meshy3d.js) come first whenever their file has arrived; until then (and on any load
// failure) the procedural models below draw exactly as before, so nothing ever waits on a download.
const meshyKit=(fn,a)=>{if(typeof Meshy3D==='undefined')return null;try{return Meshy3D[fn](...a);}catch(e){return null;}};
const meshyVisual=(kind,a,t)=>typeof Meshy3D!=='undefined'?Meshy3D.visual(kind,a,visualTier(t)):null;
function chassisKit(cls,tier,P,team,gems,lunar){const my=CHASSIS_VISUALS[cls]?meshyKit('chassisKit',[cls,visualTier(tier),P,team,gems,lunar]):null;if(my)return my;if(typeof Equipment3D!=='undefined'&&Equipment3D.canChassis(cls,tier))return Equipment3D.chassisKit(cls,tier,P,team,gems,lunar);return CHASSIS_VISUALS[cls]?(lunar?lunarChassis(cls,visualTier(tier),P,team,gems):standardChassis(cls,visualTier(tier),P,team,gems)):legacyChassisKit(cls,tier,P,team,gems,false);}
function weaponKit(arch,tier,P,team,lunar,cls,ct){const my=arch==='moon'||WEAPON_VISUALS[arch]?meshyKit('weaponKit',[arch,visualTier(tier),P,team,lunar,cls,ct]):null;if(my)return my;if(typeof Equipment3D!=='undefined'&&Equipment3D.canWeapon(arch,tier))return Equipment3D.weaponKit(arch,tier,P,team,lunar,cls);return arch==='moon'?unifiedMoonbeam(team):WEAPON_VISUALS[arch]?standardWeapon(arch,visualTier(tier),P,team,lunar):legacyWeaponKit(arch,tier,P,team,false,cls);}

// Final approved Lunar Skin: class/tier-specific tracked architecture, never a new item.
// Palette ignores paint only while this existing skin is equipped; selected paint data is untouched.
function insetCrescent(R,depth){
 const r=R*.85,d=R*.38,x=(R*R-r*r+d*d)/(2*d),y=Math.sqrt(R*R-x*x),a=Math.atan2(y,x),b=Math.atan2(y,x-d),s=new THREE.Shape();
 s.absarc(0,0,R,a,Math.PI*2-a,false);s.absarc(d,0,r,-b,b-Math.PI*2,true);s.closePath();
 return extr(s,depth);
}
function lunarChassis(cls,tier,P,team,gems){
 if(CHASSIS_VISUALS[cls][tier].shape!=='defender')return famFoundation(cls,tier,P,team,gems,true);
 const raw=standardChassis(cls,tier,P,team,gems,true),k=raw.k,o=CHASSIS_VISUALS[cls][tier],F=defenderFinish(palette(P,team,cls,true));
 const z=o.trackZ+o.trackW/2+.085;
 sym(side=>{
  // Inset heraldic side shields above the exposed wheel line; not floating fins.
  const p=new THREE.Shape();[[-.68,0],[-.15,.01],[-.09,.29],[-.57,.33]].forEach((v,i)=>i?p.lineTo(...v):p.moveTo(...v));p.closePath();
  put(k,extr(p,.032),F.edge,[0,o.h-.11,side*z],null,null,'shine');
  const inner=new THREE.Shape();[[-.65,.022],[-.18,.029],[-.126,.27],[-.55,.306]].forEach((v,i)=>i?inner.lineTo(...v):inner.moveTo(...v));inner.closePath();
  put(k,extr(inner,.035),F.body,[0,o.h-.11,side*z],null,null,'shine');
  put(k,insetCrescent(cls==='scout'?.115:.135,.012),F.edge,[-.38,o.h+.057,side*(z+.032)],null,null,'shine');
  // Lunar energy conduit across the shield (static glow in this fallback renderer).
  put(k,B(.36,.016,.008),LUNAR.energy,[-.43,o.h-.035,side*(z+.036)],null,null,'glow');
  // Narrow gold inlay, fasteners, deck seams and functional tier-coded hardware.
  for(const x of [-.83,.50]){
   armorPart(k,[[x,side*(o.trackZ-.12)],[x+.28,side*(o.trackZ-.10)],[x+.34,side*(o.trackZ+.11)],[x+.02,side*(o.trackZ+.12)]],o.h+.18,.025,F.plate,.009);
   put(k,B(.24,.011,.016),F.edge,[x+.15,o.h+.218,side*(o.trackZ+.08)],null,null,'shine');
   for(const d of [0,.24])put(k,defenderCylinder(.014,.013,6),F.edge,[x+d,o.h+.222,side*o.trackZ],null,null,'shine');
  }
  put(k,B(.19,.013,.030),team||'#4d9fff',[.42,o.h+.23,side*(o.trackZ-.08)],null,null,'glow');
  // Articulated side joints retain dark exposed suspension and restrained gold bushings.
  for(const x of [-.72,.70])put(k,defenderCylinder(.035,.018,8),F.edge,[x,o.h*.55,side*(z-.025)],[Math.PI/2,0,0],null,'shine');
 });
 // Layered wedge visor protects the nose while leaving the original turret socket clear.
 const h=cls==='scout'?.33:cls==='titan'?.48:.40,tip=o.len/2-.08;
 sym(side=>{
  const p=[[.48,side*.035],[tip,side*.04],[tip+.03,side*.17],[tip-.18,side*h],[.49,side*(h-.05)]];
  put(k,loft(p,sc(p,.94,.94,-.015),o.deck-.12,o.deck+.004),F.plate,null,null,null,'shine');
  put(k,B(.32,.009,.015),F.edge,[tip-.25,o.deck+.012,side*(h-.12)],[0,side*.23,0],null,'shine');
 });
 // Hood crest is mounted flush to the inclined prow, ahead of the rotating turret.
 const emblem=insetCrescent(cls==='scout'?.12:.19,.012);emblem.rotateX(-Math.PI/2);
 put(k,emblem,F.edge,[cls==='scout'?.65:.81,o.deck+.018,0],null,null,'shine');
 raw.meta.legend='lunar-black-gold';raw.meta.tc=F.edge;raw.meta.lunar={wisps:[-1,1].map(s=>[-.62,o.h-.035,s*(z+.04)])};return raw;
}
// Annular machined barrel sleeve, through-bore visible from both ends (+X axis).
function energySleeve(k,x,y,R,inner,depth,col,mat='shine'){
 const s=new THREE.Shape(),h=new THREE.Shape();s.absarc(0,0,R,0,Math.PI*2,false);h.absarc(0,0,inner,0,Math.PI*2,true);s.holes.push(h);
 const g=extr(s,depth);g.rotateY(Math.PI/2);put(k,g,col,[x,y,0],null,null,mat);
}
function unifiedMoonbeam(team){
 const k=kit(),A=[],Y=.63,S='#cbd5df',W='#e7eef4',G='#c39a51',D='#1b2430',M='#586879',B0='#167cec',B1='#66cfff',WH='#e5faff';
 const ring=(x,r,t,c,mat='shine')=>put(k,TO(r,t,6,24),c,[x,Y,0],[0,Math.PI/2,0],null,mat);
 // A restrained dark rotary mount and cradle, not the reference's display pedestal.
 put(k,defenderCylinder(.43,.07,24),D,[0,.035,0]);put(k,defenderCylinder(.35,.025,24),G,[0,.082,0],null,null,'shine');
 armorPart(k,[[-.56,-.31],[.29,-.31],[.46,0],[.29,.31],[-.56,.31]],.10,.13,D);
 sym(s=>{
  armorPart(k,[[-.48,s*.22],[.28,s*.24],[.46,s*.40],[-.52,s*.40]],.21,.12,M,.014);
  put(k,B(.56,.055,.065),G,[-.04,.32,s*.33],[0,0,.22],null,'shine');
  put(k,defenderCylinder(.14,.07,20),G,[-.20,.48,s*.34],[Math.PI/2,0,0],null,'shine');
  put(k,defenderCylinder(.09,.076,16),D,[-.20,.48,s*.35],[Math.PI/2,0,0]);
  put(k,B(.12,.025,.025),team||'#4d9fff',[-.20,.25,s*.405],null,null,'glow');
 });
 // Exposed continuous longitudinal blue core runs from the breech to the forward aperture.
 put(k,defenderCylinder(.092,3.01,24),B0,[.80,Y,0],[0,0,Math.PI/2],null,'glow');
 put(k,defenderCylinder(.040,3.03,16),B1,[.80,Y+.05,.055],[0,0,Math.PI/2],null,'glow');
 for(let i=0;i<20;i++){const x=-.66+i*.15,a=i*1.8;put(k,B(.16,.016,.016),i%3?B1:WH,[x,Y+Math.sin(a)*.078,Math.cos(a)*.078],[0,Math.cos(a)*.32,Math.sin(a)*.32],null,'glow');}
 // Silver layered breech with windows, gold pipes and dark mechanical service hardware.
 for(const x of [-.64,-.24,.16]){
  energySleeve(k,x,Y,.25,.16,.16,x===-.24?M:S);ring(x-.08,.252,.014,G);
  sym(s=>{
   put(k,B(.28,.09,.055),W,[x,Y+.21,s*.14],[s*.30,0,0],null,'shine');
   put(k,B(.27,.07,.05),S,[x,Y-.19,s*.14],[-s*.30,0,0],null,'shine');
   put(k,defenderCylinder(.026,.34,8),G,[x,Y+.12,s*.29],[0,0,Math.PI/2],null,'shine');
  });
 }
 // Beveled silver armor leaves, stepped along the rear housing; small dark reveals stay visible.
 for(const x of [-.61,-.25,.11])sym(s=>{
  armorPart(k,[[x-.15,s*.10],[x+.12,s*.10],[x+.16,s*.26],[x-.12,s*.29]],Y+.19,.045,W,.010);
  put(k,B(.19,.012,.018),D,[x,Y+.247,s*.20],null,null,'shine');
 });
 energySleeve(k,-.77,Y,.267,.125,.055,M);ring(-.805,.25,.015,G);
 // The barrel is open-sided: four narrow machined rails, electrically charged annular coils.
 for(const a of [Math.PI/4,3*Math.PI/4,5*Math.PI/4,7*Math.PI/4]){
  const y=Y+Math.sin(a)*.21,z=Math.cos(a)*.21;
  put(k,B(2.45,.048,.048),S,[1.02,y,z],[a,0,0],null,'shine');
  put(k,B(2.22,.017,.017),G,[1.02,y+Math.sin(a)*.03,z+Math.cos(a)*.03],null,null,'shine');
 }
 for(const x of [.42,1.02,1.64]){
  energySleeve(k,x,Y,.275,.16,.105,S);ring(x+.065,.237,.025,B0,'glow');ring(x-.067,.27,.020,G);ring(x+.095,.267,.012,WH,'glow');
  for(let i=0;i<8;i++){const a=i*Math.PI/4;put(k,defenderCylinder(.018,.025,6),G,[x+.065,Y+Math.sin(a)*.285,Math.cos(a)*.285],[0,0,Math.PI/2],null,'shine');}
 }
 // Crescents are bolted to paired support cheeks, following the approved unified reference.
 for(const x of [-.18,.95,2.03])sym(s=>{
  put(k,B(.13,.055,.24),D,[x,Y-.25,s*.22],null,null,'shine');
  put(k,insetCrescent(x===2.03?.39:.32,.035),G,[x,Y,s*.26],null,null,'shine');
  put(k,defenderCylinder(.032,.05,8),W,[x-.16,Y,s*.285],[Math.PI/2,0,0],null,'shine');
 });
 // High-detail oversized emitter: silver focusing rings, gold rim, dark aperture and blue-white core.
 energySleeve(k,2.20,Y,.33,.21,.18,S);ring(2.12,.325,.024,G);ring(2.30,.30,.025,G);ring(2.325,.25,.020,B1,'glow');
 put(k,defenderCylinder(.208,.014,32),B0,[2.318,Y,0],[0,0,Math.PI/2],null,'glow');
 put(k,defenderCylinder(.158,.016,28),B1,[2.329,Y,0],[0,0,Math.PI/2],null,'glow');
 put(k,defenderCylinder(.103,.018,24),WH,[2.340,Y,0],[0,0,Math.PI/2],null,'glow');
 for(let i=0;i<8;i++){const a=i*Math.PI/4;put(k,B(.18,.045,.055),i%2?M:S,[2.22,Y+Math.sin(a)*.345,Math.cos(a)*.345],[a,0,0],null,'shine');}
 // Only captive collars rotate. No floating moon, remote ornaments or perpetual firing beam.
 for(const x of [.43,1.65]){const r=kit();put(r,TO(.291,.011,4,24,Math.PI*1.75),G,[0,0,0],[0,Math.PI/2,0],null,'shine');for(let i=0;i<3;i++){const a=i*Math.PI*2/3;put(r,B(.018,.028,.028),B1,[0,Math.sin(a)*.29,Math.cos(a)*.29],null,null,'glow');}A.push({k:r,p:[x,Y,0],axis:'x',spd:x<1?.65:-.65});}
 return {k,anims:A,meta:{legend:'moonbeam-unified',tips:[[2.35,Y,0]],halos:[[2.35,Y,0,B1,.22],[1.1,Y,0,B0,.11]]}};
}

// ---------- chassis ----------
// returns {k, anims:[{k,p,axis,spd,type}], meta:{ty, halos:[[x,y,z,col,size]], trail:[[x,y,z]], tc, bob}}
const SCB=[[-0.95,-0.42],[0.75,-0.42],[1.05,-0.15],[1.05,0.15],[0.75,0.42],[-0.95,0.42]],SCT=[[-0.85,-0.3],[0.52,-0.3],[0.8,-0.1],[0.8,0.1],[0.52,0.3],[-0.85,0.3]];
const VAB=[[-1.05,-0.5],[0.9,-0.5],[1.12,-0.25],[1.12,0.25],[0.9,0.5],[-1.05,0.5]],VAT=[[-0.98,-0.42],[0.62,-0.42],[0.88,-0.2],[0.88,0.2],[0.62,0.42],[-0.98,0.42]];
const TIB=[[-1.1,-0.6],[0.95,-0.6],[1.15,-0.36],[1.15,0.36],[0.95,0.6],[-1.1,0.6]],TIT=[[-1.0,-0.5],[0.7,-0.5],[0.95,-0.28],[0.95,0.28],[0.7,0.5],[-1.0,0.5]];
function tracks(k,C,len,h,th,z,y,wheels,hub){
 sym(s=>{put(k,trackGeo(len,h,th),C.track,[0,y,s*z]);
  put(k,B(len-h*0.9,0.05,0.02),C.team,[0,y+h*0.1,s*(z+th/2+0.006)],null,null,'glow');   // team stripe
  for(let i=0;i<wheels;i++){const x=-len/2+h/2+i*(len-h)/(wheels-1);
   put(k,CY(h*0.3,h*0.3,0.03,8),C.metal,[x,y,s*(z+th/2+0.01)],[Math.PI/2,0,0]);
   if(hub)put(k,CY(h*0.12,h*0.12,0.035,6),hub,[x,y,s*(z+th/2+0.02)],[Math.PI/2,0,0],null,'glow');}});
}
function cores(k,C,gems,x,y,zs){   // three core sockets on the rear deck, lit by the cores you've fitted
 zs.forEach((z,i)=>{put(k,CY(0.1,0.12,0.05,8),'#0b1016',[x,y,z]);const gk=gems&&gems[i];
  if(gk&&GEM[gk])put(k,OC(0.085),GEM[gk].c,[x,y+0.08,z],null,[1,1.3,1],'glow');});
}
function legacyChassisKit(cls,tier,P,team,gems,lunar){
 const k=kit(),A=[],C=palette(P,team,cls,lunar),rc=TIERC[tier],M={ty:0.55,halos:[],trail:[],tc:C.acc,bob:0},pm=PM(C);
 if(cls==='scout'){
  if(tier<2){
   put(k,loft(SCB,SCT,0.2,0.5),C.hull,null,null,null,pm);
   put(k,loft(sc(SCT,0.62,0.7,-0.18),sc(SCT,0.5,0.55,-0.22),0.5,0.56),C.hull2,null,null,null,pm);
   tracks(k,C,1.9,0.34,0.24,0.62,0.2,4,tier?C.acc:null);
   put(k,B(0.22,0.16,0.5),C.dark,[-0.95,0.42,0]);
   sym(s=>put(k,B(0.06,0.08,0.12),tier?C.acc:C.light,[1.03,0.36,s*0.2],null,null,tier?'glow':'lit'));
   cores(k,C,gems,-0.62,0.56,[-0.2,0,0.2]);
   M.ty=0.56;
   if(tier===1){
    sym(s=>{put(k,B(1.5,0.24,0.05),C.hull,[-0.05,0.36,s*0.77],[s*0.28,0,0],null,pm);
     put(k,B(1.45,0.03,0.03),rc,[-0.05,0.49,s*0.8]);
     put(k,B(0.05,0.2,0.05),C.dark,[-0.9,0.62,s*0.24]);
     put(k,B(1.0,0.03,0.02),C.acc,[0.15,0.42,s*0.39],null,null,'glow');});
    put(k,B(0.24,0.04,0.78),C.trim,[-0.95,0.73,0]);
    put(k,CY(0.012,0.012,0.6,4),C.metal,[-0.55,0.85,-0.26]);put(k,SP(0.035,6,4),C.acc,[-0.55,1.16,-0.26],null,null,'glow');
    M.halos.push([1.05,0.36,0.2,C.acc,0.35],[1.05,0.36,-0.2,C.acc,0.35]);
   }
  }else{   // PHANTOM: hover pods, swept wings, turbines
   const body=[[-1.0,-0.34],[0.55,-0.32],[1.3,0],[0.55,0.32],[-1.0,0.34]];
   put(k,loft(body,sc(body,0.82,0.62,-0.05),0.3,0.62),C.hull,null,null,null,pm);
   put(k,OC(0.22),'#0c1a24',[0.42,0.64,0],null,[1.7,0.55,0.9],'shine');
   for(const px of [0.7,-0.75])sym(s=>{
    put(k,CY(0.14,0.14,0.6,8),C.hull2,[px,0.3,s*0.62],[0,0,Math.PI/2],null,pm);
    put(k,CO(0.14,0.22,8),C.hull2,[px+0.41,0.3,s*0.62],[0,0,-Math.PI/2],null,pm);
    put(k,CY(0.16,0.16,0.02,10),C.acc,[px,0.15,s*0.62],null,null,'glow');
    put(k,B(0.5,0.025,0.025),rc,[px,0.43,s*0.62]);
    M.halos.push([px,0.12,s*0.62,C.acc,0.7]);});
   sym(s=>{const wing=[[0.45,0],[-0.6,0],[-0.85,0.5],[-0.2,0.5]].map(p=>[p[0],s*(0.28+p[1])]);
    put(k,loft(wing,wing,0.38,0.44),C.hull,null,null,null,pm);
    put(k,B(0.68,0.03,0.03),C.acc,[-0.52,0.45,s*0.78],null,null,'glow');
    put(k,B(0.38,0.34,0.04),C.trim,[-0.82,0.74,s*0.2],[s*0.35,0,0]);
    put(k,CY(0.08,0.11,0.14,8),C.dark,[-1.04,0.46,s*0.16],[0,0,Math.PI/2]);
    put(k,CY(0.07,0.07,0.02,8),C.acc,[-1.12,0.46,s*0.16],[0,0,Math.PI/2],null,'glow');
    put(k,B(1.2,0.02,0.02),rc,[0.05,0.63,s*0.2],null,null,'glow');
    M.trail.push([-1.15,0.46,s*0.16]);M.halos.push([-1.14,0.46,s*0.16,C.acc,0.45]);
    const tb=kit();put(tb,TO(0.12,0.02,4,10),C.metal,[0,0,0],[0,Math.PI/2,0]);
    for(let i=0;i<3;i++)put(tb,B(0.02,0.2,0.05),C.light,[0,0,0],[i*Math.PI/3,0,0]);
    A.push({k:tb,p:[-1.08,0.3,s*0.62],axis:'x',spd:28});});
   cores(k,C,gems,-0.6,0.62,[-0.14,0,0.14]);
   M.ty=0.62;M.bob=0.05;
  }
 }else if(cls==='titan'){
  if(tier<2){
   put(k,loft(TIB,TIT,0.24,0.64),C.hull,null,null,null,pm);
   put(k,loft(sc(TIT,0.7,0.7,-0.15),sc(TIT,0.6,0.6,-0.18),0.64,0.7),C.hull2,null,null,null,pm);
   tracks(k,C,2.3,0.52,0.36,0.8,0.27,6,tier?C.acc:null);
   put(k,B(0.36,0.3,0.84),C.dark,[-1.02,0.52,0]);
   for(let i=0;i<4;i++)put(k,B(0.38,0.03,0.05),C.metal,[-1.02,0.68,-0.3+i*0.2]);
   put(k,CY(0.06,0.06,1.0,6),C.dark,[1.2,0.32,0],[Math.PI/2,0,0]);
   cores(k,C,gems,-0.7,0.7,[-0.3,0,0.3]);
   M.ty=0.7;
   if(tier===1){
    const pb=[[1.0,-0.78],[1.38,-0.62],[1.38,0.62],[1.0,0.78]],pt=[[1.0,-0.72],[1.16,-0.56],[1.16,0.56],[1.0,0.72]];
    put(k,loft(pb,pt,0.1,0.52),C.hull2,null,null,null,pm);
    put(k,B(0.04,0.04,1.1),rc,[1.27,0.33,0]);
    sym(s=>{put(k,B(1.9,0.36,0.08),C.hull,[0,0.5,s*1.0],null,null,pm);
     for(let i=0;i<3;i++)put(k,B(0.18,0.045,0.02),C.acc,[-0.5+i*0.45,0.52,s*1.045],null,null,'glow');
     for(let i=0;i<5;i++)put(k,SP(0.025,4,3),C.light,[-0.8+i*0.4,0.64,s*1.04]);
     put(k,B(1.9,0.03,0.03),rc,[0,0.69,s*1.0]);
     put(k,CY(0.08,0.08,0.34,8),C.dark,[-0.95,0.84,s*0.32]);});
    M.halos.push([0,0.52,1.06,C.acc,0.5],[0,0.52,-1.06,C.acc,0.5]);
   }
  }else{   // COLOSSUS: four track pods, battlement crown, spinning reactor
   const hb=[[-1.1,-0.62],[0.9,-0.66],[1.25,-0.32],[1.25,0.32],[0.9,0.66],[-1.1,0.62]];
   put(k,loft(hb,sc(hb,0.86,0.78,-0.08),0.3,0.76),C.hull,null,null,null,pm);
   for(const px of [0.66,-0.66])sym(s=>{put(k,trackGeo(1.05,0.54,0.36),C.track,[px,0.27,s*0.86],[0,s*px*0.08,0]);
    put(k,B(0.9,0.05,0.02),C.team,[px,0.33,s*1.05],null,null,'glow');
    put(k,loft([[px-0.5,s*0.68],[px+0.5,s*0.68],[px+0.5,s*1.06],[px-0.5,s*1.06]],[[px-0.42,s*0.72],[px+0.42,s*0.72],[px+0.42,s*0.98],[px-0.42,s*0.98]],0.52,0.64),C.hull2,null,null,null,pm);
    put(k,CY(0.09,0.09,0.04,8),C.acc,[px,0.27,s*1.06],[Math.PI/2,0,0],null,'glow');});
   for(let i=0;i<8;i++){const a=i/8*Math.PI*2;put(k,B(0.14,0.16,0.14),C.hull2,[Math.cos(a)*0.58,0.84,Math.sin(a)*0.58],[0,-a,0],null,pm);}
   put(k,TO(0.58,0.03,4,24),rc,[0,0.77,0],[Math.PI/2,0,0],null,'glow');
   sym(s=>put(k,loft([[1.0,s*0.3],[1.38,s*0.2],[1.38,s*0.62],[1.0,s*0.7]],[[1.0,s*0.34],[1.2,s*0.3],[1.2,s*0.56],[1.0,s*0.62]],0.12,0.58),C.hull2,null,null,null,pm));
   put(k,CY(0.22,0.24,0.42,10),C.dark,[-0.82,0.98,0]);
   put(k,CY(0.15,0.15,0.44,10),C.acc,[-0.82,0.98,0],null,null,'glow');
   const rr=kit();put(rr,TO(0.33,0.028,4,16,Math.PI*1.5),C.acc,[0,0,0],[Math.PI/2,0,0],null,'glow');put(rr,TO(0.4,0.02,4,16,Math.PI),rc,[0,0,0],[Math.PI/2,0,0]);
   A.push({k:rr,p:[-0.82,0.98,0],axis:'y',spd:2.4});
   cores(k,C,gems,-0.35,0.78,[-0.3,0,0.3]);
   M.halos.push([-0.82,1.1,0,C.acc,1.0]);
   sym(s=>M.trail.push([-1.15,0.4,s*0.86]));
   M.ty=0.84;
  }
 }else{   // vanguard
  if(tier===0&&!lunar){
   defenderChassis(k,C,gems,M,pm);
  }else if(tier<2){
   put(k,loft(VAB,VAT,0.2,0.55),C.hull,null,null,null,pm);
   put(k,loft(sc(VAT,0.66,0.72,-0.16),sc(VAT,0.56,0.6,-0.2),0.55,0.6),C.hull2,null,null,null,pm);
   tracks(k,C,2.2,0.42,0.3,0.7,0.23,5,tier?C.acc:null);
   put(k,B(0.3,0.06,0.62),C.dark,[-0.86,0.57,0]);
   for(let i=0;i<4;i++)put(k,B(0.32,0.02,0.04),C.metal,[-0.86,0.61,-0.24+i*0.16]);
   sym(s=>put(k,B(0.06,0.08,0.12),tier?C.acc:C.light,[1.0,0.42,s*0.3],null,null,tier?'glow':'lit'));
   cores(k,C,gems,-0.55,0.6,[-0.26,0,0.26]);
   M.ty=0.6;
   if(tier===1){
    sym(s=>{put(k,B(1.75,0.3,0.05),C.hull,[0,0.44,s*0.88],null,null,pm);
     for(let i=0;i<4;i++)put(k,SP(0.022,4,3),C.light,[-0.6+i*0.4,0.52,s*0.91]);
     put(k,B(1.75,0.03,0.03),rc,[0,0.6,s*0.88]);
     put(k,CY(0.065,0.065,0.3,8),C.dark,[-0.98,0.72,s*0.3]);
     for(let i=0;i<3;i++)put(k,CY(0.035,0.035,0.16,6),C.metal,[0.72,0.62,s*(0.3+i*0.06)],[0,0,-0.9]);});
    put(k,B(0.04,0.04,0.62),C.acc,[1.0,0.5,0],null,null,'glow');
    put(k,CY(0.012,0.012,0.7,4),C.metal,[-0.7,0.95,0.32]);put(k,SP(0.035,6,4),C.acc,[-0.7,1.3,0.32],null,null,'glow');
    M.halos.push([1.02,0.5,0,C.acc,0.5]);
   }
  }else{   // PALADIN: knight armor, crest, shield plate, spinning shield emitters
   const hb=[[-1.05,-0.52],[0.88,-0.52],[1.14,-0.22],[1.14,0.22],[0.88,0.52],[-1.05,0.52]];
   put(k,loft(hb,sc(hb,0.88,0.7,-0.1),0.22,0.6),C.hull,null,null,null,pm);
   put(k,loft([[-0.9,-0.09],[0.85,-0.09],[1.0,0],[0.85,0.09],[-0.9,0.09]],[[-0.85,-0.03],[0.7,-0.03],[0.8,0],[0.7,0.03],[-0.85,0.03]],0.6,0.78),C.trim,null,null,null,'shine');
   tracks(k,C,2.2,0.44,0.3,0.72,0.24,5,C.acc);
   sym(s=>{put(k,loft([[-0.95,s*0.48],[0.95,s*0.48],[1.05,s*0.7],[0.95,s*0.96],[-0.95,s*0.96]],[[-0.85,s*0.55],[0.8,s*0.55],[0.88,s*0.7],[0.8,s*0.86],[-0.85,s*0.86]],0.34,0.66),C.hull2,null,null,null,pm);
    put(k,B(1.7,0.025,0.025),rc,[0,0.67,s*0.7],null,null,'glow');
    const em=kit();put(em,TO(0.15,0.03,4,6),C.acc,[0,0,0],[Math.PI/2,0,0],null,'glow');put(em,OC(0.06),C.light,[0,0,0],null,null,'glow');
    A.push({k:em,p:[-0.25,0.82,s*0.71],axis:'y',spd:3*s});M.halos.push([-0.25,0.82,s*0.71,C.acc,0.55]);
    M.trail.push([-1.1,0.4,s*0.7]);});
   put(k,B(0.1,0.4,0.74),C.hull2,[1.12,0.42,0],[0,0,-0.4],null,pm);
   put(k,OC(0.12),C.acc,[1.2,0.45,0],null,[0.6,1.2,1.2],'glow');
   M.halos.push([1.24,0.45,0,C.acc,0.6]);
   cores(k,C,gems,-0.62,0.6,[-0.24,0,0.24]);
   M.ty=0.62;
  }
 }
 return {k,anims:A,meta:M};
}

// ---------- weapons (the turret): origin = turret ring, barrel along +x ----------
function legacyWeaponKit(arch,tier,P,team,lunar,cls){
 const k=kit(),A=[],C=palette(P,team,cls,lunar),rc=TIERC[tier],M={tips:[],halos:[]},pm=PM(C);
 const wc=WEAPONS[arch]?WEAPONS[arch].c:'#3fd0c9';
 const core=(x,y)=>{put(k,OC(0.11),C.team,[x,y,0],null,[1,1.3,1],'glow');M.halos.push([x,y,0,C.team,0.35]);};
 if(arch==='twin'){
  if(tier<2){
   put(k,loft([[-0.42,-0.38],[0.38,-0.38],[0.48,-0.2],[0.48,0.2],[0.38,0.38],[-0.42,0.38]],[[-0.36,-0.3],[0.3,-0.3],[0.38,-0.15],[0.38,0.15],[0.3,0.3],[-0.36,0.3]],0,0.27),C.tur,null,null,null,pm);
   sym(s=>{put(k,CY(0.06,0.06,1.3,8),C.dark,[1.0,0.15,s*0.17],[0,0,Math.PI/2]);
    put(k,CY(0.085,0.085,0.18,8),tier?wc:C.light,[1.62,0.15,s*0.17],[0,0,Math.PI/2],null,tier?'glow':'lit');
    put(k,B(1.0,0.025,0.03),wc,[0.95,0.22,s*0.17]);
    M.tips.push([1.74,0.15,s*0.17]);});
   core(0,0.32);
   if(tier===1){sym(s=>{put(k,CY(0.17,0.17,0.16,10),C.tur2,[-0.05,0.18,s*0.48],[Math.PI/2,0,0],null,pm);
     put(k,CY(0.18,0.18,0.035,10),wc,[-0.05,0.18,s*0.5],[Math.PI/2,0,0],null,'glow');
     for(let i=0;i<4;i++)put(k,B(0.1,0.13,0.13),C.metal,[0.62+i*0.15,0.15,s*0.17]);
     put(k,B(0.7,0.025,0.025),rc,[0,0.28,s*0.3]);
     M.halos.push([1.64,0.15,s*0.17,wc,0.4]);});}
  }else{   // HELIX: two spinning gatling clusters wrapped in a glowing helix
   put(k,loft([[-0.46,-0.36],[0.3,-0.4],[0.5,-0.18],[0.5,0.18],[0.3,0.4],[-0.46,0.36]],[[-0.4,-0.26],[0.22,-0.3],[0.38,-0.12],[0.38,0.12],[0.22,0.3],[-0.4,0.26]],0,0.3),C.tur,null,null,null,pm);
   sym(s=>{put(k,B(0.42,0.26,0.2),C.tur2,[0.02,0.2,s*0.44],null,null,pm);
    put(k,B(0.42,0.03,0.03),rc,[0.02,0.34,s*0.44],null,null,'glow');
    put(k,CY(0.15,0.15,0.12,10),C.dark,[0.48,0.17,s*0.22],[0,0,Math.PI/2]);
    for(let i=0;i<22;i++){const a=i*0.62;put(k,B(0.07,0.035,0.035),wc,[0.5+i*0.04,0.17+Math.cos(a)*0.16,s*0.22+Math.sin(a)*0.16],[a,0,0],null,'glow');}
    const g=kit();for(let i=0;i<3;i++){const a=i/3*Math.PI*2;put(g,CY(0.045,0.045,1.25,6),C.metal,[0.62,Math.cos(a)*0.08,Math.sin(a)*0.08],[0,0,Math.PI/2],null,'shine');}
    put(g,CY(0.12,0.12,0.06,8),C.metal,[0.3,0,0],[0,0,Math.PI/2]);
    put(g,CY(0.13,0.13,0.06,8),C.metal,[1.2,0,0],[0,0,Math.PI/2]);put(g,CY(0.1,0.1,0.04,8),wc,[1.25,0,0],[0,0,Math.PI/2],null,'glow');
    A.push({k:g,p:[0.0,0.17,s*0.22],axis:'x',spd:16*s});
    M.tips.push([1.36,0.17,s*0.22]);M.halos.push([1.28,0.17,s*0.22,wc,0.55]);});
   core(-0.1,0.35);
  }
 }else if(arch==='siege'){
  if(tier<2){
   put(k,CY(0.52,0.58,0.3,8),C.tur,[0,0.15,0],null,null,pm);
   put(k,B(0.26,0.32,0.5),C.tur2,[0.45,0.17,0],null,null,pm);
   core(-0.1,0.36);
   if(tier===0){
    put(k,CY(0.17,0.2,1.25,10),C.dark,[1.05,0.18,0],[0,0,Math.PI/2]);
    put(k,B(0.26,0.26,0.42),C.light,[1.7,0.18,0]);sym(s=>put(k,B(0.2,0.28,0.04),C.dark,[1.7,0.18,s*0.1]));
    put(k,B(0.9,0.03,0.05),wc,[1.0,0.36,0]);
    M.tips.push([1.88,0.18,0]);
   }else{   // RAIL BREAKER
    sym(s=>{put(k,B(1.5,0.1,0.09),C.metal,[1.1,0.18,s*0.16],null,null,'shine');
     put(k,CY(0.05,0.05,0.6,6),C.dark,[0.5,0.38,s*0.14],[0,0,Math.PI/2]);
     put(k,B(0.6,0.025,0.025),rc,[0,0.31,s*0.42]);});
    for(let i=0;i<5;i++)put(k,B(0.08,0.08,0.2),wc,[0.55+i*0.24,0.18,0],null,null,'glow');
    put(k,B(0.6,0.24,0.5),C.tur2,[0.35,0.2,0],null,null,pm);
    M.tips.push([1.9,0.18,0]);M.halos.push([1.2,0.18,0,wc,0.6]);
   }
  }else{   // TITANFALL: double-barrel artillery, magma core, spinning muzzle crowns
   const tb=[[-0.6,-0.5],[0.35,-0.55],[0.62,-0.25],[0.62,0.25],[0.35,0.55],[-0.6,0.5]];
   put(k,loft(tb,sc(tb,0.8,0.75,-0.05),0,0.38),C.tur,null,null,null,pm);
   sym(s=>{put(k,CY(0.15,0.18,1.4,10),C.dark,[1.1,0.22,s*0.2],[0,0,Math.PI/2]);
    put(k,CY(0.04,0.04,0.55,6),C.metal,[0.6,0.4,s*0.22],[0,0,Math.PI/2-0.25]);
    for(let i=0;i<3;i++)put(k,B(0.16,0.035,0.02),'#ff8a3d',[-0.2+i*0.2,0.22,s*0.53],null,null,'glow');
    put(k,B(0.9,0.03,0.03),rc,[0.0,0.39,s*0.3],null,null,'glow');
    const cr=kit();for(let i=0;i<6;i++){const a=i/6*Math.PI*2;put(cr,CO(0.05,0.16,4),C.light,[0.05,Math.cos(a)*0.17,Math.sin(a)*0.17],[0,0,-Math.PI/2]);}
    put(cr,TO(0.17,0.035,4,10),C.metal,[0,0,0],[0,Math.PI/2,0]);
    A.push({k:cr,p:[1.82,0.22,s*0.2],axis:'x',spd:1.6*s});
    M.tips.push([2.0,0.22,s*0.2]);});
   const mg=kit();put(mg,SP(0.16,10,7),'#ff8a3d',[0,0,0],null,null,'glow');put(mg,SP(0.1,8,6),'#ffe08a',[0,0,0],null,null,'glow');
   A.push({k:mg,p:[-0.22,0.48,0],type:'pulse',spd:5});
   for(let i=0;i<4;i++){const a=i/4*Math.PI*2+0.78;put(k,B(0.035,0.32,0.035),C.metal,[-0.22+Math.cos(a)*0.2,0.5,Math.sin(a)*0.2]);}
   M.halos.push([-0.22,0.48,0,'#ff8a3d',1.0]);
  }
 }else{   // pulse
  if(tier===0&&cls==='vanguard'&&!lunar){
   defenderPulseTurret(k,C,M,pm);
  }else if(tier<2){
   if(tier===0)put(k,CY(0.46,0.5,0.26,8),C.tur,[0,0.13,0],null,null,pm);
   else put(k,loft([[-0.45,-0.4],[0.35,-0.42],[0.56,0],[0.35,0.42],[-0.45,0.4]],[[-0.38,-0.3],[0.25,-0.32],[0.42,0],[0.25,0.32],[-0.38,0.3]],0,0.3),C.tur,null,null,null,pm);
   put(k,CY(0.16,0.16,0.06,8),C.tur2,[-0.14,0.3,0.14],null,null,pm);
   put(k,CY(0.085,0.1,1.3,8),C.dark,[0.95,0.16,0],[0,0,Math.PI/2]);
   put(k,CY(0.13,0.13,0.24,8),tier?C.metal:C.light,[1.62,0.16,0],[0,0,Math.PI/2]);
   put(k,B(1.1,0.03,0.05),wc,[0.9,0.25,0]);
   core(0,0.32);
   M.tips.push([1.78,0.16,0]);
   if(tier===1){   // ARC PULSE
    for(let i=0;i<3;i++)put(k,TO(0.15,0.035,4,10),wc,[0.72+i*0.24,0.16,0],[0,Math.PI/2,0],null,'glow');
    put(k,B(0.9,0.08,0.14),C.dark,[0.9,0.05,0]);
    put(k,B(0.2,0.12,0.14),C.tur2,[0.1,0.36,-0.26],null,null,pm);put(k,B(0.02,0.06,0.08),wc,[0.21,0.36,-0.26],null,null,'glow');
    put(k,CY(0.135,0.135,0.03,10),wc,[1.75,0.16,0],[0,0,Math.PI/2],null,'glow');
    sym(s=>put(k,B(0.6,0.025,0.025),rc,[-0.02,0.3,s*0.34]));
    M.halos.push([0.96,0.16,0,wc,0.7]);
   }
  }else{   // NOVA PULSE: a fork holding a floating energy orb, open coils spinning around it
   const tb=[[-0.5,-0.36],[0.3,-0.4],[0.62,0],[0.3,0.4],[-0.5,0.36]];
   put(k,loft(tb,sc(tb,0.78,0.72,-0.04),0,0.32),C.tur,null,null,null,pm);
   sym(s=>{put(k,B(0.3,0.2,0.03),C.trim,[-0.42,0.3,s*0.3],[s*0.3,0,0]);
    put(k,B(1.25,0.07,0.06),C.metal,[1.05,0.18,s*0.17],null,null,'shine');
    put(k,B(0.22,0.06,0.06),C.metal,[1.73,0.18,s*0.12],[0,s*0.5,0],null,'shine');
    put(k,B(1.1,0.022,0.022),wc,[1.0,0.23,s*0.17],null,null,'glow');
    put(k,B(0.6,0.025,0.025),rc,[-0.05,0.33,s*0.3],null,null,'glow');});
   const orb=kit();put(orb,SP(0.12,10,8),'#e9fffd',[0,0,0],null,null,'glow');put(orb,OC(0.17),wc,[0,0,0],null,[1,1,1],'glow');
   A.push({k:orb,p:[1.42,0.18,0],type:'pulse',spd:7});
   const co=kit();put(co,TO(0.2,0.03,4,12,Math.PI*1.3),wc,[0,0,0],[0,Math.PI/2,0],null,'glow');put(co,TO(0.2,0.03,4,12,Math.PI*1.3),wc,[0.24,0,0],[Math.PI,Math.PI/2,0],null,'glow');
   A.push({k:co,p:[0.55,0.18,0],axis:'x',spd:6});
   core(-0.05,0.36);
   M.tips.push([1.62,0.18,0]);M.halos.push([1.42,0.18,0,wc,1.1]);
  }
 }
 return {k,anims:A,meta:M};
}

// ---------- the Megatank (Survival boss) ----------
function bossKit(){
 const k=kit(),A=[],hb=[[-1.2,-0.72],[0.8,-0.78],[1.32,0],[0.8,0.78],[-1.2,0.72]],D='#4a3d63',D2='#2f2740',O='#ff9a55',RD='#ff3b3b';
 put(k,loft(hb,sc(hb,0.84,0.76,-0.06),0.32,0.86),D,null,null,null,'shine');
 for(const px of [0.68,-0.68])sym(s=>{put(k,trackGeo(1.15,0.62,0.42),'#0d0b12',[px,0.32,s*0.96]);
  put(k,B(0.95,0.05,0.02),O,[px,0.4,s*1.18],null,null,'glow');
  put(k,loft([[px-0.55,s*0.74],[px+0.55,s*0.74],[px+0.55,s*1.18],[px-0.55,s*1.18]],[[px-0.45,s*0.8],[px+0.45,s*0.8],[px+0.45,s*1.1],[px-0.45,s*1.1]],0.6,0.74),D2);});
 for(let i=0;i<7;i++)put(k,CO(0.07,0.28,4),'#cfd6e0',[1.42,0.3,-0.6+i*0.2],[0,0,-Math.PI/2]);
 put(k,loft([[1.15,-0.75],[1.38,-0.6],[1.38,0.6],[1.15,0.75]],[[1.15,-0.7],[1.24,-0.55],[1.24,0.55],[1.15,0.7]],0.12,0.5),D2);
 put(k,B(0.06,0.09,0.66),RD,[1.12,0.74,0],null,null,'glow');
 sym(s=>{put(k,B(0.5,0.26,0.26),D2,[-0.25,1.0,s*0.7]);for(let i=0;i<4;i++)put(k,CY(0.04,0.04,0.02,6),RD,[0.01,0.96+(i>>1)*0.1,s*(0.64+(i&1)*0.12)],[0,0,Math.PI/2],null,'glow');
  put(k,B(1.8,0.03,0.03),O,[0,0.87,s*0.6],null,null,'glow');});
 put(k,CY(0.2,0.2,0.3,8),'#3a1410',[-0.75,1.02,0]);put(k,SP(0.16,8,6),'#ff4d2e',[-0.75,1.2,0],null,null,'glow');
 const rr=kit();put(rr,TO(0.34,0.04,4,16,Math.PI*1.4),O,[0,0,0],[Math.PI/2,0,0],null,'glow');A.push({k:rr,p:[-0.75,1.12,0],axis:'y',spd:2});
 const w=kit();
 put(w,CY(0.6,0.7,0.36,6),D,[0,0.18,0],null,null,'shine');
 sym(s=>{put(w,CY(0.2,0.24,1.6,10),'#141018',[1.2,0.25,s*0.24],[0,0,Math.PI/2]);put(w,B(0.3,0.36,0.36),'#cfd6e0',[1.98,0.25,s*0.24]);
  put(w,B(1.2,0.03,0.04),O,[1.1,0.45,s*0.24],null,null,'glow');});
 put(w,B(0.5,0.35,0.06),D2,[-0.55,0.45,0]);put(w,OC(0.12),RD,[0,0.42,0],null,[1,1.3,1],'glow');
 return {hull:{k,anims:A,meta:{ty:0.86,halos:[[-0.75,1.2,0,'#ff4d2e',1.4],[1.14,0.74,0,RD,0.9]],trail:[],tc:O,bob:0}},
  gun:{k:w,anims:[],meta:{tips:[[2.18,0.25,-0.24],[2.18,0.25,0.24]],halos:[]}}};
}

// ---------- crates (shop, crate opening) and cores ----------
function crateKit(tk,ri){
 const k=kit(),A=[],sal=tk==='salvage',rc=sal?'#c48a5c':TIERC[ri],body=sal?'#6a4a36':'#4c5c72',edge=ri===0||sal?'lit':'glow';
 put(k,B(1.6,0.95,1.1),body,[0,0.475,0],null,null,'shine');
 put(k,B(1.66,0.12,1.16),hexMul(body,0.8),[0,0.98,0],null,null,'shine');
 const E=(w,h,d,x,y,z)=>put(k,B(w,h,d),rc,[x,y,z],null,null,edge);
 sym(s=>{E(1.68,0.05,0.05,0,0.03,s*0.57);E(1.68,0.05,0.05,0,1.04,s*0.57);E(0.05,1.0,0.05,s*0.82,0.52,0.57);E(0.05,1.0,0.05,s*0.82,0.52,-0.57);E(0.05,0.05,1.16,s*0.82,0.03,0);E(0.05,0.05,1.16,s*0.82,1.04,0);});
 for(let i=0;i<8;i++)put(k,B(0.14,0.12,0.02),i%2?'#ffcf4a':'#12161d',[-0.56+i*0.16,0.16,0.56],[0,0,0.5]);
 put(k,B(1.62,0.03,0.02),'#3c4858',[0,0.62,0.555]);
 if(ri>=1&&!sal){put(k,B(1.5,0.03,1.0),rc,[0,0.93,0],null,null,'glow');}
 const em=kit();
 if(tk==='gem'){put(em,OC(0.24),rc,[0,0,0],null,[1,1.35,1],'glow');sym(s=>put(em,OC(0.1),'#8fa3b8',[s*0.34,-0.12,0],null,[1,1.3,1],'shine'));}
 else if(tk==='weapon'){sym(s=>{put(em,CY(0.06,0.06,0.9,8),'#0b0f14',[0,0,s*0.13],[0,0,Math.PI/2]);put(em,CY(0.08,0.08,0.14,8),rc,[0.45,0,s*0.13],[0,0,Math.PI/2],null,'glow');});put(em,B(0.3,0.18,0.4),'#202935',[-0.3,0,0]);}
 else{put(em,trackGeo(0.9,0.24,0.18),'#0b0f14',[0,0,0]);for(let i=0;i<3;i++)put(em,CY(0.06,0.06,0.2,8),rc,[-0.25+i*0.25,0,0],[Math.PI/2,0,0],null,'glow');put(em,B(0.6,0.16,0.3),'#232d3a',[0,0.18,0]);}
 A.push({k:em,p:[0,1.32,0],axis:'y',spd:ri===2?1.2:0.6,bobA:0.06});
 return {k,anims:A,meta:{halos:ri>=1&&!sal?[[0,1.35,0,rc,ri===2?2.2:1.4]]:[]}};
}
function gemKit(gk){const k=kit(),c=GEM[gk]?GEM[gk].c:'#8a97ab';put(k,OC(0.62),c,[0,0,0],null,[1,1.35,1],'shine');put(k,OC(0.34),hexMix(c,'#ffffff',0.55),[0,0,0],null,[1,1.35,1],'glow');return {k,anims:[],meta:{halos:[[0,0,0,c,2.4]]}};}

// ---------- maps ----------
const DECK_H=1.0,WALL_H={ctr:1.05,cmd:0.85,pylon:1.0,lander:0.75,cliff:1.8,crate:0.85,canyon:1.45,fin:1.1,bulk:1.35,door:1.45,pillar:2.1,turbine:1.15,lift:0.4,console:0.9};
const h2=(x,y)=>{const v=Math.sin(x*12.9898+y*78.233)*43758.5453;return v-Math.floor(v);};
const CTRC=['#4a5c75','#6d5543','#4e6a5d','#5b5f78'];
function wallKit(k,glow,pulse,anims,wl){
 const [x,y,w,h,st]=wl,cx=x+w/2,cz=y+h/2,H=WALL_H[st]||1;
 if(MapArt.WALLS[st]){MapArt.wall(legacyArt(k,glow),wl,true);return;}
 if(st==='cliff'){   // canyon wall: a rough rock mass, taller along the arena side
  put(k,B(w,H*0.75,h),'#1d222c',[cx,H*0.375,cz]);
  const inner=x<10?x+w:x,dir=x<10?-1:1;
  for(let yy=0.3;yy<h;yy+=0.75){const j=h2(x+yy,yy),hh=H*(0.75+j*0.55),r=0.45+j*0.35;
   put(k,IC(r,0),hexMix('#2b3140','#4a5163',j),[inner+dir*(0.25+j*0.35),hh*0.5,y+yy],[j*3,j*5,j*2],[1.1,hh/r*0.55,1.2]);
   if(j>0.55)put(k,IC(r*0.6,0),'#566074',[inner+dir*(0.9+j*0.6),hh*0.62,y+yy+0.3],[j*7,j,0],[1,1.3,1]);}
  return;}
 if(st==='ctr'){const c=CTRC[Math.floor(h2(x,y)*CTRC.length)],long=w>=h;
  put(k,B(w-0.06,H,h-0.06),c,[cx,H/2,cz]);
  put(k,B(w,0.06,h),hexMul(c,1.2),[cx,H+0.02,cz]);
  for(const sx of [-1,1])for(const sz of [-1,1])put(k,B(0.1,H+0.04,0.1),hexMul(c,0.6),[cx+sx*(w/2-0.05),H/2,cz+sz*(h/2-0.05)]);
  if(long)for(let q=0.45;q<w-0.2;q+=0.45)sym(s=>put(k,B(0.05,H*0.86,0.04),hexMul(c,0.78),[x+q,H/2,cz+s*(h/2-0.01)]));
  else for(let q=0.45;q<h-0.2;q+=0.45)sym(s=>put(k,B(0.04,H*0.86,0.05),hexMul(c,0.78),[cx+s*(w/2-0.01),H/2,y+q]));
  put(k,B(long?0.5:0.3,0.04,long?0.3:0.5),'#d8c49a',[cx,H+0.06,cz]);
  return;}
 if(st==='cmd'){   // command module: base, octagonal deck, hatch, antenna with a red beacon, hazard band
  put(k,B(w,H*0.7,h),'#4c5870',[cx,H*0.35,cz]);
  put(k,CY(Math.min(w,h)*0.36,Math.min(w,h)*0.4,H*0.5,8),'#5d6b86',[cx,H*0.7+H*0.25,cz]);
  put(k,CY(Math.min(w,h)*0.14,Math.min(w,h)*0.14,0.08,10),'#2a3242',[cx,H*1.22,cz]);
  for(let i=0;i<Math.floor(w/0.3);i++)put(k,B(0.16,0.12,0.02),i%2?'#ffcf4a':'#151a22',[x+0.18+i*0.3,0.14,y+h+0.005],[0,0,0.6]);
  put(k,CY(0.025,0.025,1.0,4),'#8a93a6',[x+w-0.4,H*0.7+0.5,y+0.4]);put(glow,SP(0.07,6,4),'#ff4d4d',[x+w-0.4,H*0.7+1.02,y+0.4]);
  sym(s=>{put(k,B(0.9,0.04,0.6),'#1b2a4a',[cx+s*(w/2+0.42),H*0.55,cz],[0,0,s*0.25]);put(glow,B(0.86,0.045,0.02),'#4d9fff',[cx+s*(w/2+0.42),H*0.56,cz],[0,0,s*0.25]);});
  for(let i=0;i<4;i++)put(glow,B(0.12,0.06,0.02),'#ffd48a',[x+0.5+i*(w-1)/3,H*0.5,y+h+0.01]);
  return;}
 if(st==='pylon'){   // energy pylon: base, glowing column, floating rings
  put(k,B(w,0.3,h),'#2d3445',[cx,0.15,cz]);
  put(k,CY(Math.min(w,h)*0.4,Math.min(w,h)*0.48,0.3,8),'#3a4258',[cx,0.45,cz]);
  put(pulse,CY(0.22,0.22,1.6,10),'#3fd0c9',[cx,1.2,cz]);
  for(const [px,pz] of [[x+0.2,y+0.2],[x+w-0.2,y+0.2],[x+0.2,y+h-0.2],[x+w-0.2,y+h-0.2]]){put(k,B(0.14,0.7,0.14),'#4a5468',[px,0.5,pz]);put(glow,SP(0.05,6,4),'#3fd0c9',[px,0.9,pz]);}
  const r=kit();put(r,TO(0.5,0.04,4,18,Math.PI*1.5),'#3fd0c9',[0,0,0],[Math.PI/2,0,0],null,'glow');put(r,TO(0.36,0.03,4,16,Math.PI),'#bff6f2',[0,0.5,0],[Math.PI/2,0,0],null,'glow');
  anims.push({k:r,p:[cx,1.3,cz],axis:'y',spd:1.5});
  return;}
 if(st==='lander'){   // crashed lander: gold foil body, splayed legs, dish
  put(k,CY(0.55,0.62,0.6,8),'#a8873a',[cx,0.6,cz],null,[w/1.24,1,h/1.24]);
  for(let i=0;i<10;i++){const a=h2(x+i,y)*6.28;put(k,B(0.18,0.06,0.18),'#d9b85a',[cx+Math.cos(a)*w*0.3,0.92,cz+Math.sin(a)*h*0.3],[0,a,0.2]);}
  for(const [lx,lz] of [[x-0.1,y-0.1],[x+w+0.1,y-0.1],[x-0.1,y+h+0.1],[x+w+0.1,y+h+0.1]]){
   put(k,CY(0.035,0.035,0.8,5),'#2a2f3a',[(lx+cx)/2,0.35,(lz+cz)/2],[(lz-cz)*0.6,0,(cx-lx)*0.35]);put(k,CY(0.14,0.16,0.05,8),'#3a3f4a',[lx,0.03,lz]);}
  put(k,CY(0.32,0.05,0.12,10),'#cfd6e0',[cx+w*0.2,1.05,cz],[0.6,0,0.3]);
  put(glow,SP(0.05,6,4),'#ffd48a',[cx-w*0.3,0.96,cz]);
  return;}
 put(k,B(w,H,h),'#4a4e5e',[cx,H/2,cz]);
}
function rockKit(k,glow,rk){
 const [x,y,r,st]=rk;
 if(MapArt.ROCKS[st]){MapArt.rock(legacyArt(k,glow),rk,true);return;}
 if(st==='dome'){   // habitat dome: base ring, lit dome, window band, airlock
  put(k,CY(r,r*1.05,0.22,16),'#2f3848',[x,0.11,y]);
  const g=new THREE.SphereGeometry(r*0.9,16,8,0,Math.PI*2,0,Math.PI/2);put(k,g,'#b8c4d6',[x,0.2,y],null,null,'shine');
  put(k,TO(r*0.9,0.03,4,24),'#5a6578',[x,0.2,y],[Math.PI/2,0,0]);
  for(let i=0;i<7;i++){const a=Math.PI*(0.1+i*0.13);put(glow,B(0.1,0.07,0.04),'#ffd48a',[x+Math.cos(a)*r*0.84,0.42,y+Math.sin(a)*r*0.84],[0,-a,0]);}
  put(k,B(0.5,0.4,0.5),'#3a4458',[x,0.2,y+r*0.95]);put(glow,B(0.24,0.05,0.02),'#4d9fff',[x,0.3,y+r*1.2]);
  return;}
 const j=h2(x,y),g=new THREE.IcosahedronGeometry(r,1),p=g.attributes.position;
 for(let i=0;i<p.count;i++){const v=new THREE.Vector3().fromBufferAttribute(p,i),n=0.82+h2(v.x*3+x,v.z*3+y)*0.32;p.setXYZ(i,v.x*n,Math.max(-0.1,v.y*n*0.72),v.z*n);}
 put(k,g,hexMix('#4c5466','#6f788b',j),[x,r*0.32,y],[0,j*6,0]);
}
function craterKit(k,cr,glow){
 if(MapArt.CRATERS[cr[3]]){MapArt.crater(legacyArt(k,glow||k),cr,true);return;}
 const [x,y,r]=cr,pts=[];for(const [a,b] of [[0.78,0],[0.9,0.12],[1.02,0.18],[1.14,0.08],[1.28,0]])pts.push(new THREE.Vector2(r*a,b));
 put(k,new THREE.LatheGeometry(pts,18),'#3b4250',[x,0,y]);
}
// ---------- Canyon and Underground Bunker: shared 3D art ----------
// One set of pieces for both renderers: A is an adapter, A.geo(geometry,color,pos,rot,scale,material) with material one of
// paint | steel | gold | rubber | energy. Every raised piece stands on its collision footprint or outside the arena;
// floor pieces (scree, coolant) stay flat, so nothing hides a tank that isn't behind real cover.
const MapArt=(()=>{
 const hz=(a,b)=>h2(a*1.31+0.7,b*0.77-2.3);
 const bx=(A,sz,p,c,m,r)=>A.geo(B(Math.max(0.01,sz[0]),Math.max(0.01,sz[1]),Math.max(0.01,sz[2])),c,p,r||null,null,m||'paint');
 function rockG(r,hgt,detail,sd){   // a lump of rock r wide and hgt tall, base on the ground
  const g=new THREE.IcosahedronGeometry(r,detail),p=g.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),n=0.8+hz(x*3+sd,z*3-sd)*0.36;p.setXYZ(i,x*n,Math.max(0,(y+r)/(2*r))*hgt,z*n);}
  g.deleteAttribute('normal');if(g.attributes.uv)g.deleteAttribute('uv');return g;}
 const rock=(A,x,z,r,hgt,detail,sd,col,y)=>A.geo(rockG(r,hgt,detail,sd),col,[x,y||0,z],[0,hz(x+sd,z)*6.28,0],null,'paint');
 const STRATA=['#2b231d','#3a2f27','#4a3c31','#332a22'],ROCKC=['#3b3028','#4a3c31','#56473a','#30271f'];
 function canyon(A,wl,high,fin){   // layered basalt cliff: strata, ragged buttresses on the faces that look into the arena, towering mass beyond the border
  const [x,z,w,d]=wl,X=x+w/2,Z=z+d/2,sd=x*3.1+z*1.7,Hc=fin?1.2:1.7;
  const inner={W:x>0.01,E:x+w<W-0.01,N:z>0.01,S:z+d<H-0.01};
  const layers=fin?2:3;for(let i=0;i<layers;i++){const hh=Hc/layers,ins=0.07*i;bx(A,[w-2*ins,hh,d-2*ins],[X,i*hh+hh/2,Z],STRATA[(i+Math.floor(hz(x,z)*4))%4]);}
  const step=high?1.0:1.6,col=t=>ROCKC[Math.floor(hz(t,sd)*4)%4];
  const face=(len,at)=>{for(let t=step*0.5;t<len;t+=step){const r=0.3+hz(t,sd)*0.22,h=Hc*(0.55+hz(sd,t)*0.6);at(t,r,h);}};   // buttresses: lower than the rim, so the wall reads as a wall
  if(inner.E)face(d,(t,r,h)=>rock(A,x+w-r*0.7,z+t,r,h,0,sd+t,col(t)));
  if(inner.W)face(d,(t,r,h)=>rock(A,x+r*0.7,z+t,r,h,0,sd-t,col(t+1)));
  if(inner.N)face(w,(t,r,h)=>rock(A,x+t,z+r*0.7,r,h,0,sd+t*2,col(t+2)));
  if(inner.S)face(w,(t,r,h)=>rock(A,x+t,z+d-r*0.7,r,h,0,sd-t*2,col(t+3)));
  const tops=Math.max(1,Math.round(w*d/(high?3.5:7)));   // loose rocks and ridges on top
  for(let i=0;i<tops;i++){const r=0.25+hz(i,sd)*0.35;rock(A,x+r+hz(sd,i)*Math.max(0.01,w-2*r),z+r+hz(i+5,sd)*Math.max(0.01,d-2*r),r,0.25+hz(i,i+sd)*0.55,0,sd+i,ROCKC[i%4],Hc-0.05);}
  const out=(len,at)=>{for(let t=0.6;t<len;t+=high?1.15:1.9){const r=0.9+hz(t,sd+9)*0.6,h=2.4+hz(sd+9,t)*2.2;at(t,r,h);}};   // the canyon wall rises beyond the arena
  if(!fin){
   if(x<0.01)out(d,(t,r,h)=>rock(A,-0.55-hz(t,1)*0.5,z+t,r,h,0,sd+t*3,'#251e19'));
   if(x+w>W-0.01)out(d,(t,r,h)=>rock(A,W+0.55+hz(t,2)*0.5,z+t,r,h,0,sd+t*3,'#251e19'));
  }
 }
 function spire(A,x,z,r,high){const sd=x*7+z;rock(A,x,z,r,r*1.25,high?1:0,sd,'#3a2f27');rock(A,x+r*0.1,z-r*0.05,r*0.68,r*1.15,0,sd+1,'#4a3c31',r*1.05);rock(A,x-r*0.05,z+r*0.05,r*0.4,r*0.9,0,sd+2,'#5a4a3c',r*2.0);}
 function boulder(A,x,z,r,high){rock(A,x,z,r,r*1.15,high?1:0,x*5+z,'#4a3c31');rock(A,x+r*0.75,z+r*0.45,r*0.38,r*0.5,0,x+z*3,'#3b3028');}
 function scree(A,x,z,r,high){
  A.geo(new THREE.CylinderGeometry(r,r*1.05,0.012,high?20:10),'#4a3c31',[x,0.006,z],null,null,'paint');
  const n=high?18:8;for(let i=0;i<n;i++){const a=hz(i,x)*6.28,dd=Math.sqrt(hz(z,i))*r*0.92,q=0.06+hz(i,i+z)*0.1;rock(A,x+Math.cos(a)*dd,z+Math.sin(a)*dd,q,q*0.9,0,i+x,ROCKC[i%4]);}
 }
 // ---- bunker ----
 const CON='#5f646b',CON2='#50555c',STEEL='#8c949c',DARK='#24292f',HAZ='#d9a92e',HAZK='#1b1d20';
 function band(A,x0,x1,y,zf,ht,dz){   // hazard stripes along x on the face at z=zf (dz: which way the face looks)
  const n=Math.max(2,Math.round((x1-x0)/0.45));for(let i=0;i<n;i++)if(i%2)bx(A,[(x1-x0)/n,ht,0.02],[x0+(i+0.5)*(x1-x0)/n,y,zf+dz*0.01],HAZ);bx(A,[x1-x0,ht,0.015],[(x0+x1)/2,y,zf+dz*0.004],HAZK);}
 function bandZ(A,z0,z1,y,xf,ht,dx){const n=Math.max(2,Math.round((z1-z0)/0.45));for(let i=0;i<n;i++)if(i%2)bx(A,[0.02,ht,(z1-z0)/n],[xf+dx*0.01,y,z0+(i+0.5)*(z1-z0)/n],HAZ);bx(A,[0.015,ht,z1-z0],[xf+dx*0.004,y,(z0+z1)/2],HAZK);}
 function faces(A,x,z,w,d,f){if(z>0.01)f(x,x+w,z,-1,true);if(z+d<H-0.01)f(x,x+w,z+d,1,true);if(x>0.01)f(z,z+d,x,-1,false);if(x+w<W-0.01)f(z,z+d,x+w,1,false);}   // faces on the arena border are never seen   // (a0,a1,at,dir,alongX)
 function bulk(A,wl,high){   // reinforced bulkhead: concrete core, steel cap and ribs, hazard skirt, light strips
  const [x,z,w,d]=wl,X=x+w/2,Z=z+d/2,Hb=1.35;
  bx(A,[w,Hb,d],[X,Hb/2,Z],CON);bx(A,[w,0.07,d],[X,Hb+0.035,Z],STEEL,'steel');
  bx(A,[w*0.7,0.03,d*0.5],[X,Hb+0.085,Z],CON2);
  faces(A,x,z,w,d,(a0,a1,at,dir,ax)=>{const L=a1-a0;if(L<0.9)return;
   if(high)if(ax)band(A,a0,a1,0.13,at,0.16,dir);else bandZ(A,a0,a1,0.13,at,0.16,dir);
   const n=Math.max(1,Math.round(L/1.6));for(let i=0;i<=n;i+=high?1:n){const t=a0+L*i/n;bx(A,ax?[0.09,Hb,0.05]:[0.05,Hb,0.09],ax?[Math.min(a1-0.05,Math.max(a0+0.05,t)),Hb/2,at-dir*0.025]:[at-dir*0.025,Hb/2,Math.min(a1-0.05,Math.max(a0+0.05,t))],STEEL,'steel');}
   if(high)for(let i=0;i<n;i++){const t=a0+L*(i+0.5)/n;bx(A,ax?[Math.min(0.8,L/n*0.6),0.05,0.02]:[0.02,0.05,Math.min(0.8,L/n*0.6)],ax?[t,1.05,at+dir*0.012]:[at+dir*0.012,1.05,t],'#ffd9a0','energy');}
  });
 }
 function door(A,wl,high){   // blast door rolled back into its frame: posts, the slab with chevrons, track beam, status lamps
  const [x,z,w,d]=wl,X=x+w/2,Z=z+d/2,long=w>=d,L=long?w:d,D=long?d:w,Hd=1.45;
  const at=(u,y,v)=>long?[x+u,y,Z+v]:[X+v,y,z+u],sz=(a,b,c)=>long?[a,b,c]:[c,b,a];
  for(const u of [0.15,L-0.15])bx(A,sz(0.3,Hd+0.18,D),at(u,(Hd+0.18)/2,0),STEEL,'steel');
  bx(A,sz(L-0.6,Hd,D*0.62),at(L/2,Hd/2,0),'#6d7177');
  bx(A,sz(L,0.14,D),at(L/2,Hd+0.11,0),'#3d4248','steel');
  const n=Math.max(3,Math.round((L-0.7)/(high?0.26:0.4)));for(const v of [-1,1])for(let i=0;i<n;i++){const u=0.38+(i+0.5)*(L-0.76)/n;bx(A,sz((L-0.76)/n*0.9,0.95,0.02),at(u,0.72,v*(D*0.31+0.012)),i%2?HAZ:HAZK,'paint',long?[0,0,0.5]:[0.5,0,0]);}
  for(const v of [-1,1]){bx(A,sz(0.12,0.12,0.03),at(0.15,1.25,v*(D/2+0.015)),'#ff5a46','energy');bx(A,sz(0.12,0.12,0.03),at(L-0.15,1.25,v*(D/2+0.015)),'#5aff96','energy');}
  if(high)for(const v of [-1,1])bx(A,sz(L-0.7,0.05,0.02),at(L/2,1.32,v*(D*0.31+0.012)),'#ffd9a0','energy');
 }
 function pillar(A,wl,high){   // structural column: concrete, steel corner guards, hazard collar, capital
  const [x,z,w,d]=wl,X=x+w/2,Z=z+d/2,Hp=2.1;
  bx(A,[w-0.08,Hp,d-0.08],[X,Hp/2,Z],CON2);bx(A,[w,0.2,d],[X,Hp-0.1,Z],STEEL,'steel');bx(A,[w,0.12,d],[X,0.06,Z],'#3a3f45');
  for(const sx of [-1,1])for(const sz of [-1,1])bx(A,[0.1,Hp-0.2,0.1],[X+sx*(w/2-0.05),Hp/2-0.1,Z+sz*(d/2-0.05)],STEEL,'steel');
  if(high)faces(A,x+0.04,z+0.04,w-0.08,d-0.08,(a0,a1,at2,dir,ax)=>{if(ax)band(A,a0,a1,0.42,at2,0.22,dir);else bandZ(A,a0,a1,0.42,at2,0.22,dir);});
  bx(A,[w*0.5,0.05,0.02],[X,1.6,z+d+0.012],'#ffd9a0','energy');
 }
 function turbine(A,wl,high){   // turbine bank: base, drums lying along it, glowing rings, pipework
  const [x,z,w,d]=wl,X=x+w/2,n=Math.max(1,Math.round(d/1.4)),r=Math.min(w*0.46,d/n*0.4);
  bx(A,[w,0.25,d],[X,0.125,z+d/2],DARK);
  for(let i=0;i<n;i++){const Z=z+d*(i+0.5)/n;
   A.geo(new THREE.CylinderGeometry(r,r,w*0.92,high?14:8,1,true),'#7a838c',[X,0.25+r,Z],[0,0,Math.PI/2],null,'steel');
   for(const s of [-1,1])A.geo(new THREE.TorusGeometry(r*1.02,0.04,3,high?14:8),'#4fd8ff',[X+s*w*0.3,0.25+r,Z],[0,Math.PI/2,0],null,'energy');
   A.geo(new THREE.CylinderGeometry(r*0.55,r*0.55,0.05,high?12:6),'#2d3339',[X+w*0.47,0.25+r,Z],[0,0,Math.PI/2],null,'steel');}
  bx(A,[0.16,0.16,d*0.9],[X-w*0.18,0.25+2*r+0.05,z+d/2],'#5d666f','steel');
  bx(A,[0.06,0.5,d*0.8],[x+w-0.04,0.6,z+d/2],'#4fd8ff','energy');
 }
 function lift(A,wl,high){   // cargo lift platform; its shaft rises beyond the arena wall
  const [x,z,w,d]=wl,X=x+w/2,Z=z+d/2,back=z<0.01?-1:1,face=back<0?z+d:z;
  bx(A,[w,0.32,d],[X,0.16,Z],'#565c63');bx(A,[w-0.4,0.04,d-0.3],[X,0.34,Z],'#6b727a','steel');
  band(A,x,x+w,0.2,face,0.24,-back);
  for(let i=0;i<4;i++)A.geo(new THREE.CylinderGeometry(0.13,0.13,0.9,high?10:6),STEEL,[x+w*(i+0.5)/4,0.75,Z+back*d*0.2],null,null,'steel');
  const zo=back<0?-0.45:H+0.45;   // outside the arena
  for(const s of [-1,1])bx(A,[0.3,3.4,0.3],[X+s*(w/2-0.2),1.7,zo],STEEL,'steel');
  bx(A,[w,0.3,0.35],[X,3.3,zo],'#4a5058','steel');bx(A,[w-0.6,2.6,0.08],[X,1.6,zo+back*0.2],'#2b3036');
  for(let i=0;i<5;i++)bx(A,[w-0.7,0.06,0.05],[X,0.6+i*0.55,zo-back*0.05],i%2?HAZ:HAZK);
  for(const s of [-1,1])bx(A,[0.14,0.14,0.05],[X+s*(w/2-0.2),3.1,zo-back*0.18],'#ff8a3a','energy');
 }
 function consoleArt(A,wl,high){
  const [x,z,w,d]=wl,X=x+w/2,Z=z+d/2,s=x<W/2?1:-1;   // screens face into the arena
  bx(A,[w,0.85,d],[X,0.425,Z],'#2f353c');bx(A,[w*0.9,0.06,d*0.9],[X,0.88,Z],'#4a525b','steel');
  for(let i=0;i<3;i++)bx(A,[0.03,0.22,d*0.25],[X+s*(w/2+0.012),0.6,z+d*(0.2+i*0.3)],i===1?'#ffc85a':'#56d8ff','energy');
  if(high)for(let i=0;i<4;i++)bx(A,[0.05,0.05,0.05],[X+s*w*0.25,0.93,z+0.3+i*(d-0.6)/3],i%2?'#ff5a46':'#5aff96','energy');
 }
 function fuelTank(A,x,z,r,high){   // fuel tank: drum, dome, bands, hazard ring, ladder
  const Ht=1.7,seg=high?14:8;
  A.geo(new THREE.CylinderGeometry(r*0.94,r*0.98,Ht,seg),'#8a929a',[x,Ht/2,z],null,null,'steel');
  A.geo(new THREE.SphereGeometry(r*0.94,seg,high?4:2,0,Math.PI*2,0,Math.PI/2),'#9aa3ab',[x,Ht,z],null,[1,0.35,1],'steel');
  for(const y of high?[0.35,1.2]:[1.2])A.geo(new THREE.TorusGeometry(r*0.96,0.05,3,seg),'#4a5058',[x,y,z],[Math.PI/2,0,0],null,'steel');
  A.geo(new THREE.CylinderGeometry(r*0.955,r*0.955,0.22,seg),HAZ,[x,0.78,z],null,null,'paint');
  const a=Math.atan2(16-z,10-x);for(let i=0;i<6;i++)bx(A,[0.22,0.03,0.05],[x+Math.cos(a)*(r*0.98+0.03),0.25+i*0.25,z+Math.sin(a)*(r*0.98+0.03)],'#c9ced3','steel',[0,-a,0]);
  bx(A,[0.12,0.12,0.04],[x+Math.cos(a)*r*0.99,1.5,z+Math.sin(a)*r*0.99],'#ff8a3a','energy',[0,-a,0]);
 }
 function coolant(A,x,z,r,high){
  A.geo(new THREE.CylinderGeometry(r*0.95,r*0.95,0.012,high?16:10),'#1f8aa8',[x,0.008,z],null,null,'energy');
  A.geo(new THREE.CylinderGeometry(r*0.5,r*0.5,0.014,high?12:6),'#5fe6ff',[x+r*0.15,0.012,z-r*0.1],null,null,'energy');
  A.geo(new THREE.TorusGeometry(r,0.035,3,high?16:10),'#26333b',[x,0.02,z],[Math.PI/2,0,0],null,'rubber');
 }
 // beyond the arena: the bunker's concrete walls with conduits and lamps; the canyon's floor runs on north and south
 function scenery(A,id,high){
  if(id==='bunker'){
   for(const s of [-1,1]){const xo=s<0?-0.6:W+0.6;
    bx(A,[1.2,2.5,H+2.4],[xo,1.25,H/2],'#3b4047');
    for(let z=1;z<H;z+=high?2:4)bx(A,[0.12,2.4,0.14],[xo-s*0.62,1.2,z],'#555b62','steel');
    for(const y of [1.25,1.6])A.geo(new THREE.CylinderGeometry(0.1,0.1,H,8),y<1.4?'#6f7880':'#8a6a3a',[xo-s*0.5,y,H/2],[Math.PI/2,0,0],null,'steel');
    for(let z=3;z<H;z+=4)bx(A,[0.05,0.08,0.6],[xo-s*0.63,2.1,z],'#ffe0b0','energy');}
   for(const s of [-1,1]){const zo=s<0?-0.6:H+0.6;bx(A,[W+2.4,2.5,1.2],[W/2,1.25,zo],'#3b4047');
    for(let x=1;x<W;x+=high?2:4)bx(A,[0.14,2.4,0.12],[x,1.2,zo-s*0.62],'#555b62','steel');}
  }
 }
 const WALLS={canyon:(A,wl,q)=>canyon(A,wl,q,false),fin:(A,wl,q)=>canyon(A,wl,q,true),bulk,door,pillar,turbine,lift,console:consoleArt};
 const ROCKS={spire,boulder,tank:fuelTank},CRATERS={scree,coolant},HEIGHT={canyon:1.7,fin:1.2,bulk:1.35,door:1.45,pillar:2.1,turbine:1.15,lift:0.4,console:0.9};
 return {WALLS,ROCKS,CRATERS,HEIGHT,scenery,
  wall:(A,wl,high)=>WALLS[wl[4]](A,wl,high),rock:(A,rk,high)=>ROCKS[rk[3]](A,rk[0],rk[1],rk[2],high),crater:(A,cr,high)=>CRATERS[cr[3]](A,cr[0],cr[1],cr[2],high)};
})();
// the legacy kit as a MapArt adapter: matte pieces lit, metal shiny, energy into the glow kit
const legacyArt=(k,glow)=>({geo:(g,c,p,r,s,m)=>put(m==='energy'?glow:k,g,c,p,r,s,m==='steel'||m==='gold'?'shine':undefined)});
// Canyon's mesa: the Overpass bridge's exact rules (deck, arch tunnel, ramps), built as a rock plateau. Top surfaces go in the
// deck / tunnel meshes so they fade while you drive underneath, like the bridge.
function mesaGeometry(k,glow,G,mats,BRd){
 const [dx,dy,dw,dh]=BRd.deck,dk=kit(),tn=kit(),A=legacyArt(k,glow);
 let x0=dx;const spans=[];for(const [tx,tw] of BRd.tunnels){spans.push([x0,tx-x0,1]);spans.push([tx,tw,0]);x0=tx+tw;}spans.push([x0,dx+dw-x0,1]);
 for(const [sx,sw,solid] of spans){
  if(solid){
   const L=['#2b231d','#3a2f27','#332a22'];for(let i=0;i<3;i++){const hh=(DECK_H-0.2)/3,ins=0.05*i;put(k,B(sw-ins*2,hh,dh-ins*2),L[i],[sx+sw/2,i*hh+hh/2,dy+dh/2]);}
   put(dk,B(sw,0.2,dh),'#5c4a3c',[sx+sw/2,DECK_H-0.1,dy+dh/2]);
   for(let i=0;i<Math.round(sw*dh/3);i++){const a=h2(sx+i,dy),b=h2(i,sx);put(dk,B(0.6+a*0.9,0.012,0.05),'#3a2f27',[sx+0.4+a*(sw-0.8),DECK_H+0.006,dy+0.4+b*(dh-0.8)],[0,a*3,0]);}   // cracks in the cap rock
   for(const z of [dy,dy+dh])for(let t=0.4;t<sw;t+=0.85){const r=0.28+h2(t,z)*0.18;put(k,rockGeoPublic(r,DECK_H*(0.7+h2(z,t)*0.25),sx+t+z),'#4a3c31',[sx+t,0,z+(z===dy?r*0.7:-r*0.7)],[0,h2(t,z)*6,0]);}
  }else{
   put(tn,B(sw,0.24,dh),'#4f4034',[sx+sw/2,DECK_H-0.12,dy+dh/2]);
   sym(s=>put(glow,B(0.05,0.05,dh),'#ffb066',[sx+(s<0?0.06:sw-0.06),DECK_H-0.3,dy+dh/2]));   // work lamps strung inside the arch
  }
 }
 for(const [rx,ry,rw,rh,o] of BRd.ramps){   // a rock-cut ramp with rubble banks (the same slope as the bridge's)
  const lo=o<0?ry:ry+rh,hi=o<0?ry+rh:ry,pos=[],v=(x,z)=>[x,(z-lo)/(hi-lo)*DECK_H,z],tri=(a,b,c)=>pos.push(...a,...b,...c);
  const A0=[rx,0,lo],B0=[rx+rw,0,lo],C0=[rx+rw,0,hi],D0=[rx,0,hi],C1=v(rx+rw,hi),D1=v(rx,hi);
  for(const [a,b,c] of [[A0,B0,C1],[A0,C1,D1],[B0,C0,C1],[A0,D1,D0],[D0,D1,C1],[D0,C1,C0]]){tri(a,b,c);tri(a,c,b);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));put(k,g,'#4a3c31');
  for(let i=1;i<6;i++){const z=lo+(hi-lo)*i/6;put(k,B(rw-0.2,0.03,0.06),'#6b5645',[rx+rw/2,i/6*DECK_H+0.015,z],[(o<0?-1:1)*Math.atan2(DECK_H,rh),0,0]);}
  sym(s=>{const zx=s<0?rx-0.1:rx+rw+0.1;for(let t=0.25;t<rh;t+=0.5){const z=ry+t,f=Math.abs(z-lo)/rh,r=0.16+h2(t,zx)*0.06;put(k,rockGeoPublic(r,DECK_H*f+0.3,zx+t),'#5a4838',[zx,0,z]);}});
 }
 const ds=bake(dk),ts=bake(tn);
 const deck={solid:new THREE.Mesh(ds.lit,mats.deck),tun:new THREE.Mesh(ts.lit,mats.tun)};G.add(deck.solid,deck.tun);
 return deck;
}
function rockGeoPublic(r,hgt,sd){const g=new THREE.IcosahedronGeometry(r,0),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),n=0.8+h2(x*3+sd,z*3-sd)*0.36;p.setXYZ(i,x*n,Math.max(0,(y+r)/(2*r))*hgt,z*n);}return g;}
// ground: the lunar surface painted once per map (regolith, team pads, crater bowls, soft shadows under everything)
function groundTex(M,ppu,id){
 const cv=document.createElement('canvas');cv.width=W*ppu;cv.height=H*ppu;const c=cv.getContext('2d'),u=ppu;
 const themed=typeof MAP_THEME!=='undefined'&&MAP_THEME[id]&&typeof floorPaint==='function';
 if(themed)floorPaint(c,id,u,cv.width,cv.height);else{
 const gr=c.createLinearGradient(0,0,0,cv.height);gr.addColorStop(0,'#363b47');gr.addColorStop(0.5,'#3c414d');gr.addColorStop(1,'#363b47');c.fillStyle=gr;c.fillRect(0,0,cv.width,cv.height);
 let s=7;const rnd=()=>{s=(s*16807)%2147483647;return s/2147483647;};
 for(let i=0;i<W*H*3;i++){const x=rnd()*cv.width,y=rnd()*cv.height,rr=(0.04+rnd()*0.22)*u,l=rnd();c.fillStyle=l<0.5?'rgba(20,24,32,'+(0.12+rnd()*0.18)+')':'rgba(190,200,215,'+(0.04+rnd()*0.08)+')';c.beginPath();c.arc(x,y,rr,0,7);c.fill();}
 for(let i=0;i<26;i++){const x=rnd()*cv.width,y=rnd()*cv.height,rr=(0.25+rnd()*0.6)*u;c.strokeStyle='rgba(15,18,25,.35)';c.lineWidth=Math.max(1,u*0.06);c.beginPath();c.arc(x,y,rr,0,7);c.stroke();c.strokeStyle='rgba(210,220,235,.12)';c.beginPath();c.arc(x-u*0.04,y-u*0.04,rr,Math.PI,Math.PI*1.6);c.stroke();}
 c.strokeStyle='rgba(120,135,160,.10)';c.lineWidth=1;c.beginPath();for(let i=0;i<=W;i+=2){c.moveTo(i*u,0);c.lineTo(i*u,cv.height);}for(let j=0;j<=H;j+=2){c.moveTo(0,j*u);c.lineTo(cv.width,j*u);}c.stroke();
 }
 const pad=(y0,col)=>{c.fillStyle=col.replace('A','0.06');c.fillRect(0,y0*u,cv.width,5*u);c.strokeStyle=col.replace('A','0.3');c.lineWidth=Math.max(2,u*0.08);c.beginPath();c.moveTo(0,(y0?y0:5)*u);c.lineTo(cv.width,(y0?y0:5)*u);c.stroke();
  c.strokeStyle=col.replace('A','0.16');c.lineWidth=Math.max(1,u*0.04);for(let x=0.5;x<W;x+=1.5){c.beginPath();c.moveTo(x*u,(y0+1)*u);c.lineTo((x+0.6)*u,(y0+4)*u);c.stroke();}};
 pad(0,'rgba(255,77,94,A)');pad(H-5,'rgba(77,159,255,A)');
 c.save();c.filter='blur('+Math.round(u*0.25)+'px)';c.fillStyle='rgba(5,8,14,.55)';
 for(const [x,y,w,h,st] of M.walls||[]){const e=(WALL_H[st]||1)*0.45;c.fillRect((x+e*0.5)*u,(y+e*0.7)*u,w*u,h*u);}
 for(const [x,y,w,h] of M.crates||[])c.fillRect((x+0.3)*u,(y+0.4)*u,w*u,h*u);
 for(const [x,y,r] of M.rocks||[]){c.beginPath();c.ellipse((x+0.3)*u,(y+0.4)*u,r*1.05*u,r*0.95*u,0,0,7);c.fill();}
 if(M.bridge){const [dx,dy,dw,dh]=M.bridge.deck;c.fillRect((dx+0.3)*u,(dy+0.6)*u,dw*u,dh*u);}
 c.restore();
 for(const [x,y,r,st] of M.craters||[]){if(st)continue;const g=c.createRadialGradient((x-r*0.2)*u,(y+r*0.2)*u,r*0.1*u,x*u,y*u,r*u);g.addColorStop(0,'#14181f');g.addColorStop(0.7,'#1c212a');g.addColorStop(1,'#2a303b');c.fillStyle=g;c.beginPath();c.arc(x*u,y*u,r*0.8*u,0,7);c.fill();}
 const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=2;return t;
}
// the whole map: one static mesh per material, the bridge deck on its own (it fades when you drive under it), a few spinning pylons
// Exact existing bridge topology shared by legacy and optional environment skins.
function bridgeGeometry(k,glow,G,mats,BRd){
 if(BRd&&BRd.look==='mesa')return mesaGeometry(k,glow,G,mats,BRd);
 let deck=null;
 if(BRd){   // Overpass: deck on supports, tunnels underneath, ramps with rails, lights along the edges
  const [dx,dy,dw,dh]=BRd.deck,dk=kit(),tn=kit();
  let x0=dx;const spans=[];for(const [tx,tw] of BRd.tunnels){spans.push([x0,tx-x0,1]);spans.push([tx,tw,0]);x0=tx+tw;}spans.push([x0,dx+dw-x0,1]);
  for(const [sx,sw,solid] of spans){
   put(solid?dk:tn,B(sw,0.22,dh),'#3d4362',[sx+sw/2,DECK_H-0.11,dy+dh/2]);
   if(solid){put(k,B(sw-0.2,DECK_H-0.22,dh-0.3),'#2b3045',[sx+sw/2,(DECK_H-0.22)/2,dy+dh/2]);
    for(let i=0.6;i<sw-0.3;i+=1.2)sym(s=>put(k,B(0.08,DECK_H-0.25,0.04),'#454b6c',[sx+i,(DECK_H-0.22)/2,dy+dh/2+s*(dh/2-0.14)]));}
   else{sym(s=>put(glow,B(sw,0.05,0.04),'#ffcf4a',[sx+sw/2,DECK_H-0.26,dy+dh/2+s*(dh/2-0.02)]));
    sym(s=>put(glow,B(0.05,0.5,0.05),'#8fd0ff',[sx+(s<0?0.05:sw-0.05),0.25,dy+0.05]));sym(s=>put(glow,B(0.05,0.5,0.05),'#8fd0ff',[sx+(s<0?0.05:sw-0.05),0.25,dy+dh-0.05]));}
  }
  for(let x=dx+0.6;x<dx+dw-0.4;x+=1.2)put(dk,B(0.6,0.012,0.08),'#ffcf4a',[x,DECK_H+0.006,dy+dh/2]);
  sym(s=>{put(dk,B(dw,0.12,0.08),'#7a82ad',[dx+dw/2,DECK_H+0.06,dy+dh/2+s*(dh/2-0.04)]);put(glow,B(dw,0.025,0.02),'#ffcf4a',[dx+dw/2,DECK_H+0.13,dy+dh/2+s*(dh/2-0.04)]);});
  for(const [rx,ry,rw,rh,o] of BRd.ramps){
   const lo=o<0?ry:ry+rh,hi=o<0?ry+rh:ry,pts=[[rx,lo],[rx+rw,lo],[rx+rw,hi],[rx,hi]],pos=[];
   const v=(x,z)=>[x,(z-lo)/(hi-lo)*DECK_H,z];
   const tri=(a,b,c)=>pos.push(...a,...b,...c);
   const A0=[rx,0,lo],B0=[rx+rw,0,lo],C0=[rx+rw,0,hi],D0=[rx,0,hi],C1=v(rx+rw,hi),D1=v(rx,hi);
   // top slope, two sides, back wall (all faces both ways, tiny so the cost is nothing)
   for(const [a,b,c] of [[A0,B0,C1],[A0,C1,D1],[B0,C0,C1],[A0,D1,D0],[D0,D1,C1],[D0,C1,C0]]){tri(a,b,c);tri(a,c,b);}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));put(k,g,'#454b6c');
   sym(s=>{const zx=s<0?rx-0.1:rx+rw+0.1;const rg=new THREE.BufferGeometry(),rp=[];const a=[zx,0,lo],b=[zx,0.25,lo],c=[zx,DECK_H+0.25,hi],d=[zx,DECK_H,hi];
    rp.push(...a,...b,...c,...a,...c,...d,...a,...c,...b,...a,...d,...c);rg.setAttribute('position',new THREE.Float32BufferAttribute(rp,3));put(k,rg,'#8a92bd');});
   for(let i=1;i<5;i++){const z=lo+(hi-lo)*i/5;put(glow,B(rw-0.3,0.02,0.05),'#ffcf4a',[rx+rw/2,i/5*DECK_H+0.02,z],[(o<0?-1:1)*Math.atan2(DECK_H,rh),0,0]);}
  }
  const ds=bake(dk),ts=bake(tn);
  deck={solid:new THREE.Mesh(ds.lit,mats.deck),tun:new THREE.Mesh(ts.lit,mats.tun)};
  G.add(deck.solid,deck.tun);
 }
 return deck;
}
function bridgeVisual(BRd,mats){const k=kit(),glow=kit(),G=new THREE.Group(),deck=bridgeGeometry(k,glow,G,mats,BRd);G.add(meshOf(bake(k),mats),meshOf(bake(glow),mats));return {group:G,deck};}
function buildMap(id,mats,q){
 if(typeof Environment3D!=='undefined'&&Environment3D.active())return Environment3D.buildMap(id,mats,q);
 const Md=MAPS[id]||MAPS.classic,k=kit(),glow=kit(),pulse=kit(),anims=[];
 const G=new THREE.Group();
 // the arena slab: regolith on top, rock sides, trim lights along the edges
 put(k,B(W+0.6,2.2,H+0.6),'#22262f',[W/2,-1.1,H/2]);
 for(const [x0,z0,w,d] of [[W/2,-0.3,W+0.6,0.04],[W/2,H+0.3,W+0.6,0.04]])put(glow,B(w,0.04,d),z0<0?'#ff4d5e':'#4d9fff',[x0,0.02,z0]);
 sym(s=>put(glow,B(0.04,0.04,H+0.6),'#59607a',[W/2+s*(W/2+0.3),0.02,H/2]));
 for(const wl of Md.walls||[])wallKit(k,glow,pulse,anims,wl);
 for(const rk of Md.rocks||[])rockKit(k,glow,rk);
 for(const cr of Md.craters||[])craterKit(k,cr,glow);
 MapArt.scenery(legacyArt(k,glow),id,q!=='low');
 const deck=bridgeGeometry(k,glow,G,mats,Md.bridge);
 const S=bake(k),Gw=bake(glow),Pl=bake(pulse);
 if(S.lit)G.add(new THREE.Mesh(S.lit,mats.lit));if(S.shine)G.add(new THREE.Mesh(S.shine,mats.shine));
 for(const gg of [Gw.lit,Gw.glow])if(gg)G.add(new THREE.Mesh(gg,mats.glow));
 let pulseMesh=null;if(Pl.lit){pulseMesh=new THREE.Mesh(Pl.lit,mats.pulse);G.add(pulseMesh);}
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(W,H),new THREE.MeshLambertMaterial({map:groundTex(Md,q==='low'?20:32,MAPS[id]?id:'classic')}));
 ground.rotation.x=-Math.PI/2;ground.position.set(W/2,0.001,H/2);G.add(ground);
 const spin=[];for(const a of anims){const m=meshOf(bake(a.k),mats);m.position.set(a.p[0],a.p[1],a.p[2]);G.add(m);spin.push({o:m,axis:a.axis,spd:a.spd});}
 return {group:G,deck,spin,ground};
}
// a baked kit as one object (up to three meshes sharing the given materials)
function meshOf(b,mats,ownMats){
 const m=ownMats||mats;
 if(b.meshy)return Meshy3D.mesh(m&&m.ghost?Object.assign({},b.meshy,{ghost:true}):b.meshy);   // an offline pilot's ghost: the same model as a hologram
 const g=new THREE.Group();
 for(const [key,geo] of Object.entries(b))if(key.startsWith('hf_')&&geo){const material=Equipment3D.material(key)||m.lit,mesh=new THREE.Mesh(geo,material);mesh.castShadow=true;mesh.receiveShadow=true;g.add(mesh);}
 if(typeof Equipment3D!=='undefined')Equipment3D.retain(b,g);
 if(b.lit)g.add(new THREE.Mesh(b.lit,m.lit));if(b.shine)g.add(new THREE.Mesh(b.shine,m.shine));if(b.glow)g.add(new THREE.Mesh(b.glow,m.glow));
 return g;
}
function crateGeo(){const k=kit();
 put(k,B(1,1,1),'#7a5530',[0,0.5,0]);
 for(const [w,h,d,x,y,z] of [[1.04,0.08,0.08,0,0.04,0.48],[1.04,0.08,0.08,0,0.96,0.48],[1.04,0.08,0.08,0,0.04,-0.48],[1.04,0.08,0.08,0,0.96,-0.48],[0.08,1,0.08,0.48,0.5,0.48],[0.08,1,0.08,-0.48,0.5,0.48],[0.08,1,0.08,0.48,0.5,-0.48],[0.08,1,0.08,-0.48,0.5,-0.48],[0.08,0.08,1.04,0.48,0.96,0],[0.08,0.08,1.04,-0.48,0.96,0],[0.08,0.08,1.04,0.48,0.04,0],[0.08,0.08,1.04,-0.48,0.04,0]])put(k,B(w,h,d),'#b08a5a',[x,y,z]);
 put(k,B(1.2,0.06,0.06),'#b08a5a',[0,0.5,0.51],[0,0,0.75]);put(k,B(1.2,0.06,0.06),'#b08a5a',[0,0.5,0.51],[0,0,-0.75]);
 return bake(k);}
// Bounded fitting geometry, merged into the existing material buckets; no collision changes.
function fittingKit(f,team,part,context){
 const k=kit(),steel='#91a1b3';
 if(context&&CHASSIS_VISUALS[context.cls]){
  // seats follow the model that is actually drawn: a Meshy hull / turret reports its own measured dimensions
  const o=meshyVisual('chassis',context.cls,context.ct)||CHASSIS_VISUALS[context.cls][visualTier(context.ct)],w=meshyVisual('weapon',context.arch,context.wt)||WEAPON_VISUALS[context.arch]?.[visualTier(context.wt)];
  if(part==='body'){
   const fp=o.fit||FAM_FIT[context.cls+':'+visualTier(context.ct)]||[-.13,o.h+.22,o.trackZ-.02];if(f.hull==='plates')sym(s=>put(k,B(.85,.08,.14),steel,[fp[0],fp[1],s*fp[2]]));
   if(f.hull==='light')for(const x of [-.55,-.30,-.05])put(k,B(.07,.025,.45),team,[x,o.deck+.045,0],null,null,'glow');
   if(f.mobility==='sprint')sym(s=>put(k,B(.55,.07,.12),team,[-.82,o.h*.65,s*o.trackZ],null,null,'glow'));
   if(f.mobility==='stable')sym(s=>{for(const x of [-.65,.65])put(k,CY(.14,.14,.035,10),steel,[x,o.h*.5,s*(o.trackZ+o.trackW/2+.075)],[Math.PI/2,0,0],null,'shine');});
  }else if(w){
   if(f.mount==='hardened')sym(s=>put(k,B(.34,.16,.07),steel,[.27,.21,s*(w.width+.11)],null,null,'shine'));
   if(f.mount==='firing')for(const x of [.60,.82,1.04])put(k,B(.05,.09,.35),steel,[x,w.y+.19,0],null,null,'shine');
  }else if(context.arch==='moon'){
   if(f.mount==='hardened')sym(s=>put(k,B(.32,.13,.055),steel,[-.17,.24,s*.45],null,null,'shine'));
   if(f.mount==='firing')for(const x of [-.54,-.37,-.20])sym(s=>put(k,B(.05,.04,.055),steel,[x,.87,s*.18],null,null,'shine'));
  }else return fittingKit(f,team,part);
  return {k,anims:[],meta:{}};
 }

 if(part==='body'){
  if(f.hull==='plates')sym(z=>put(k,B(1.15,.16,.18),steel,[-.1,.55,z*.5]));
  if(f.hull==='light')for(const x of [-.6,-.3,0])put(k,B(.07,.035,.6),team,[x,.56,0],[0,-.3,0],null,'glow');
  if(f.mobility==='sprint')sym(z=>put(k,B(.65,.08,.14),team,[-.85,.38,z*.67],null,null,'glow'));
  if(f.mobility==='stable')sym(z=>{for(const x of [-.65,.65])put(k,CY(.16,.16,.1,8),steel,[x,.24,z*.83],[Math.PI/2,0,0]);});
 }else{
  if(f.mount==='hardened')put(k,B(.4,.22,.65),steel,[.4,.18,0]);
  if(f.mount==='firing')for(const x of [.4,.65,.9])put(k,B(.07,.3,.62),steel,[x,.2,0]);
 }
 return {k,anims:[],meta:{}};
}
// ---- Hull Plating (RESOURCE_ECONOMY.md §6.1; rebuilt in Session 6B-V1). Looks only: nothing here reads or changes PLATE's
// numbers (js/rules.js), a hitbox, a size, a socket (ty, cores, team) or a muzzle point.
// The four slots (FRONT, LEFT, RIGHT on the hull; TURRET cheeks on the weapon) are real armour: thin sheets draped on the
// surface of the model they are on (the hull or weapon actually drawn: the Meshy mesh, or the code-built fallback). The surface
// under every slot is measured (plField: the model's outermost surface along the slot's normal) and the sheet follows it point
// by point (plDrape, plSides), so a plate bends over a glacis, lies on a fender and curves on a turret instead of standing on
// the tank as a box. On a Meshy tank the plates are drawn by the tank's own shader program (Meshy3D.mesh on a small mesh with its
// own base / normal / roughness-metal / glow maps: the PLATE atlas below, generated once, one tile per look): the same PBR
// light, studio reflections and tone as the hull beside them, and no new shader program in any renderer. One mesh per part
// (body, mount) on HIGH and LOW. A look (a mineral tier today, a plate finish later) is DATA: a row of PLATE_LOOK painted into
// an atlas tile and picked per plate by its UVs (M3.plates.relook rewrites them in place: no new geometry); its glow strength
// and pulse ride in the per-part table of the mesh (the Meshy part texture), so trim and glow change per plate.
// On the code-built fallback tank the same sheets are vertex-coloured kit buckets, like the tank they are on.
const PLATE_LOOK=[null,
 {n:'Ferrite',base:'#a8683e',dark:'#3a2018',trim:'#8f979f',glow:null,ro:.86,me:.2,th:.026,gb:0,gk:0},
 {n:'Ilmenite',base:'#171b24',dark:'#0b0d13',trim:'#7f9cc4',glow:null,ro:.42,me:.85,th:.022,gb:0,gk:0},
 {n:'Armalcolite',base:'#5b6d84',dark:'#39465a',trim:'#a3b6ce',glow:'#57d2ea',ro:.5,me:.72,th:.022,gb:.55,gk:0},
 {n:'Tranquillityite',base:'#2a1d1d',dark:'#0f0a0a',trim:'#96604c',glow:'#ff7a3d',ro:.42,me:.85,th:.022,gb:.4,gk:0},
 {n:'Selenite',base:'#cfc8ea',dark:'#6a629c',trim:'#f4f0ff',glow:'#d9c8ff',ro:.06,me:.55,th:.02,gb:.7,gk:0},
 {n:'Moonheart',base:'#0c0f17',dark:'#04050a',trim:'#8496b8',glow:'#a8e4ff',ro:.1,me:.6,th:.024,gb:-.05,gk:1}];
// the atlas: 4 x 4 tiles. 0-5 the six minerals, 6 / 7 the Selenite / Moonheart set faces; 8-15 the same eight drawn for a long
// strip (a fender cap). G, C, F: the gutter, chamfer and frame shares of a tile's border; PANEL / STRIP: how many times longer
// than tall the inside of a tile is drawn for.
const PL={cols:4,rows:4,G:.02,C:.07,F:.15,PANEL:2,STRIP:5,size:0,maps:null,done:new Set(),jobs:new Map(),dirty:false,warm:false,fits:new WeakMap(),geo:new Map(),ptex:new Map(),seat:new Map(),SEAT_MS:620};
const plRGBs=new Map(),plRGB=h=>{let c=plRGBs.get(h);if(!c){const n=parseInt(h.slice(1),16);plRGBs.set(h,c=[n>>16,(n>>8)&255,n&255]);}return c;};   // read only: a texel is painted from these 65,000 times a tile
const plHash=(x,y)=>{let n=Math.imul(x|0,374761393)^Math.imul(y|0,668265263);n=Math.imul(n^n>>>13,1274126177);return ((n^n>>>16)>>>0)/4294967296;};
const plNoise=(x,y)=>{const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);return (plHash(xi,yi)*(1-u)+plHash(xi+1,yi)*u)*(1-v)+(plHash(xi,yi+1)*(1-u)+plHash(xi+1,yi+1)*u)*v;};
const plFbm=(x,y)=>plNoise(x,y)*.5+plNoise(x*2.03+7.1,y*2.03+3.7)*.3+plNoise(x*4.1+13.3,y*4.1+5.9)*.2;
const plSs=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const PX=new Float32Array(8);
// one texel of a look: [height, r, g, b (sRGB 0-255), glow, roughness, metalness, occlusion]. s, t: 0..1 across the tile; dz: the
// tile's design (PL.PANEL or PL.STRIP). The border keeps its world width on every plate; the inside is drawn in X, Y: units of
// half the inside's height, X across (|X| up to dz), Y up (|Y| up to 1). A plate shorter than the design shows the middle of
// the inside, so what must always be seen sits within |X| < 1.
function plTexel(tier,set,s,t,dz){
 dz=dz||PL.PANEL;const L=PLATE_LOOK[tier],e=Math.min(s,1-s,t,1-t),c0=PL.G,c1=PL.G+PL.C,c2=c1+PL.F,B=plRGB(L.base),D=plRGB(L.dark),T=plRGB(L.trim),W=L.glow?plRGB(L.glow):T,strip=dz>3;
 const X=(s-.5)/(.5-c2)*dz,Y=(t-.5)/(.5-c2),fe=(e-c1)/PL.F,inF=e>=c1&&e<c2,inI=e>=c2,mix=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k];
 // even-grained coordinates for the grain, also across the border (which is about a third of a unit wide)
 const wq=(q,d)=>q<c2?q/c2*.4:q>1-c2?.4+2*d+(q-(1-c2))/c2*.4:.4+(q-c2)/(1-2*c2)*2*d,wx=wq(s,dz),wy=wq(t,1);
 let h=.5,col=B,em=0,ro=L.ro,me=L.me,ao=1;
 const lip=inF?plSs(0,.3,fe)*(1-plSs(.7,1,fe)):0;
 // corner bolts sit in the frame's corner cells (never stretched)
 const cb=c1+PL.F*.5,bd=Math.hypot(Math.min(s,1-s)-cb,Math.min(t,1-t)-cb);
 if(tier===1){   // Ferrite: a rolled iron plate gone to rust: the mill's grain along the plate, rust that has run down it in streaks, dark scale in patches, an orange bloom here and there, bare steel on the worn lip, a row of rivets along each long edge
  const grain=plNoise(wx*3+1,wy*70+3)*.5+plNoise(wx*7+9,wy*130+1)*.5,run=plFbm(wx*10+2,wy*.9+5)*.65+plNoise(wx*23+4,wy*2.2+1)*.35,patch=plFbm(wx*1.3+3,wy*1.3+1),n3=plNoise(wx*17,wy*17),n4=plNoise(wx*31+4,wy*31+9);
  const k1=plSs(.46,.68,run)*(.55+.45*plSs(.3,.7,patch)),bloom=plSs(.66,.86,run)*plSs(.5,.75,patch),scale=plSs(.58,.8,1-patch);
  col=mix([66,41,33],[88,53,40],grain);col=mix(col,[116,64,40],plSs(.35,.75,plFbm(wx*2.6+8,wy*2.6+2))*.55);col=mix(col,[152,78,36],k1*.7);col=mix(col,[40,24,20],scale*.5*(1-k1));col=mix(col,[204,116,50],bloom*.6);col=mix(col,B,.12);
  const pit=plSs(.74,.88,n3)*plSs(.4,.62,n4);col=mix(col,[26,15,12],pit*.7);h=.5+(grain-.5)*.04+k1*.03-pit*.15;ro=.78+.18*run;me=.3-.22*k1;
  if(inF){const wear=plSs(.5,.82,plFbm(wx*2.3+3,wy*2.3+8))*lip;h+=.07*lip;ao-=.1*(1-plSs(0,.25,fe));col=mix(col,T,wear*.7);me=me+(.9-me)*wear;ro=ro+(.4-ro)*wear;
   // rivets: a row along the top and the bottom of the frame, one unit apart, and one each side of the middle on the ends
   const tb=Math.min(t,1-t)<Math.min(s,1-s),al=tb?X:Y,inR=tb?s>=c2&&s<=1-c2:t>=c2&&t<=1-c2,rd=Math.hypot(al-Math.round(al-.5)-.5,(e-cb)/c2*.4);
   if(inR&&rd<.1){if(rd<.065){const k=1-plSs(.035,.065,rd);h=Math.max(h,.5+.34*k);col=mix(col,[92,80,76],k);ro=ro+(.5-ro)*k;me=me+(.85-me)*k;}else ao-=.3*(1-plSs(.065,.1,rd));}}
  if(bd<.062){const k=1-plSs(.034,.062,bd);h=Math.max(h,.5+.4*k);col=mix(col,[72,62,60],k);ro=ro+(.46-ro)*k;me=me+(.9-me)*k;}else if(bd<.09)ao-=.35*(1-plSs(.062,.09,bd));
 }else if(tier===2){   // Ilmenite: graphite-black machined plate, a pressed panel, satin steel-blue edges
  const nb=plFbm(wx*9,wy*9),nf=plNoise(wx*60,wy*60);
  col=mix(D,[40,45,56],.4+.5*nb+.1*nf);ro=.5+.14*nb;me=.7;
  if(inI){const k=plSs(0,.16,1-Math.max(Math.abs(X)/dz,Math.abs(Y)));h=.5+.2*k;col=mix(col,[40,48,62],(1-k)*.5);}
  if(inF){h=.5+.14*lip;const ln=1-Math.min(1,Math.abs(fe-.14)/.14);if(ln>0){col=mix(col,T,.7*ln);ro=.28;}}
  if(bd<.03){const k=1-plSs(.018,.03,bd);h=Math.max(h,.5+.26*k);col=mix(col,T,.5*k);}
 }else if(tier===3){   // Armalcolite: grey-blue alloy panels; only the seam that frames each panel runs cyan
  const n1=plFbm(wx*3+2,wy*3+9),nf=plNoise(wx*50,wy*50);
  col=mix(D,B,.3+.6*n1+.08*(nf-.5));col=mix(col,[92,100,112],.25);ro=.46+.12*n1;
  if(inI){const fc=1-Math.max(Math.abs(X)/dz,Math.abs(Y)),k=plSs(0,.14,fc);h=.5+.14*k;col=mix(col,T,.16*plSs(-.4,.8,-Y));
   const gx=Math.abs(Math.abs(X)-Math.min(dz*.5,.62)),ln=(1-plSs(.02,.05,gx))*plSs(.2,.3,fc);h-=.12*ln;col=mix(col,D,.6*ln);}
  if(inF){const sm=1-Math.min(1,Math.abs(fe-.5)/.17);h=.5+.1*plSs(.7,1,fe)+.06*plSs(.3,0,fe)-.16*Math.max(0,sm);if(sm>0){const k=plSs(0,.7,sm);col=mix(col,W,k);em=.7*k;ro=.3;me=.15;}}
 }else if(tier===4){   // Tranquillityite: near-black plate, one thin red-orange inlay in a black bezel
  const n1=plFbm(wx*3+5,wy*3+2);
  col=mix(D,[34,24,26],.1+.6*n1);col=mix(col,[40,14,12],.25*plSs(.5,.9,plFbm(wx*7,wy*7)));ro=.36+.14*n1;
  if(inI){const bh=strip?.3:.115,bl=strip?dz*.62:Math.max(1.3,dz*.72),d=Math.max(Math.abs(X)-bl,Math.abs(Y)-bh),bz=strip?.2:.1;
   if(d<0){const k=plSs(0,bh*.9,-d);col=mix([255,62,10],[255,118,44],k*.6);em=.75+.25*k;h=.4;ro=.3;me=.1;}
   else if(d<bz){const k=1-d/bz;col=mix(col,[8,5,5],k);h=.5+.2*k;ao-=.25*k;}}
  if(inF){h=.5+.12*lip;const ln=1-Math.min(1,Math.abs(fe-.5)/.1);if(ln>0)col=mix(col,T,.7*ln);}
  if(bd<.028){const k=1-plSs(.016,.028,bd);h=Math.max(h,.5+.26*k);col=mix(col,T,.8*k);}
 }else if(tier===5){   // Selenite: silver-lilac moon glass cut in broad facets: every facet its own silver, a few deep ones for depth, a hairline of light on every cut, each tilted its own way so the studio lights run across them; a white rim of light inside a polished silver frame
  const K=strip?1.1:1.25,px=wx*K,py=wy*K;let d1=9,d2=9,id=0,cx=0,cy=0;
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const gx=Math.floor(px)+i,gy=Math.floor(py)+j,qx=gx+.15+.7*plHash(gx*3+1,gy*7+2),qy=gy+.15+.7*plHash(gx*5+9,gy*3+4),d=Math.hypot(px-qx,py-qy);if(d<d1){d2=d1;d1=d;id=gx*31+gy*57;cx=qx;cy=qy;}else if(d<d2)d2=d;}
  const ed=1-plSs(0,.045,d2-d1),tx=plHash(id,3)-.5,ty=plHash(id,8)-.5,tone=plHash(id,5),deep=1-plSs(.14,.24,tone);
  col=mix([150,146,192],[226,221,244],plSs(.2,1,tone));col=mix(col,[96,88,152],deep*.85);col=mix(col,[252,249,255],ed*.6);h=.5+((px-cx)*tx+(py-cy)*ty)*.62-ed*.03-deep*.05;ro=.04+.06*tone;me=.62-.25*deep;em=ed*.1;
  if(inI){const fc=1-Math.max(Math.abs(X)/dz,Math.abs(Y)),rim=1-plSs(0,strip?.24:.16,fc);if(rim>0){col=mix(col,[250,246,255],rim*.9);em=Math.max(em,rim*(set?1:.75));}}
  if(inF){col=mix([128,128,146],[216,216,230],lip);h=.5+.2*lip;ro=.16;me=.95;em=0;if(set){const ln=1-Math.min(1,Math.abs(fe-.45)/.16);if(ln>0){em=.9*ln;col=mix(col,mix(W,[255,255,255],.5),ln);}}}
 }else{   // Moonheart: obsidian; one blue-white core (a white heart, an icy edge) in a dark bezel with a tight icy fringe. No other light on the plate: at range it is a point of white light on black glass, never a bar of blue (blue is the pilot team's colour)
  const rp=plFbm(wx*1.6+1,wy*1.6+7),fl=plNoise(wx*.9+4,wy*3.1+2),ax=Math.abs(X),ay=Math.abs(Y),cwd=strip?1.05:.7,chh=strip?.46:.36,dm=ax/cwd+ay/chh;   // dm: a lozenge about the centre
  col=mix(D,B,.4+.9*rp);col=mix(col,[30,36,56],.35*plSs(.55,.8,fl));h=.5+.04*rp+.03*(fl-.5);ro=.06+.1*rp;
  if(inI){
   if(dm<1){const k=dm;col=mix([255,255,255],[150,206,255],plSs(.15,.95,k));em=1-.35*k*k;h=.5+.14*(1-k);ro=.08;me=0;}
   else if(dm<1.22){const k=1-Math.abs(dm-1.11)/.11;col=mix(col,[20,30,52],.9);h=.5+.28*k;ao-=.2*(1-k);me=.92;ro=.2;}
   else{const g=Math.pow(Math.max(0,1-(dm-1.22)/.55),2)*.4;if(g>.01){col=mix(col,[150,200,255],Math.min(1,g*1.4));em=g;}}}
  if(inF){h=.5+.14*lip;const ln=1-Math.min(1,Math.abs(fe-.5)/(set?.09:.16));if(ln>0){if(set){em=.5*ln;col=mix(col,[214,236,255],.9*ln);}else col=mix(col,T,.5*ln);}}
 }
 if((tier===3||tier===5||tier===6)&&bd<.05){if(bd<.03){const k=1-plSs(.016,.03,bd);h=Math.max(h,.5+.3*k);col=mix(col,tier===5?[150,150,170]:T,.8*k);em*=1-k;ro=ro+(.3-ro)*k;me=me+(.9-me)*k;}else ao-=.3*(1-plSs(.03,.05,bd));}   // a bolt in each corner: every plate is bolted on
 if(e<c0){col=mix(col,[6,6,8],.8);em=0;h=.08;ao=.7;}
 else if(e<c1){const k=(e-c0)/PL.C,w=plNoise(wx*5+1,wy*5+7);h=Math.min(h,.1+.4*k);   // the chamfer: worn toward its crest
  if(tier===1){const chip=plSs(.52,.8,plFbm(wx*1.9+3,wy*1.9+8))*plSs(.2,.9,k);col=mix(col,T,chip*.6);me=me+(.9-me)*chip;ro=ro+(.42-ro)*chip;}
  else if(tier===5){col=mix([120,118,140],[214,212,230],k);ro=.18;me=.95;em=0;}
  else{col=mix(col,T,(tier===2?.6:tier===3?.5:.38)*(1-Math.abs(k-.62)/.62)*(.65+.35*w));if(tier===3)em=0;if(tier===6||tier===4)em*=k;}
  ao-=.18*(1-k);}
 PX[0]=h;PX[1]=col[0];PX[2]=col[1];PX[3]=col[2];PX[4]=Math.max(0,Math.min(1,em));PX[5]=Math.max(.04,Math.min(1,ro));PX[6]=Math.max(0,Math.min(1,me));PX[7]=Math.max(0,Math.min(1,ao));return PX;
}
// the atlas: four maps in the layout the Meshy shader reads (base sRGB; tangent normal; occlusion / roughness / metalness; mask
// with the glow in green). Tiles are painted the first time a look is used. 256 px a tile on a computer, 128 on a touch device.
const plTile=i=>[(i%PL.cols)/PL.cols,Math.floor(i/PL.cols)/PL.rows,1/PL.cols,1/PL.rows];
const plLookTile=(tier,set)=>set&&tier>=5?tier+1:tier-1;   // 0-5 the six minerals, 6 / 7 the Selenite / Moonheart set faces (+8: the strip drawing)
function plAtlas(){
 if(PL.maps)return PL.maps;
 const T=PL.size=typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches?128:256,w=T*PL.cols,h=T*PL.rows,mk=(srgb,fill)=>{const a=new Uint8Array(w*h*4);for(let i=0;i<a.length;i+=4){a[i]=fill[0];a[i+1]=fill[1];a[i+2]=fill[2];a[i+3]=255;}
  const tx=new THREE.DataTexture(a,w,h,THREE.RGBAFormat,THREE.UnsignedByteType);tx.colorSpace=srgb?THREE.SRGBColorSpace:'';tx.wrapS=tx.wrapT=THREE.ClampToEdgeWrapping;tx.minFilter=THREE.LinearMipmapLinearFilter;tx.magFilter=THREE.LinearFilter;tx.generateMipmaps=true;tx.anisotropy=4;tx.flipY=false;tx.userData={meshy:true,plate:true};tx.needsUpdate=true;return tx;};
 PL.maps={base:mk(true,[40,44,52]),normal:mk(false,[128,128,255]),orm:mk(false,[255,128,128]),mask:mk(false,[0,0,0])};return PL.maps;
}
// A tile costs tens of milliseconds to paint (measured Dec 5, 2026, reviewer 2's blocker: 35-120 ms a 256 px tile on a computer,
// about the same for a 128 px tile on a phone four times slower), and a match of mixed tiers can need a dozen at its first
// frame. So a tile is painted in rows: plWarm paints every tile a few rows at a time while the page is idle after the 3D
// renderer is up, and plPaint finishes on the spot whatever a tank needs sooner. The picture is the same either way.
function plRows(tile,stop){   // paints the tile's remaining rows; stop(): give up for now (false: not finished)
 if(PL.done.has(tile))return true;
 const M=plAtlas(),T=PL.size,W=T*PL.cols,look=tile%8,dz=tile>=8?PL.STRIP:PL.PANEL,tier=look<6?look+1:look-1,set=look>=6,ox=(tile%PL.cols)*T,oy=Math.floor(tile/PL.cols)*T,b=M.base.image.data,n=M.normal.image.data,o=M.orm.image.data,k=M.mask.image.data;
 let J=PL.jobs.get(tile);if(!J)PL.jobs.set(tile,J={H:new Float32Array(T*T),j:0});const H=J.H;
 for(;J.j<T;J.j++){if(stop&&stop())return false;const j=J.j;for(let i=0;i<T;i++){const p=plTexel(tier,set,(i+.5)/T,(j+.5)/T,dz),q=((oy+j)*W+ox+i)*4;H[j*T+i]=p[0];b[q]=p[1];b[q+1]=p[2];b[q+2]=p[3];o[q]=p[7]*255;o[q+1]=p[5]*255;o[q+2]=p[6]*255;k[q]=0;k[q+1]=p[4]*255;k[q+2]=0;}}
 const S=T/128*2.6;   // relief strength, the same slope at either tile size
 for(let j=0;j<T;j++)for(let i=0;i<T;i++){const i0=Math.max(0,i-1),i1=Math.min(T-1,i+1),j0=Math.max(0,j-1),j1=Math.min(T-1,j+1),dx=(H[j*T+i1]-H[j*T+i0])*S,dy=(H[j1*T+i]-H[j0*T+i])*S,l=Math.hypot(dx,dy,1),q=((oy+j)*W+ox+i)*4;
  n[q]=(-dx/l*.5+.5)*255;n[q+1]=(dy/l*.5+.5)*255;n[q+2]=(1/l*.5+.5)*255;}   // green is flipped back by the material's normalScale (1,-1), as on every Meshy map
 PL.jobs.delete(tile);PL.done.add(tile);PL.dirty=true;return true;
}
function plPaint(tile){plRows(tile);if(PL.dirty){PL.dirty=false;for(const tx of Object.values(PL.maps))tx.needsUpdate=true;}}   // a tile painted ahead reaches the GPU the first time any tile is asked for after it
function plWarm(){
 if(PL.warm||typeof THREE==='undefined'||typeof window==='undefined'||window.LUNAR_NO_PLWARM||typeof performance==='undefined')return;PL.warm=true;
 let tile=0;const idle=typeof requestIdleCallback==='function',next=()=>{if(idle)requestIdleCallback(step,{timeout:400});else setTimeout(step,40);},
  step=dl=>{const t0=performance.now(),lim=dl&&dl.timeRemaining?Math.max(1.5,Math.min(8,dl.timeRemaining())):3,stop=()=>performance.now()-t0>lim;   // a busy page (a match) still gets 1.5 ms now and then
   while(tile<PL.cols*PL.rows&&plRows(tile,stop))tile++;if(tile<PL.cols*PL.rows)next();};
 next();
}
if(typeof window!=='undefined'&&window.addEventListener){let tries=0;const poll=()=>{if(PL.warm||++tries>60)return;if(typeof R3!=='undefined'&&R3.ready&&typeof THREE!=='undefined')plWarm();else setTimeout(poll,1500);};window.addEventListener('load',()=>setTimeout(poll,1500),{once:true});}
// ---- the surface under a slot ----
// every triangle of the model the plates seat on (never its glow shells)
function plSoup(b){const out=[];if(!b)return out;
 if(b.meshy){const g=b.meshy.asset.geometry;out.push({p:g.attributes.position.array,ix:g.index?g.index.array:null});return out;}
 for(const [key,g] of Object.entries(b)){if(!g||!g.attributes||!g.attributes.position||key==='glow'||key.endsWith('_energy')||key.endsWith('_lunar')||key.endsWith('_glass'))continue;out.push({p:g.attributes.position.array,ix:g.index?g.index.array:null});}return out;}
// the outermost surface along N over the rectangle [u0,u1] x [v0,v1] of the frame (O; U, V, N): f(u, v) -> distance along N, or
// -Infinity where the model is not under that point. Triangles are binned once, so a sample tests a handful of them.
function plField(soup,O,U,V,N,u0,u1,v0,v1){
 const G=18,su=G/(u1-u0),sv=G/(v1-v0),cells=[],tri=[];for(let i=0;i<G*G;i++)cells.push([]);
 const q=new Float64Array(9);
 for(const S of soup){const p=S.p,ix=S.ix,n=ix?ix.length:p.length/3;
  for(let i=0;i<n;i+=3){let a0=1e9,a1=-1e9,b0=1e9,b1=-1e9;
   for(let k=0;k<3;k++){const v=(ix?ix[i+k]:i+k)*3,x=p[v]-O[0],y=p[v+1]-O[1],z=p[v+2]-O[2],u=x*U[0]+y*U[1]+z*U[2],w=x*V[0]+y*V[1]+z*V[2];q[k*3]=u;q[k*3+1]=w;q[k*3+2]=x*N[0]+y*N[1]+z*N[2];if(u<a0)a0=u;if(u>a1)a1=u;if(w<b0)b0=w;if(w>b1)b1=w;}
   if(a1<u0||a0>u1||b1<v0||b0>v1)continue;
   const den=(q[4]-q[7])*(q[0]-q[6])+(q[6]-q[3])*(q[1]-q[7]);if(Math.abs(den)<1e-12)continue;
   const t=tri.length/9;for(let k=0;k<9;k++)tri.push(q[k]);
   const i0=Math.max(0,Math.floor((a0-u0)*su)),i1=Math.min(G-1,Math.floor((a1-u0)*su)),j0=Math.max(0,Math.floor((b0-v0)*sv)),j1=Math.min(G-1,Math.floor((b1-v0)*sv));
   for(let j=j0;j<=j1;j++)for(let c=i0;c<=i1;c++)cells[j*G+c].push(t);}}
 return (u,v)=>{if(u<u0||u>=u1||v<v0||v>=v1)return -Infinity;const L=cells[Math.floor((v-v0)*sv)*G+Math.floor((u-u0)*su)];let best=-Infinity;
  for(let n=0;n<L.length;n++){const o=L[n]*9,x0=tri[o],y0=tri[o+1],x1=tri[o+3],y1=tri[o+4],x2=tri[o+6],y2=tri[o+7],den=(y1-y2)*(x0-x2)+(x2-x1)*(y0-y2),l0=((y1-y2)*(u-x2)+(x2-x1)*(v-y2))/den,l1=((y2-y0)*(u-x2)+(x0-x2)*(v-y2))/den,l2=1-l0-l1;
   if(l0<-1e-6||l1<-1e-6||l2<-1e-6)continue;const d=l0*tri[o+2]+l1*tri[o+5]+l2*tri[o+8];if(d>best)best=d;}
  return best;};
}
// ---- a plate is a thin sheet draped on the model's own surface ----
// (critic round 1: the first build seated rows of thick bevelled tiles and read as crates standing on the tank). A slot is now
// one continuous sheet about 2 cm thick: the surface under it is measured on a fine grid, the largest clean rectangle of it is
// kept (on the model, off its steep faces and its small raised details, mirrored where the slot is a pair), and the sheet
// follows that surface point by point: it bends over a crease, curves on a dome and stops short of every edge. The sheet is cut
// into two or three large segments along seams; a segment is one tile of the atlas (its border nine-sliced, so the frame keeps
// its width on any plate, and its inside cropped, never squeezed).
const plClamp=(x,a,b)=>x<a?a:x>b?b:x,plLerp=(a,b,k)=>a+(b-a)*k;
const plCross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],plUnit=a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l];};
const plMedian=a=>{const b=a.slice().sort((x,y)=>x-y);return b.length?b[b.length>>1]:0;};
// the model's outermost point along N from O (the last-resort plates of a model too small to fit stay inside it)
function plTop(soup,O,N){let m=-1e9;for(const S of soup){const p=S.p;for(let i=0;i<p.length;i+=3){const d=(p[i]-O[0])*N[0]+(p[i+1]-O[1])*N[1]+(p[i+2]-O[2])*N[2];if(d>m)m=d;}}return m;}
// heights of a face on a grid: (na+1) x (nb+1) points of the rectangle R = {a0,a1,b0,b1,na,nb}; map(a, b) -> [u, v] in the frame
// (O; U, V, N). -Infinity where the model is not under the point.
function plHeights(soup,fr,R,map){
 let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;for(const [a,b] of [[R.a0,R.b0],[R.a1,R.b0],[R.a0,R.b1],[R.a1,R.b1]]){const q=map(a,b);u0=Math.min(u0,q[0]);u1=Math.max(u1,q[0]);v0=Math.min(v0,q[1]);v1=Math.max(v1,q[1]);}
 const F=plField(soup,fr.O,fr.U,fr.V,fr.N,u0-.03,u1+.03,v0-.03,v1+.03),w=R.na+1,H=new Float32Array(w*(R.nb+1));
 for(let j=0;j<=R.nb;j++)for(let i=0;i<=R.na;i++){const q=map(R.a0+(R.a1-R.a0)*i/R.na,R.b0+(R.b1-R.b0)*j/R.nb);H[j*w+i]=F(q[0],q[1]);}
 return H;
}
function plBlur(H,ok,w,h){const o=new Float32Array(H.length);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){const k=j*w+i;if(!ok[k]){o[k]=H[k];continue;}let s=0,n=0;
  for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){const x=i+di,y=j+dj;if(x<0||y<0||x>=w||y>=h)continue;const q=y*w+x;if(ok[q]){const wt=(di?1:2)*(dj?1:2);s+=H[q]*wt;n+=wt;}}o[k]=s/n;}
 return o;}
// which cells of a height grid a sheet may lie on: all four corners on the model between floor and lim, within `bump` of the
// smoothed surface (a lamp, a hatch or a step is not plated over) and no steeper than `grad`
function plCells(H,R,o,bump,grad,gradB){gradB=gradB||grad;
 const w=R.na+1,h=R.nb+1,da=(R.a1-R.a0)/R.na,db=(R.b1-R.b0)/R.nb,ok=new Uint8Array(w*h);for(let k=0;k<w*h;k++)ok[k]=H[k]>o.floor&&H[k]<o.lim?1:0;
 const S=plBlur(plBlur(H,ok,w,h),ok,w,h),cell=new Uint8Array(R.na*R.nb);
 for(let j=0;j<R.nb;j++)for(let i=0;i<R.na;i++){const k=j*w+i;
  cell[j*R.na+i]=ok[k]&&ok[k+1]&&ok[k+w]&&ok[k+w+1]&&Math.abs(H[k]-S[k])<bump&&Math.abs(H[k+1]-S[k+1])<bump&&Math.abs(H[k+w]-S[k+w])<bump&&Math.abs(H[k+w+1]-S[k+w+1])<bump
   &&Math.abs(H[k+1]-H[k])<grad*da&&Math.abs(H[k+w+1]-H[k+w])<grad*da&&Math.abs(H[k+w]-H[k])<gradB*db&&Math.abs(H[k+w+1]-H[k+1])<gradB*db?1:0;}
 // the draped height: the surface, its small hollows bridged, never below it
 const D0=new Float32Array(w*h);for(let k=0;k<w*h;k++)D0[k]=ok[k]?Math.max(H[k],S[k]):H[k];const D=plBlur(D0,ok,w,h);for(let k=0;k<w*h;k++)if(ok[k])D[k]=Math.max(D[k],H[k]-.003);
 return {cell,D};
}
// the largest rectangle of 1-cells, at least minA x minB and at most maxA x maxB cells: {i0,i1,j0,j1} (cells i0..i1-1), or null.
// sym: mirrored about the middle column. at [i, j]: a rectangle holding that cell is preferred (the socket).
function plRect(cell,na,nb,o){
 let best=null,bs=0;const hg=new Int32Array(na),minA=o.minA||1,minB=o.minB||1,maxA=o.maxA||na,maxB=o.maxB||nb;
 for(let j=0;j<nb;j++){for(let i=0;i<na;i++)hg[i]=cell[j*na+i]?hg[i]+1:0;
  for(let i=0;i<na;i++){let m=1e9;for(let k=i;k<na&&hg[k]&&k-i<maxA;k++){m=Math.min(m,hg[k]);const wd=k-i+1,ht=Math.min(m,maxB);if(wd<minA||ht<minB||o.sym&&i!==na-1-k)continue;
   let sc=wd*ht;if(o.at&&o.at[0]>=i&&o.at[0]<=k&&o.at[1]>j-ht&&o.at[1]<=j)sc*=1.4;if(sc>bs){bs=sc;best={i0:i,i1:k+1,j0:j-ht+1,j1:j+1};}}}}
 return best;
}
const plBil=(D,w,h,fa,fb)=>{const i=plClamp(Math.floor(fa),0,w-2),j=plClamp(Math.floor(fb),0,h-2),x=plClamp(fa-i,0,1),y=plClamp(fb-j,0,1),k=j*w+i;return (D[k]*(1-x)+D[k+1]*x)*(1-y)+(D[k+w]*(1-x)+D[k+w+1]*x)*y;};
// sheets over one or two (a mirrored pair) faces sharing the grid R: the same rectangle on each, each on its own surface.
// frs: frames; map as in plHeights. Returns [{P, A0, A1, B0, B1, ref}] or null when no rectangle is large enough.
function plDrape(soup,frs,R,map,o){
 const Hs=frs.map(fr=>plHeights(soup,fr,R,map)),w=R.na+1,h=R.nb+1,da=(R.a1-R.a0)/R.na,db=(R.b1-R.b0)/R.nb;
 for(const [bump,grad] of [[o.bump,o.grad],[o.bump*2.6,o.grad*1.7]]){   // strict first; then over small details too, rather than no plate
  const G=Hs.map(H=>plCells(H,R,o,bump,grad,o.gradB?grad*o.gradB/o.grad:0)),cell=G[0].cell.slice();for(let g=1;g<G.length;g++)for(let k=0;k<cell.length;k++)cell[k]&=G[g].cell[k];
  if(o.sym)for(let j=0;j<R.nb;j++)for(let i=0;i<R.na>>1;i++){const a=j*R.na+i,b=j*R.na+R.na-1-i,g=cell[a]&cell[b];cell[a]=cell[b]=g;}
  const r=plRect(cell,R.na,R.nb,o);if(!r)continue;
  const A0=o.edge0&&r.i0===0?R.a0:R.a0+r.i0*da+da*.3,A1=R.a0+r.i1*da-da*.3,B0=R.b0+r.j0*db+db*.3,B1=R.b0+r.j1*db-db*.3;
  return frs.map((fr,g)=>{const D=G[g].D,O=fr.O,U=fr.U,V=fr.V,N=fr.N;
   return {A0,A1,B0,B1,ref:N,relaxed:bump!==o.bump,P(a,b){a=plClamp(a,A0,A1);b=plClamp(b,B0,B1);const q=map(a,b),d=plBil(D,w,h,(a-R.a0)/da,(b-R.b0)/db);return [O[0]+U[0]*q[0]+V[0]*q[1]+N[0]*d,O[1]+U[1]*q[0]+V[1]*q[1]+N[1]*d,O[2]+U[2]*q[0]+V[2]*q[1]+N[2]*d];}};});
 }
 return null;
}
// a flat sheet on a socket: the last resort of a model too small or too broken to measure
const plFlat=(c,eu,ev,n,a,b)=>({A0:-a,A1:a,B0:-b,B1:b,ref:n,flat:1,P(x,y){x=plClamp(x,-a,a);y=plClamp(y,-b,b);return [c[0]+eu[0]*x+ev[0]*y,c[1]+eu[1]*x+ev[1]*y,c[2]+eu[2]*x+ev[2]*y];}});
// the sockets and measured dimensions of what the plates seat on: the Meshy manifest's own (meta.plateSockets, meta.cheeks), or
// the same formulas on the code-built model's table (dev/assets/meshy/build.py item_meta)
function plDims(part,b,ctx){
 // the model's own record first, then the manifest's (the weapons' cheek anchors are listed there)
 const man=b&&b.meshy&&typeof Meshy3D!=='undefined'&&Meshy3D.manifest&&Meshy3D.manifest.items&&Meshy3D.manifest.items[b.meshy.asset.info.id],my=b&&b.meshy?Object.assign({},man&&man.meta,b.meshy.asset.info.meta):null;
 if(part==='body'){const o=my&&my.visual||CHASSIS_VISUALS[ctx.cls]&&CHASSIS_VISUALS[ctx.cls][visualTier(ctx.ct)];if(!o)return null;
  const x1=o.x1!==undefined?o.x1:o.len/2,zs=o.trackZ+o.trackW/2+.045,S=my&&my.plateSockets||{front:[x1-.12,o.h*.74,0],left:[-.04,o.h*.6,-zs],right:[-.04,o.h*.6,zs]};
  return {o,x1,x0:o.x0!==undefined?o.x0:-o.len/2,S,deck:o.deck||o.ring||o.h*1.5};}
 const moon=ctx.arch==='moon',w=my&&my.visual||(moon?{y:.24,width:.42,tip:2.3}:WEAPON_VISUALS[ctx.arch]&&WEAPON_VISUALS[ctx.arch][visualTier(ctx.wt)]);if(!w)return null;
 const tip=w.tip||(w.len?w.len:1.9),C=my&&my.cheeks||[[.2*tip,w.y,-(w.width+.03)],[.2*tip,w.y,w.width+.03]];
 return {w,C};
}
const PL_STEP=.03;   // the measuring grid
// FRONT: the glacis plate. One sheet across the front deck and glacis, ending short of the nose edge, a little narrower toward
// the nose, in two mirrored halves.
function plFront(soup,D){
 const o=D.o,len=D.x1-D.x0,sw=plClamp(o.trackW*.7,.09,.22),hw=Math.max(.16,Math.min(o.trackZ*.9,o.trackZ+o.trackW/2-sw-.035)),dp=Math.min(.32*len,.86),xn=D.x1-.045,
  R={a0:0,a1:hw,b0:xn-dp,b1:xn,na:Math.max(3,Math.round(hw/PL_STEP)),nb:Math.max(4,Math.round(dp/PL_STEP))},map=(a,b)=>[a*(1-.12*(b-R.b0)/dp),b];
 // the two halves are measured as a pair (the same outline on each); they meet on the centreline unless the hull has something
 // there (a spine, a hatch), and then each half is a plate of its own beside it
 const S=plDrape(soup,[1,-1].map(sd=>({O:[0,0,0],U:[0,0,sd],V:[1,0,0],N:[0,1,0]})),R,map,{floor:.05,lim:D.deck+.1,bump:.026,grad:1,gradB:1.15,edge0:1,minA:Math.round(.15/PL_STEP),minB:Math.round(.13/PL_STEP),maxB:Math.round(Math.min(.24*len,.64)/PL_STEP)});
 // the nose plate: on the nose face itself, about the FRONT socket, measured in a frame tilted half way between the nose face
 // and the glacis so it follows either; two mirrored halves like the glacis, ending ahead of it (an upper and a lower front plate)
 const F=D.S.front,st=.025,ha=Math.max(4,Math.round(hw*.8/st))*st,nR={a0:0,a1:ha,b0:-.2,b1:.3,na:Math.round(ha/st),nb:20};
 let nose=plDrape(soup,[1,-1].map(sd=>({O:[F[0],F[1],0],U:[0,0,sd],V:[-.78,.62,0],N:[.62,.78,0]})),nR,(a,b)=>[a,b],{floor:-.25,lim:.34,bump:.022,grad:1.2,edge0:1,minA:4,minB:3,maxB:12,at:[1,8]});const out=[];
 if(nose&&S){const xf=S[0].B1+.03,n0=nose[0];let b1=n0.B1;while(b1>n0.B0+.06&&(n0.P(n0.A0,b1)[0]<xf||n0.P(n0.A1,b1)[0]<xf))b1-=.01;if(b1>n0.B0+.06)for(const sh of nose)sh.B1=b1;else nose=null;}
 for(const set of [S,nose])if(set)set.forEach((sh,i)=>{sh.segs=[{a0:sh.A0,a1:sh.A1,b0:sh.B0,b1:sh.B1,e:[sh.A0>1e-6?1:0,1,1,1],flip:i===1}];out.push(sh);});
 if(out.length)return out;
 const n=[.62,.78,0],sh=plFlat([F[0],F[1],F[2]],[0,0,1],[-.78,.62,0],n,hw*.66,Math.max(.05,o.h*.16));   // a nose too small or too broken to measure: two plates on the socket itself
 sh.segs=[{a0:sh.A0,a1:0,b0:sh.B0,b1:sh.B1,e:[1,0,1,1],flip:1},{a0:0,a1:sh.A1,b0:sh.B0,b1:sh.B1,e:[0,1,1,1]}];
 return [sh];
}
// LEFT / RIGHT: an L of armour over each track: a skirt hanging from the fender's edge, straight along the track line, and a cap
// on the fender top above it (what a camera above and behind sees), joined at the corner, raked at both ends, in two or three
// lengths. A length whose fender top is taken (a stowage box, an exhaust) gets the skirt alone. A hull whose tracks are separate
// pods is plated pod by pod. The two sides are a pair: the same lengths on each. Returns {'-1': sheets, '1': sheets}.
function plSides(soup,D){
 const o=D.o,len=D.x1-D.x0,yt=o.fit&&o.fit[1]||o.h*1.2,hs=plClamp(yt*.5,.12,.3),sw0=plClamp(o.trackW*.7,.09,.22),xa=D.x0+.03,xb=D.x1-.03,n=Math.max(8,Math.round((xb-xa)/PL_STEP)),dx=(xb-xa)/n,NV=5,NT=5,out={'-1':[],'1':[]};
 // the track line: the outermost thing in the skirt's band at each station
 const Z=[-1,1].map(sd=>{const F=plField(soup,[0,0,0],[1,0,0],[0,1,0],[0,0,sd],xa-.03,xb+.03,yt-hs-.02,yt+.02),z=new Float32Array(n+1);
  for(let i=0;i<=n;i++){let m=-Infinity,c=0;for(let j=0;j<NV;j++){const d=F(xa+i*dx,yt-hs+hs*(j+.5)/NV);if(d>.05){c++;if(d>m)m=d;}}z[i]=c>=2?m:-Infinity;}return z;});
 const ok=new Uint8Array(n+2),both=[];for(let i=0;i<=n;i++)if(Z[0][i]>0&&Z[1][i]>0)both.push(Math.max(Z[0][i],Z[1][i]));const zm=plMedian(both);
 for(let i=0;i<=n;i++)ok[i]=Z[0][i]>zm-.07&&Z[1][i]>zm-.07?1:0;
 let runs=[];{let s=-1;for(let i=0;i<=n+1;i++){if(ok[i]){if(s<0)s=i;}else if(s>=0){if(i-1-s>=12)runs.push([s,i-1]);s=-1;}}}
 runs.sort((a,b)=>(b[1]-b[0])-(a[1]-a[0]));runs=runs.slice(0,2).sort((a,b)=>a[0]-b[0]);
 // no longer than about four fifths of the hull, about its middle; one station short of each end
 const maxN=Math.floor(.82*len/dx),mid=((D.x0+D.x1)/2-xa)/dx;
 const smooth=(src,r0,r1)=>{let s=src.slice();for(let p=0;p<2;p++){const t=s.slice();for(let i=r0;i<=r1;i++)t[i]=(s[Math.max(r0,i-1)]+2*s[i]+s[Math.min(r1,i+1)])/4;s=t;}return s;};
 for(const R of runs){let r0=R[0],r1=R[1];if(r1-r0>maxN){const s=plClamp(Math.round(mid-maxN/2),r0,r1-maxN);r0=s;r1=s+maxN;}r0++;r1--;if(r1-r0<8)continue;
  // each side's line: gaps between the wheels bridged, smoothed, never inside the model
  const Zf=Z.map(z=>{const c=new Float32Array(n+1);for(let i=r0;i<=r1;i++){let m=z[i];for(let k=-2;k<=2;k++){const q=i+k;if(q>=r0&&q<=r1&&z[q]>m)m=z[q];}c[i]=m;}const s=smooth(c,r0,r1);for(let i=r0;i<=r1;i++)s[i]=Math.max(s[i],z[i]);return s;});
  const A0=xa+r0*dx,A1=xa+r1*dx,xc=(A0+A1)/2,L=A1-A0,ns=L>=1.25?3:L>=.62?2:1,cut=[];for(let k=0;k<=ns;k++)cut.push(r0+Math.round((r1-r0)*k/ns));
  // the cap: the highest thing in a strip inside that line at each station (the fender, or the top of a bare track: the cap is
  // then a track guard); a station with something tall in the strip (a stowage box, an exhaust) gets none. The widest strip
  // that leaves most of the run capped.
  let best=null;
  for(const sw of [sw0,sw0*.65,sw0*.45]){if(sw<.06)break;
   const Y=[-1,1].map((sd,q)=>{const zl=Zf[q];let lo=1e9,hi=-1e9;for(let i=r0;i<=r1;i++){lo=Math.min(lo,zl[i]);hi=Math.max(hi,zl[i]);}
    const F=plField(soup,[0,0,0],[1,0,0],[0,0,sd],[0,1,0],xa-.03,xb+.03,lo-sw-.03,hi+.03),y=new Float32Array(n+1).fill(NaN);
    for(let i=r0;i<=r1;i++){let m=-Infinity,c=0,bad=0;for(let k=0;k<NT;k++){const v=F(xa+i*dx,zl[i]-sw*(1-.94*k/(NT-1)));if(v>yt+.12)bad=1;else if(v>yt-.16){c++;if(v>m)m=v;}}if(!bad&&c>=2)y[i]=m;}return y;});
   const good=new Uint8Array(n+2);for(let i=r0;i<=r1;i++)good[i]=Y[0][i]===Y[0][i]&&Y[1][i]===Y[1][i]?1:0;
   const cl=good.slice();for(let i=r0+1;i<r1;i++)if(!good[i]&&(good[i-1]||i>r0+1&&good[i-2])&&(good[i+1]||i<r1-1&&good[i+2]))cl[i]=1;   // a gap of one or two stations (a panel line) is bridged
   const caps=[];let s0=-1,tot=0;for(let i=r0;i<=r1+1;i++){if(i<=r1&&cl[i]){if(s0<0)s0=i;}else if(s0>=0){if(i-1-s0>=10){caps.push([s0,i-1]);tot+=i-1-s0;}s0=-1;}}
   if(tot&&(!best||tot*Math.sqrt(sw)>best.sc))best={sc:tot*Math.sqrt(sw),sw,Y,good,caps};if(tot>=.75*(r1-r0))break;}
  const sw=best?best.sw:0,caps=best?best.caps:[],Y=best&&best.Y,capI=new Uint8Array(n+2);
  for(const [g0,g1] of caps)for(const y of Y){let last=NaN;const col=y.slice();
   for(let i=g0;i<=g1;i++){if(best.good[i])last=y[i];col[i]=last;}last=NaN;for(let i=g1;i>=g0;i--){if(best.good[i])last=y[i];else if(!(col[i]===col[i]))col[i]=last;}   // a bridged station takes its neighbour's height
   const sm=smooth(col,g0,g1);for(let i=g0;i<=g1;i++){y[i]=best.good[i]?Math.max(sm[i],y[i]):sm[i];capI[i]=1;}}
  const edge=[];for(const [g0,g1] of caps)for(const y of Y)for(let i=g0;i<=g1;i++)edge.push(y[i]);
  const yTop=edge.length?plMedian(edge):yt,yb=yTop-hs,rake=Math.min(.16,.09/Math.max(.2,L/2));
  [-1,1].forEach((sd,q)=>{const zl=Zf[q],y=Y&&Y[q],diag=plUnit([0,1,sd]),
    zAt=x=>{const f=plClamp((x-xa)/dx,r0,r1),i=Math.min(r1-1,Math.floor(f));return plLerp(zl[i],zl[i+1],f-i);},
    topAt=x=>{const f=plClamp((x-xa)/dx,r0,r1),i=Math.min(r1-1,Math.floor(f));return plLerp(capI[i]?y[i]:yTop,capI[i+1]?y[i+1]:yTop,f-i);},
    under=a=>caps.some(([g0,g1])=>a>=xa+g0*dx-1e-6&&a<=xa+g1*dx+1e-6);
   // the skirt
   const sk={A0,A1,B0:0,B1:hs,ref:[0,0,sd],side:sd,cap:false,caps:caps.length,sw,
    P(a,b){a=plClamp(a,A0,A1);b=plClamp(b,0,hs);const tb=b/hs,x=xc+(a-xc)*(1-rake*tb);return [x,plLerp(topAt(a),yb,tb),sd*zAt(x)];},
    bend:(a,b,nn)=>b<=1e-6&&under(a)?diag:nn,segs:[]};
   for(let k=0;k<ns;k++)sk.segs.push({a0:A0+L*k/ns,a1:A0+L*(k+1)/ns,b0:0,b1:hs,e:[k===0?1:0,k===ns-1?1:0,1,1],e2:a=>!under(a),flip:sd<0});
   out[sd].push(sk);
   // its caps
   for(const [g0,g1] of caps){const a0=xa+g0*dx,a1=xa+g1*dx,nc=Math.max(1,Math.round((a1-a0)/.7)),cp={A0:a0,A1:a1,B0:0,B1:sw,ref:[0,1,0],side:sd,cap:true,sw,
     P(a,b){a=plClamp(a,a0,a1);b=plClamp(b,0,sw);return [a,topAt(a),sd*(zAt(a)-sw+b)];},bend:(a,b,nn)=>b>=sw-1e-6?diag:nn,segs:[]};
    for(let k=0;k<nc;k++)cp.segs.push({a0:a0+(a1-a0)*k/nc,a1:a0+(a1-a0)*(k+1)/nc,b0:0,b1:sw,e:[k===0?1:0,k===nc-1?1:0,1,0],flip:sd<0,cap:1});
    out[sd].push(cp);}});}
 return out[1].length?out:null;
}
// TURRET: one plate on each cheek of the weapon, about its socket, on the weapon's own side: it curves with a dome, keeps off
// the weapon's raised details and tapers toward the barrel. A pair: the same outline on both cheeks.
function plCheeks(soup,D){
 const k=plClamp(D.w.width/.5,.8,1.3),C=D.C,st=.025,ha=.4*k,hb=.2*k,R={a0:-ha,a1:ha,b0:-hb,b1:hb,na:2*Math.round(ha/st),nb:2*Math.round(hb/st)};
 // cut as turret armour, not as a nameplate: raked back, raked forward or square, whichever this weapon's own side takes best (the first that is within a sixth of the largest)
 const maps=[(a,b)=>[a-.5*b,b*(1-.2*(a+ha)/(2*ha))],(a,b)=>[a+.5*b,b*(1-.2*(a+ha)/(2*ha))],(a,b)=>[a,b*(1-.2*(a+ha)/(2*ha))]];
 const o={floor:-.3,lim:.1,bump:.02,grad:.75,minA:Math.round(.15/st),minB:Math.round(.07/st),maxA:Math.round(.66*k/st),maxB:Math.round(.32*k/st),at:[R.na>>1,R.nb>>1]};
 const fr=c=>({O:c,U:[1,0,0],V:[0,1,0],N:[0,0,Math.sign(c[2])||1]}),pair=C.length===2&&Math.abs(C[0][0]-C[1][0])<.03&&Math.abs(C[0][1]-C[1][1])<.03&&C[0][2]*C[1][2]<0;
 // flush first (only the near-flat part of the side: grad .75), then over its slopes too; a plate that does not cover its anchor is no candidate
 const best=frs=>{const ar=S=>(S[0].A1-S[0].A0)*(S[0].B1-S[0].B0)*(S[0].relaxed?.5:1),on=S=>S&&S[0].A0<=0&&S[0].A1>=0&&S[0].B0<=0&&S[0].B1>=0;
  for(const grad of [.75,1.5]){const all=maps.map(m=>plDrape(soup,frs,R,m,Object.assign({},o,{grad}))).filter(on);let big=0;for(const S of all)big=Math.max(big,ar(S));for(const S of all)if(ar(S)>=big*.84)return S;}
  return null;};
 const fits=pair?[best(C.map(fr))]:C.map(c=>best([fr(c)])),out=[];
 C.forEach((c,i)=>{const sd=Math.sign(c[2])||1,S=pair?fits[0]:fits[i];let sh=S&&S[pair?i:0];
  if(!sh)sh=plFlat([c[0],c[1],c[2]+sd*Math.min(0,plTop(soup,c,[0,0,sd]))],[1,0,0],[0,1,0],[0,0,sd],.2*k,.09*k);
  const two=sh.A1-sh.A0>.62,m=(sh.A0+sh.A1)/2;
  sh.segs=two?[{a0:sh.A0,a1:m,b0:sh.B0,b1:sh.B1,e:[1,0,1,1],flip:sd<0},{a0:m,a1:sh.A1,b0:sh.B0,b1:sh.B1,e:[0,1,1,1],flip:sd<0}]:[{a0:sh.A0,a1:sh.A1,b0:sh.B0,b1:sh.B1,e:[1,1,1,1],flip:sd<0}];out.push(sh);});
 return out;
}
// the sheets of one slot (0 FRONT, 1 LEFT, 2 RIGHT, 3 TURRET) on one model. Measured once per model; every tier uses them.
function plSheets(part,b,ctx,slot){
 const anchor=b&&(b.meshy?b.meshy.asset.geometry:Object.values(b).find(g=>g&&g.attributes));if(!anchor)return [];
 let M=PL.fits.get(anchor);if(!M){M=new Map();PL.fits.set(anchor,M);}
 const key=part+'|'+slot;if(M.has(key))return M.get(key);
 const D=plDims(part,b,ctx);let out=[];
 if(D){const soup=M.soup||(M.soup=plSoup(b));
  if(slot===0)out=plFront(soup,D);
  else if(slot===1||slot===2){const S=plSides(soup,D)||{};M.set(part+'|1',S['-1']||[]);M.set(part+'|2',S['1']||[]);return M.get(key);}
  else out=plCheeks(soup,D);}
 M.set(key,out);return out;
}
// the grid lines of a segment L long: the border (chamfer cw, then frame f) keeps its width, the inside is cut every g. A
// cropped inside starts on a second line a hair after the frame's, so the frame's texels never smear into it.
function plLines(L,cw,fw,g){
 const f=Math.max(0,Math.min(fw,(L-2*cw)*.2)),i0=cw+f,i1=L-cw-f,n=Math.max(1,Math.round((i1-i0)/g)),x=[0,cw];
 if(f>.003)x.push(i0);x.push(i0+1e-4);for(let i=1;i<n;i++)x.push(i0+(i1-i0)*i/n);x.push(i1-1e-4);if(f>.003)x.push(i1);x.push(L-cw,L);return {x,f,i0,i1};
}
// tile coordinate of grid line x: border zones fixed, the inside showing the middle share k of the tile's inside
function plST(x,L,cw,ln,k,seam0,seam1){
 const c0=PL.G+PL.C,c1=c0+PL.F,h=k*(.5-c1);
 if(x<=cw)return plLerp(seam0?0:PL.G,c0,x/cw);if(x>=L-cw)return plLerp(1-c0,seam1?1:1-PL.G,(x-(L-cw))/cw);
 if(x<=ln.i0)return plLerp(c0,c1,(x-cw)/Math.max(1e-6,ln.i0-cw));if(x>=ln.i1)return plLerp(1-c1,1-c0,(x-ln.i1)/Math.max(1e-6,L-cw-ln.i1));
 return plLerp(.5-h,.5+h,(x-ln.i0)/(ln.i1-ln.i0));
}
// one segment of a sheet as indexed triangles. An outline edge (e flag 1) is chamfered and walled down to the surface; a seam
// edge meets its neighbour in a shallow groove. V: {p, n, uv, m, ix}; returns the atlas tile it used.
function plSeg(V,sh,sg,th,look,part,low){
 const cw=Math.min(.018,th*.8),fw=.03,g=low?.075:.036,La=sg.a1-sg.a0,Lb=sg.b1-sg.b0,la=plLines(La,cw,fw,g),lb=plLines(Lb,cw,fw,g),nu=la.x.length,nv=lb.x.length;
 const wi=Math.max(.01,la.i1-la.i0),hi=Math.max(.01,lb.i1-lb.i0),asp=wi/hi,strip=asp>3.3,design=strip?PL.STRIP:PL.PANEL,ka=Math.min(1,asp/design),kb=Math.min(1,design/asp),tile=plTile(look+(strip?8:0));
 const E=1e-3*8,base=V.p.length/3,T=new Float32Array(nu*nv*3),Q=new Float32Array(nu*nv*3),NN=new Float32Array(nu*nv*3),e=sg.e;
 for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const xa=la.x[i],xb=lb.x[j],a=sg.a0+xa,b=sg.b0+xb,p=sh.P(a,b),pa=sh.P(a+E,b),pA=sh.P(a-E,b),pb=sh.P(a,b+E),pB=sh.P(a,b-E);
  const ta=plUnit([pa[0]-pA[0],pa[1]-pA[1],pa[2]-pA[2]]),tb=plUnit([pb[0]-pB[0],pb[1]-pB[1],pb[2]-pB[2]]);let n=plUnit(plCross(ta,tb));if(n[0]*sh.ref[0]+n[1]*sh.ref[1]+n[2]*sh.ref[2]<0)n=[-n[0],-n[1],-n[2]];if(sh.bend)n=sh.bend(a,b,n);const e2=sg.e2?(sg.e2(a)?1:0):e[2];
  // height: full on the face, down the chamfer to the outline, a shallow groove along a seam
  const dA0=xa,dA1=La-xa,dB0=xb,dB1=Lb-xb,dOut=Math.min(e[0]?dA0:9,e[1]?dA1:9,e2?dB0:9,e[3]?dB1:9),dSeam=Math.min(e[0]?9:dA0,e[1]?9:dA1,e2?9:dB0,e[3]?9:dB1);
  const h=th*Math.min(.3+.7*Math.min(1,dOut/cw),1-.24*Math.max(0,1-dSeam/cw)),k=(j*nu+i)*3;
  T[k]=p[0]+n[0]*h;T[k+1]=p[1]+n[1]*h;T[k+2]=p[2]+n[2]*h;Q[k]=p[0]-n[0]*.03;Q[k+1]=p[1]-n[1]*.03;Q[k+2]=p[2]-n[2]*.03;
  // shading normal: leaning out over the chamfer
  let ox=0,oy=0,oz=0;const w=dOut<cw*.5?.95:0;if(w){const sa=e[0]&&dA0<cw*.5?-1:e[1]&&dA1<cw*.5?1:0,sb=e2&&dB0<cw*.5?-1:e[3]&&dB1<cw*.5?1:0;ox=ta[0]*sa+tb[0]*sb;oy=ta[1]*sa+tb[1]*sb;oz=ta[2]*sa+tb[2]*sb;}
  const sn=plUnit([n[0]+ox*w,n[1]+oy*w,n[2]+oz*w]);NN[k]=sn[0];NN[k+1]=sn[1];NN[k+2]=sn[2];
  let s=plST(xa,La,cw,la,ka,!e[0],!e[1]),t=plST(xb,Lb,cw,lb,kb,!e[2],!e[3]);if(sg.flip)s=1-s;
  V.p.push(T[k],T[k+1],T[k+2]);V.n.push(sn[0],sn[1],sn[2]);V.uv.push(tile[0]+s*tile[2],tile[1]+t*tile[3]);V.m.push(part,0,0,0);}
 // winding: the face looks along the sheet's outward side
 const c=(i,j)=>(j*nu+i)*3,i2=nu>>1,j2=nv>>1,A=c(i2,j2),B=c(i2+1,j2),C=c(i2,j2+1),fn=plCross([T[B]-T[A],T[B+1]-T[A+1],T[B+2]-T[A+2]],[T[C]-T[A],T[C+1]-T[A+1],T[C+2]-T[A+2]]),ccw=fn[0]*NN[A]+fn[1]*NN[A+1]+fn[2]*NN[A+2]>0;
 for(let j=0;j<nv-1;j++)for(let i=0;i<nu-1;i++){const k=base+j*nu+i;if(ccw)V.ix.push(k,k+1,k+nu+1,k,k+nu+1,k+nu);else V.ix.push(k,k+nu+1,k+1,k,k+nu,k+nu+1);}
 // walls on the outline edges
 const gs=tile[0]+PL.G*.4*tile[2],gt=tile[1]+PL.G*.4*tile[3];
 const wall=(idx,inner,keep)=>{const w0=V.p.length/3;for(let q=0;q<idx.length;q++){const k=idx[q]*3,ki=inner[q]*3,o=plUnit([T[k]-T[ki],T[k+1]-T[ki+1],T[k+2]-T[ki+2]]);
   V.p.push(T[k],T[k+1],T[k+2]);V.n.push(o[0],o[1],o[2]);V.uv.push(gs,gt);V.m.push(part,0,0,0);V.p.push(Q[k],Q[k+1],Q[k+2]);V.n.push(o[0],o[1],o[2]);V.uv.push(gs,gt);V.m.push(part,0,0,0);}
  for(let q=0;q<idx.length-1;q++){if(keep&&!(keep(q)&&keep(q+1)))continue;const a=w0+q*2,b=a+2,k=idx[q]*3,k2=idx[q+1]*3,ki=inner[q]*3,ed=[T[k2]-T[k],T[k2+1]-T[k+1],T[k2+2]-T[k+2]],dn=[Q[k]-T[k],Q[k+1]-T[k+1],Q[k+2]-T[k+2]],f=plCross(ed,dn),o=[T[k]-T[ki],T[k+1]-T[ki+1],T[k+2]-T[ki+2]];
   if(f[0]*o[0]+f[1]*o[1]+f[2]*o[2]>0)V.ix.push(a,b,a+1,b,b+1,a+1);else V.ix.push(a,a+1,b,b,a+1,b+1);}};
 const row=(j,ji,keep)=>{const a=[],b=[];for(let i=0;i<nu;i++){a.push(j*nu+i);b.push(ji*nu+i);}wall(a,b,keep);},col=(i,ii)=>{const a=[],b=[];for(let j=0;j<nv;j++){a.push(j*nu+i);b.push(j*nu+ii);}wall(a,b);};
 if(e[0])col(0,1);if(e[1])col(nu-1,nu-2);if(sg.e2)row(0,1,q=>sg.e2(sg.a0+la.x[q]));else if(e[2])row(0,1);if(e[3])row(nv-1,nv-2);
 return strip;
}
// ---- one part's plates as a mesh ----
const plAp=ap=>{const a=[0,0,0,0];if(Array.isArray(ap))for(let i=0;i<4;i++)a[i]=Math.max(0,Math.min(6,ap[i]|0));return a;};
const plSet=a=>{const s=Math.min(a[0],a[1],a[2],a[3]);return s>=5?s:0;};
// the per-part rows of the Meshy part table: each slot slides along its own normal on channel 0 (the seat) and carries its
// look's glow (base + k x the tank's shared pulse channel). seat: the slot being mounted right now, or -1.
function plParts(slots,a,set,normals,seat){
 return slots.map((s,i)=>{const L=PLATE_LOOK[a[s]]||PLATE_LOOK[1],inSet=set&&a[s]===set,N=normals[i]||[0,1,0];
  return {name:'plate'+s,kind:'screw',pivot:[0,0,0],axis:N,slide:s===seat?{k:.34}:{},glow:s===seat&&L.glow?{base:L.gb+L.gk*.75,k:2.4}:{base:L.gb*(inSet?1.25:1),ch:L.gk?'pulse':undefined,k:L.gk*(inSet?1.15:1)}};});
}
const PL_SEAT=[[0,1,0],[0,0,-1],[0,0,1],[0,1,0]];   // the way each slot's plate comes off the hull as it seats
function plGeometry(part,b,ctx,a,set){
 const slots=part==='body'?[0,1,2]:[3],V={p:[],n:[],uv:[],m:[],ix:[]},normals=[],ranges=[];
 slots.forEach((s,pi)=>{const tier=a[s];normals.push(null);if(!tier)return;const L=PLATE_LOOK[tier],sheets=plSheets(part,b,ctx,s),look=plLookTile(tier,set&&tier===set);
  for(const sh of sheets)for(const sg of sh.segs){const v0=V.p.length/3,strip=plSeg(V,sh,sg,sg.cap?L.th*.85:L.th,look,pi,!!ctx.low);ranges.push({slot:s,v0,v1:V.p.length/3,tier,strip:strip?1:0});}
  normals[pi]=sheets.length?PL_SEAT[s]:null;});
 if(!V.ix.length)return null;
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(V.p),3));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(V.n),3));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(V.uv),2));g.setAttribute('mot',new THREE.BufferAttribute(new Float32Array(V.m),4));
 g.setIndex(new THREE.BufferAttribute(V.p.length/3>65535?new Uint32Array(V.ix):new Uint16Array(V.ix),1));g.computeBoundingBox();g.computeBoundingSphere();g.userData.hfShared=true;g.userData.meshy=true;g.userData.plate={slots,normals,ranges,a:a.slice(),set};
 return g;
}
const plTint=(hex,k)=>{const c=new THREE.Color(hex);return [c.r*k,c.g*k,c.b*k];};
const plLin=v=>{v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);};
// the code-built tank's plates: the same sheets, each triangle in the colour its look has at that point (so every look, and
// any finish 6B-V2 adds, shows without a second description); lit parts go to the glow bucket on HIGH, are mixed in on LOW
function plKit(g,low){
 const k=kit(),P=g.attributes.position.array,UV=g.attributes.uv.array,ix=g.index.array,R=g.userData.plate.ranges,set=g.userData.plate.set,lit={p:[],c:[]},glow={p:[],c:[]};let ri=0;
 for(let i=0;i<ix.length;i+=3){const v=[ix[i],ix[i+1],ix[i+2]];while(ri<R.length-1&&v[0]>=R[ri].v1)ri++;if(v[0]<R[ri].v0)ri=R.findIndex(r=>v[0]>=r.v0&&v[0]<r.v1);
  const r=R[ri],L=PLATE_LOOK[r.tier],tl=plTile(plLookTile(r.tier,set&&r.tier===set)+(r.strip?8:0)),s=((UV[v[0]*2]+UV[v[1]*2]+UV[v[2]*2])/3-tl[0])/tl[2],t=((UV[v[0]*2+1]+UV[v[1]*2+1]+UV[v[2]*2+1])/3-tl[1])/tl[3];
  const dz=r.strip?PL.STRIP:PL.PANEL,X=Array.from(plTexel(r.tier,set&&r.tier===set,plClamp(s,0,1),plClamp(t,0,1),dz));let em=X[4];
  if(L.glow)for(let q=0;q<3;q++){const q2=(q+1)%3,s0=(UV[v[q]*2]-tl[0])/tl[2],t0=(UV[v[q]*2+1]-tl[1])/tl[3],s1=(UV[v[q2]*2]-tl[0])/tl[2],t1=(UV[v[q2]*2+1]-tl[1])/tl[3];   // a thin lit seam can pass between a triangle's corners: its lit share is the most any corner or edge shows
   em=Math.max(em,plTexel(r.tier,set&&r.tier===set,plClamp(s0,0,1),plClamp(t0,0,1),dz)[4],plTexel(r.tier,set&&r.tier===set,plClamp((s0+s1)/2,0,1),plClamp((t0+t1)/2,0,1),dz)[4]);}
  const gl=L.glow?plTint(L.glow,1):null,hot=!low&&gl&&em>.42,B=hot?glow:lit;
  let c=[plLin(X[1]),plLin(X[2]),plLin(X[3])];if(hot)c=gl;else if(low&&gl&&em>.2)c=[plLerp(c[0],gl[0],em),plLerp(c[1],gl[1],em),plLerp(c[2],gl[2],em)];
  for(const q of v){B.p.push(P[q*3],P[q*3+1],P[q*3+2]);B.c.push(c[0],c[1],c[2]);}}
 const geo=o=>{const x=new THREE.BufferGeometry();x.setAttribute('position',new THREE.BufferAttribute(new Float32Array(o.p),3));x.setAttribute('color',new THREE.BufferAttribute(new Float32Array(o.c),3));return x;};
 k.lit.push(geo(lit));if(glow.p.length)k.glow.push(geo(glow));   // the matte bucket: a plate in the glossy bucket glints edge to edge under the studio key light and loses its mineral's colour
 return k;
}
let plNow=()=>typeof performance!=='undefined'?performance.now():Date.now();
// the seat: a surface that shows the pilot's own tank (ctx.seat: 'garage', 'conquest', ...) remembers the plates it drew; when
// exactly one slot comes back a tier higher, that plate slides onto the hull along its normal and the hull under it flashes
function plSeatOf(ctx,a){
 if(!ctx.seat)return null;const now=plNow(),id=ctx.seat+'|'+ctx.cls+'|'+ctx.ct,S=PL.seat.get(ctx.seat),up=[];
 if(S&&S.id===id)for(let i=0;i<4;i++)if(a[i]!==S.a[i])up.push(a[i]>S.a[i]?i:-1);
 let anim=S&&S.id===id&&S.anim&&now-S.anim.t0<PL.SEAT_MS&&a[S.anim.slot]===S.anim.tier?S.anim:null;
 if(up.length===1&&up[0]>=0)anim={slot:up[0],tier:a[up[0]],t0:now};
 PL.seat.set(ctx.seat,{id,a:a.slice(),anim});return anim;
}
const plEase=x=>{const k=1-x;return k*k*k;};   // 1 -> 0, fast then settling
function plHook(mesh,anim){
 if(!anim)return;const prev=mesh.onBeforeRender,d=mesh.userData.meshy;let hull;
 mesh.onBeforeRender=function(r,sc,cam,geo,mat,grp){
  prev.call(this,r,sc,cam,geo,mat,grp);if(!anim)return;const x=(plNow()-anim.t0)/PL.SEAT_MS;
  if(hull===undefined){hull=null;let o=this.parent;for(let i=0;i<6&&o&&!hull;i++,o=o.parent)for(const c of o.children)if(c.userData.meshyGroup)for(const m of c.children)if(m.userData.meshy&&m.userData.meshy.kind!=='plate')hull=m.userData.meshy;}
  if(x>=1||x<0){d.U.uCh.value[0]=0;if(hull)hull.U.uFlash.value=0;anim=null;return;}
  d.U.uCh.value[0]=typeof GraphicsMotion!=='undefined'&&GraphicsMotion.reduced&&GraphicsMotion.reduced()?0:plEase(Math.min(1,x/.42));
  if(hull)hull.U.uFlash.value=x<.3?0:.085*Math.max(0,1-(x-.3)/.5);   // the hull lights as the plate lands
 };
}
// M3.plates.mesh(part, ctx, mats): the plates of one part as an object to add beside the model they seat on, or null.
//  part 'body' | 'mount'; ctx {ap, b (the baked hull or weapon: M3.bake's result), cls, ct, arch, wt, low, seat}; mats: the
//  caller's kit materials (used only on a code-built tank)
function plMesh(part,ctx,mats){
 const a=plAp(ctx.ap),slots=part==='body'?[0,1,2]:[3];if(typeof THREE==='undefined'||!ctx.b)return null;
 const anim=plSeatOf(Object.assign({},ctx,{seat:ctx.seat?ctx.seat+'|'+part:null}),part==='body'?[a[0],a[1],a[2],0]:[0,0,0,a[3]]);   // remembered even while the part is bare, so the first plate on it seats too
 if(!slots.some(s=>a[s]))return null;
 const b=ctx.b,my=!!b.meshy&&typeof Meshy3D!=='undefined',set=plSet(a),anchor=my?b.meshy.asset.geometry:Object.values(b).find(g=>g&&g.attributes);if(!anchor)return null;
 const id=anchor.uuid,key=[id,part,slots.map(s=>a[s]).join(''),set,my?'m':ctx.low?'kl':'kh'].join('|');let E=PL.geo.get(key);
 if(!E){const g=plGeometry(part,b,ctx,a,set);if(!g)return null;E={g,baked:my?null:bake(plKit(g,!!ctx.low))};if(E.baked)for(const x of Object.values(E.baked))if(x&&x.userData)x.userData.hfShared=true;   /* cached here: a view that rebuilds its tank must not dispose them */PL.geo.set(key,E);
  if(PL.geo.size>96){const f=PL.geo.keys().next().value,old=PL.geo.get(f);PL.geo.delete(f);old.g.dispose();if(old.baked)for(const x of Object.values(old.baked))x&&x.dispose();}}
 if(!my){if(!mats)return null;const grp=meshOf(E.baked,null,mats);grp.userData.plate={part,a,set,kit:true};return grp;}
 const P0=E.g.userData.plate;for(const r of P0.ranges)plPaint(plLookTile(r.tier,set&&r.tier===set)+(r.strip?8:0));plWarm();
 const P=P0,seat=anim?anim.slot:-1,pk=key+'|'+seat;
 let pt=PL.ptex.get(pk);if(!pt){pt=Meshy3D.partTexture(plParts(slots,a,set,P.normals,seat));PL.ptex.set(pk,pt);if(PL.ptex.size>160){const f=PL.ptex.keys().next().value;PL.ptex.get(f).dispose();PL.ptex.delete(f);}}
 const asset={geometry:E.g,maps:plAtlas(),info:{kind:'plate',look:{}},partTex:pt,id:'plate',refs:0},grp=Meshy3D.mesh({asset,paint:null,lunar:false,low:!!ctx.low,ghost:!!(mats&&mats.ghost)}),mesh=grp.children[0],U=mesh.userData.meshy.U;
 U.uGlowGain.value=set?2.5:2.1;U.uGlowAnim.value.set(1,set?.55:0);   // a full Selenite or Moonheart set breathes as one
 mesh.userData.plate={part,a,set};plHook(mesh,anim);
 // two plain groups around it: Meshy3D's aimHook takes the first ancestor with another mesh-bearing child for the hull, and the
 // plates beside a weapon must not be taken for it (the weapon's base ring stays with the hull)
 const inner=new THREE.Group(),outer=new THREE.Group();inner.add(grp);outer.add(inner);outer.userData.plate={part,a,set};return outer;
}
// re-point one slot's plate at another look tile (6B-V2's plate finishes): UVs only, in place
function plRelook(mesh,slot,tile){
 const g=mesh&&mesh.geometry,P=g&&g.userData.plate;if(!P)return false;const uv=g.attributes.uv;let n=0;
 for(const r of P.ranges){if(r.slot!==slot)continue;const from=plTile(plLookTile(r.tier,P.set&&r.tier===P.set)+(r.strip?8:0)),to=plTile(tile%8+(r.strip?8:0));plPaint(tile%8+(r.strip?8:0));
  for(let v=r.v0;v<r.v1;v++)uv.setXY(v,to[0]+(uv.getX(v)-from[0]),to[1]+(uv.getY(v)-from[1]));n++;}
 uv.needsUpdate=true;return n>0;
}
// M3.plates.on(ctx, hullB, weaponB, body, gun, mats): the one call every view makes after it has built a tank: seats the body
// plates beside the hull and the cheek plates beside the weapon (either parent may be null: a hull-only or weapon-only picture)
function plOn(ctx,hullB,weaponB,body,gun,mats){
 let n=0;
 // a LIVE finish (PAINTS *_live: fx) on a hull that is not a Meshy model: its lit shapes move on the deck (js/graphics.js
 // LiveFinish.kit). The Meshy tank needs none: its own shader draws the finish on its surface. Added here, not in the kits, so
 // every kit stays exactly what it was.
 const P=ctx.paint&&typeof PAINTS!=='undefined'?PAINTS[ctx.paint]:null,o=P&&P.fx&&body&&hullB&&!hullB.meshy&&mats&&typeof LiveFinish!=='undefined'&&CHASSIS_VISUALS[ctx.cls]&&CHASSIS_VISUALS[ctx.cls][visualTier(ctx.ct)];
 if(o){const lv=LiveFinish.kit({fx:P.fx,x0:-o.len/2+.1,x1:o.len/2-.1,y:(o.ring||o.deck||o.h*1.5)+.014,hw:o.trackZ*.8},mats);if(lv)body.add(lv);}
 if((!Array.isArray(ctx.ap)||!ctx.ap.some(Boolean))&&!ctx.seat)return 0;   // a seat view is told about a bare tank too: its first plate seats
 if(body&&hullB){const m=plMesh('body',Object.assign({},ctx,{b:hullB}),mats);if(m){body.add(m);n++;}}
 if(gun&&weaponB){const m=plMesh('mount',Object.assign({},ctx,{b:weaponB}),mats);if(m){gun.add(m);n++;}}
 return n;
}
const plates={LOOK:PLATE_LOOK,mesh:plMesh,on:plOn,relook:plRelook,sheets:plSheets,atlas:plAtlas,paint:plPaint,rows:plRows,warm:plWarm,texel:plTexel,lookTile:plLookTile,dims:plDims,set:plSet,state:PL,clock(f){plNow=f;}};
const foundationChassis=(cls,tier,P,team,gems,lunar)=>lunar?lunarChassis(cls,visualTier(tier),P,team,gems):standardChassis(cls,visualTier(tier),P,team,gems);
const foundationWeapon=(arch,tier,P,team,lunar,cls)=>arch==='moon'?unifiedMoonbeam(team):standardWeapon(arch,visualTier(tier),P,team,lunar);
return {MapArt,famChassis,famTools,famFinish,famLunar,famSurfaceY,LUNAR,lunarStock,bridgeVisual,foundationChassis,foundationWeapon,MOON_SCALE,weaponScale,VISUAL_VERSION,CHASSIS_VISUALS,WEAPON_VISUALS,visualTier,fittingKit,plates,kit,put,bake,merge,loft,palette,chassisKit,weaponKit,bossKit,crateKit,gemKit,buildMap,meshOf,crateGeo,starGeo,trackGeo,hexMul,hexMix,DECK_H,WALL_H,TIERC,shapes:{B,CY,SP,CO,OC,IC,TO}};
})();
