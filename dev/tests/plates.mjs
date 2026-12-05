// Session 6B-V1, A (owner brief docs/conquest/audit/SESSION_06BV1_BRIEF.md): Hull Plating drawn as real plates. No browser: the
// rules, the manifest and the code-built fallback tank (the Meshy tank is checked in the real game by plates-browser.py).
//  1. looks only: PLATE's numbers (js/rules.js) and every socket, cheek anchor, track and muzzle tip in the model manifest are
//     exactly what main shipped before this session (snapshots below); the plate code reads no stat and writes none
//  2. the six looks: one per mineral, in tier order, with the brief's accents (no lit accent on Ferrite and Ilmenite)
//  3. the code-built tank, every chassis and weapon, every tier: sheets on FRONT, LEFT, RIGHT and both TURRET cheeks, measured
//     on the model's own surface, LEFT and RIGHT mirrored, inside the model's outline (at most a plate's own thickness proud),
//     ONE draw per part on LOW
//  4. a plate's look is swapped by UVs alone (M3.plates.relook); the box slabs of the old plateKit are gone from every view
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {fileURLToPath} from 'node:url';import {createContext,runInContext} from 'node:vm';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),sha=s=>crypto.createHash('sha256').update(s).digest('hex');
let checks=0;const ok=(c,m)=>{checks++;assert.ok(c,m);};
const c=createContext({console,Math,performance:{now:()=>0}});c.globalThis=c;
for(const f of ['js/vendor/three.lunar.min.js','js/rules.js','js/graphics.js','js/models3d.js'])runInContext(read(f),c,{filename:f});
runInContext('globalThis.X={THREE,PLATE,PAINTS,M3,MINERALS,MN_ORDER,plateStats};',c);
const {THREE,PLATE,PAINTS,M3,MINERALS,MN_ORDER,plateStats}=c.X,PL=M3.plates;
// ---- 1. looks only ----
ok(sha(JSON.stringify(PLATE))==='fe3a63cb7f6379606a9f8be9dc73aed0b2e4829c28eeca202254cb710388ec1d','PLATE (slots, hull points, costs, traits) is exactly what main shipped before 6B-V1');
ok(PLATE.slots.join()==='FRONT,LEFT,RIGHT,TURRET'&&PLATE.hp.length===7,'four slots, six tiers');
{const m=JSON.parse(read('js/assets/meshy-v1/manifest.json')).items,o={};for(const [k,v] of Object.entries(m)){const M=v.meta||{};if(M.plateSockets||M.cheeks||M.sockets||M.tips)o[k]={p:M.plateSockets,c:M.cheeks,s:M.sockets,t:M.tips,ty:M.ty,track:M.track};}
 ok(Object.keys(o).length===24&&sha(JSON.stringify(o))==='02e9b8d7fc00851707498eb4f8e84e5d28f5231ca1ecdc83214a1bf8d613615b','the manifest\'s plate sockets, cheek anchors, sockets (ty, cores, team), tracks and muzzle tips are untouched');
 let nc=0,nw=0;for(const [k,v] of Object.entries(m)){if(k.startsWith('chassis-')){nc++;const S=v.meta.plateSockets;ok(S&&S.front&&S.left&&S.right&&S.turret&&S.left[2]<0&&S.right[2]>0,k+' names FRONT, LEFT, RIGHT and the turret sockets');}if(k.startsWith('weapon-')){nw++;ok(Array.isArray(v.meta.cheeks)&&v.meta.cheeks.length===2,k+' names its two turret cheeks');}}
 ok(nc===9&&nw===10,'9 chassis and 10 weapons (the Moonbeam included): '+nc+' / '+nw);}
const src=read('js/models3d.js'),i0=src.indexOf('const PLATE_LOOK='),i1=src.indexOf('const plates={');ok(i0>0&&i1>i0,'the plate block is found');
{const block=src.slice(i0,i1);for(const w of ['plateStats','PLATE.hp','PLATE.cost','PLATE.traits','save.','ecoRun','localStorage','.hp=','.maxhp','hitR','units[','meta.ty=','meta.sockets=','tips.push','tips=']){ok(!block.includes(w),'the plate code never touches '+w);}}
for(const f of ['js/render3d.js','js/conquest/view.js','js/showroom.js','js/conquest/hub.js']){const s=read(f);ok(/plates\.on\(/.test(s)&&!/plateKit|plateB\(|PLATECACHE/.test(s),f+' draws plates through the one call, and the box slabs are gone');}
ok(!/plateKit/.test(src)&&!/plateKit/.test(read('js/equipment3d.js')),'plateKit (the box slabs) no longer exists');
for(const f of ['js/game.js','js/match.js','js/proof.js','js/rules.js'].filter(f=>fs.existsSync(path.join(root,f))))ok(!/M3\.plates|PLATE_LOOK/.test(read(f)),f+' (rules and simulation) never reads the plate drawing code');
// ---- 2. the six looks ----
const LOOK=PL.LOOK;ok([1,2,3,4,5,6].every(t=>LOOK[t]&&LOOK[t].n===MINERALS[MN_ORDER[t-1]].s),'one look per mineral, in tier order: '+[1,2,3,4,5,6].map(t=>LOOK[t].n));
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),lum=h=>{const [r,g,b]=rgb(h);return .2126*r+.7152*g+.0722*b;};
ok(rgb(LOOK[1].base)[0]>rgb(LOOK[1].base)[2]*2,'Ferrite: rust');ok(lum(LOOK[2].base)<40&&!LOOK[2].glow,'Ilmenite: black, unlit');ok(!LOOK[1].glow&&LOOK[1].gb===0&&LOOK[2].gb===0,'the two common tiers carry no lit accent');
{const [r,g,b]=rgb(LOOK[3].base),[gr,gg,gb]=rgb(LOOK[3].glow);ok(b>r&&gb>gr*2&&gg>gr*2,'Armalcolite: grey-blue with cyan seams');}
{const [r,g,b]=rgb(LOOK[4].glow);ok(lum(LOOK[4].base)<50&&r>200&&g>80&&g<170&&b<110,'Tranquillityite: dark with red-orange inlays');}
{const [r,g,b]=rgb(LOOK[5].base);ok(lum(LOOK[5].base)>150&&b>g&&r>g,'Selenite: pale silver-violet glass');}
{const [r,g,b]=rgb(LOOK[6].glow);ok(lum(LOOK[6].base)<25&&b>230&&g>200&&r>140&&LOOK[6].gk>0&&[1,2,3,4,5].every(t=>!LOOK[t].gk),'Moonheart: obsidian with a pulsing blue-white core (the only look on the pulse channel)');}
ok([1,2,3,4,5,6].every(t=>LOOK[t].th>=.018&&LOOK[t].th<=.03),'plates are sheets 2 to 3 cm thick, laid on the surface (the old slabs stood 7.5 cm out)');
ok(PL.set([5,5,5,5])===5&&PL.set([6,6,6,6])===6&&PL.set([6,6,5,6])===5&&PL.set([6,6,6,4])===0&&PL.set([4,4,4,4])===0,'a full Selenite or Moonheart set is a set (the 2D view\'s set ring), as plateStats counts it');
ok(plateStats([6,6,5,6]).set===5&&plateStats([4,4,4,4]).set===4,'(the rules\' own set count is the lowest tier)');
ok([1,2,3,4,5,6].every(t=>PL.lookTile(t,false)===t-1)&&PL.lookTile(5,true)===6&&PL.lookTile(6,true)===7&&PL.lookTile(3,true)===2,'eight looks: six minerals, the Selenite set face, the Moonheart set face');
ok(PL.state.cols*PL.state.rows>=16,'each look is drawn twice in the atlas: as a panel and as a long strip (the track guards)');
// ---- 3. the code-built tank ----
const mats={lit:new THREE.MeshBasicMaterial(),shine:new THREE.MeshBasicMaterial(),glow:new THREE.MeshBasicMaterial()};
const bounds=(geos)=>{const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const g of geos){const p=g.attributes.position.array;for(let i=0;i<p.length;i++){const k=i%3;if(p[i]<lo[k])lo[k]=p[i];if(p[i]>hi[k])hi[k]=p[i];}}return {lo,hi};};
const solid=b=>Object.entries(b).filter(([k,g])=>g&&g.attributes&&g.attributes.position&&k!=='glow'&&!/_energy$|_lunar$|_glass$/.test(k)).map(([,g])=>g);
const meshes=o=>{const out=[];if(o)o.traverse(x=>{if(x.isMesh)out.push(x);});return out;};
let built=0;
for(const cls of ['scout','vanguard','titan'])for(let ct=0;ct<3;ct++){
 const H=M3.chassisKit(cls,ct,PAINTS.stock,'#44aaff',[],false),hb=M3.bake(H.k),meta0=JSON.stringify(H.meta),box=bounds(solid(hb));
 for(const low of [false,true])for(let tier=1;tier<=6;tier++){const tag=(low?'LOW ':'HIGH ')+cls+' '+ct+' tier '+tier,ctx={ap:[tier,tier,tier,tier],b:hb,cls,ct,arch:'pulse',wt:ct,low};
  const g=PL.mesh('body',ctx,mats);ok(!!g,tag+': hull plates exist');const ms=meshes(g);
  ok(low?ms.length===1:ms.length>=1&&ms.length<=2,tag+': '+(low?'ONE draw on LOW':'one draw, plus the lit accent on HIGH')+' ('+ms.length+')');
  ok(low||(ms.length===2)===(tier>=3),tag+': a lit accent only from Armalcolite up');
  ok(ms[0].material===mats.lit,tag+': the tank\'s own matte material (no new program)');
  // every sheet the fit found for a slot is drawn: the mesh has a corner at each of the sheet's four corners; and nothing
  // stands outside the hull's own box by more than a plate's thickness
  const P=[];for(const m of ms){const q=m.geometry.attributes.position.array;for(let i=0;i<q.length;i++)P.push(q[i]);}
  const th=LOOK[tier].th,S=[0,1,2].map(sl=>PL.sheets('body',hb,ctx,sl)),n=S.map(x=>x.length),segs=S.map(x=>x.reduce((a,sh)=>a+sh.segs.length,0));let out=0,miss=0;
  for(let i=0;i<P.length;i+=3){for(let k=0;k<3;k++)out=Math.max(out,box.lo[k]-P[i+k],P[i+k]-box.hi[k]);ok(Number.isFinite(P[i]+P[i+1]+P[i+2]),tag+' finite');}
  const near=c=>{for(let i=0;i<P.length;i+=3)if(Math.abs(P[i]-c[0])+Math.abs(P[i+1]-c[1])+Math.abs(P[i+2]-c[2])<.07)return true;return false;};
  const cen=sl=>{const c=[0,0,0];let w=0;for(const sh of S[sl])for(let i=0;i<=8;i++)for(let j=0;j<=8;j++){const q=sh.P(sh.A0+(sh.A1-sh.A0)*i/8,sh.B0+(sh.B1-sh.B0)*j/8);for(let k=0;k<3;k++)c[k]+=q[k];w++;}return c.map(v=>v/w);};
  for(const x of S)for(const sh of x)for(const [a,b2] of [[sh.A0,sh.B0],[sh.A1,sh.B0],[sh.A0,sh.B1],[sh.A1,sh.B1]])if(!near(sh.P(a,b2)))miss++;
  ok(miss===0,tag+': every sheet is drawn, corner to corner ('+n+' sheets, '+miss+' corners missing)');
  ok(out<=th+.006,tag+': inside the hull\'s outline (at most its own thickness proud): '+out.toFixed(4));
  ok(n[0]>=1&&n[1]>=1&&n[1]===n[2]&&segs[1]===segs[2],tag+': FRONT, LEFT and RIGHT are all plated, LEFT and RIGHT with the same plates ('+n+' / '+segs+')');
  const fc=cen(0),lc=cen(1),rc=cen(2);
  ok(Math.abs(fc[2])<.02&&fc[0]>(box.lo[0]+box.hi[0])/2,tag+': FRONT is on the nose, centred: '+fc.map(v=>v.toFixed(2)));ok(lc[2]<-.2&&rc[2]>.2,tag+': LEFT and RIGHT stand on their own sides');
  ok(Math.abs(lc[0]-rc[0])<.02&&Math.abs(lc[1]-rc[1])<.02&&Math.abs(lc[2]+rc[2])<.02,tag+': LEFT and RIGHT mirror each other: '+lc.map(v=>v.toFixed(3))+' / '+rc.map(v=>v.toFixed(3)));built++;}
 ok(JSON.stringify(H.meta)===meta0,cls+' '+ct+': the hull\'s sockets, track and turret height are untouched');
 ok(PL.mesh('body',{ap:[0,0,0,3],b:hb,cls,ct,low:true},mats)===null&&PL.mesh('body',{ap:null,b:hb,cls,ct,low:true},mats)===null,cls+' '+ct+': no hull plates fitted, none drawn');}
for(const [arch,wt] of [...['pulse','twin','siege'].flatMap(a=>[0,1,2].map(t=>[a,t])),['moon',2]]){
 const W=M3.weaponKit(arch,wt,PAINTS.stock,'#44aaff',false,'vanguard',1),wb=M3.bake(W.k),meta0=JSON.stringify(W.meta),box=bounds(solid(wb));
 for(const low of [false,true])for(let tier=1;tier<=6;tier++){const tag=(low?'LOW ':'HIGH ')+arch+' '+wt+' tier '+tier,g=PL.mesh('mount',{ap:[0,0,0,tier],b:wb,cls:'vanguard',ct:1,arch,wt,low},mats),ms=meshes(g);
  ok(!!g&&(low?ms.length===1:ms.length>=1&&ms.length<=2),tag+': TURRET cheek plates, '+(low?'ONE draw on LOW':'one draw plus the lit accent')+' ('+ms.length+')');
  const P=ms[0].geometry.attributes.position.array,th=LOOK[tier].th;let out=0,l=0,r=0;for(let i=0;i<P.length;i+=3){for(let k=0;k<3;k++)out=Math.max(out,box.lo[k]-P[i+k],P[i+k]-box.hi[k]);if(P[i+2]<0)l++;else r++;}
  ok(l>0&&l===r,tag+': a plate on each cheek ('+l+' / '+r+')');ok(out<=th+.006,tag+': inside the weapon\'s outline: '+out.toFixed(4));built++;}
 ok(JSON.stringify(W.meta)===meta0,arch+' '+wt+': muzzle tips untouched');}
ok(built===9*12+10*12,'every chassis and weapon, every tier, HIGH and LOW: '+built);
// M3.plates.on: the one call every view makes
{const H=M3.chassisKit('vanguard',1,PAINTS.stock,'#44aaff',[],false),W=M3.weaponKit('pulse',1,PAINTS.stock,'#44aaff',false,'vanguard',1),hb=M3.bake(H.k),wb=M3.bake(W.k),body=new THREE.Group(),gun=new THREE.Group();
 ok(PL.on({ap:null,cls:'vanguard',ct:1,arch:'pulse',wt:1,low:true},hb,wb,body,gun,mats)===0&&PL.on({ap:[0,0,0,0],cls:'vanguard',ct:1,low:true},hb,wb,body,gun,mats)===0&&!body.children.length&&!gun.children.length,'no plates: nothing is added to the tank');
 ok(PL.on({ap:[6,5,4,3],cls:'vanguard',ct:1,arch:'pulse',wt:1,low:true},hb,wb,body,gun,mats)===2&&body.children.length===1&&gun.children.length===1,'plates: one object beside the hull, one beside the weapon');
 ok(meshes(body).length===1&&meshes(gun).length===1,'LOW: one draw per part');
 ok(PL.on({ap:[6,5,4,3],cls:'vanguard',ct:1,low:true},hb,wb,new THREE.Group(),null,mats)===1,'a hull-only picture gets the hull plates only');}
// ---- 4. a look is UVs only ----
{const V={p:[],n:[],uv:[],m:[],ix:[]};ok(typeof PL.relook==='function','M3.plates.relook exists');
 const g=new THREE.BufferGeometry(),uv=new Float32Array(64*2*2);for(let i=0;i<uv.length;i++)uv[i]=.01+(i%7)*.01;g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(64*2*3),3));
 g.userData.plate={slots:[0,1,2],ranges:[{slot:0,v0:0,v1:64,tier:1,strip:0},{slot:1,v0:64,v1:96,tier:2,strip:0},{slot:1,v0:96,v1:128,tier:2,strip:1}],set:0};const before=Array.from(uv),S=PL.state;
 const done=(()=>{try{return PL.relook({geometry:g},1,PL.lookTile(6,false));}catch(e){return 'needs a canvas: '+e.message;}})();
 if(done===true){const a=g.attributes.uv.array;ok(before.slice(0,128).every((v,i)=>v===a[i]),'the other slot\'s UVs are untouched');const du=a[128]-before[128],dv=a[129]-before[129];ok(Math.abs(du-(5%S.cols-1%S.cols)/S.cols)<1e-6&&Math.abs(dv-(Math.floor(5/S.cols)-Math.floor(1/S.cols))/S.rows)<1e-6,'the slot moved from the Ilmenite tile to the Moonheart tile: '+du+', '+dv);ok(PL.relook({geometry:g},3,0)===false,'a slot that is not on this mesh is refused');}
 else ok(typeof done==='string','relook paints its tile (browser test covers it): '+done);}
console.log('plates: '+checks+' checks OK');
