// Session 6B-V1, B (owner brief docs/conquest/audit/SESSION_06BV1_BRIEF.md): the six LIVE hazard finishes in battle. No browser.
//  1. their data lives in its own table keyed by fx (js/graphics.js LiveFinish.T), not in the PAINTS lines
//  2. each of the six animates: the shared shape list (the code-built tank and the 2D view) changes over time, and the shader
//     pattern of each finish reads the clock
//  3. LOW is lighter but lit; reduced motion holds one frame
//  4. fair: light on the surface only (no vertex is moved, nothing is discarded or made see-through, the shapes stay inside the
//     deck, the lit area is a small part of it: never a wash of colour), one clock for every viewer (the wall clock, no random)
//  5. the simulation, the server and PvP never read it
//  6. none can be bought or granted: still only:'soon' with no price field; the purchase path, the loadout check and the phone
//     save migration all refuse them (dev/tests/arcade-weather.mjs holds the same line for the server's migration)
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {createContext,runInContext} from 'node:vm';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
let checks=0;const ok=(c,m)=>{checks++;assert.ok(c,m);};
const c=createContext({console,Math,Date,performance:{now:()=>0}});c.globalThis=c;
runInContext(read('js/rules.js')+';globalThis.R={PAINTS,ecoGrant,ecoPrice,ecoLoadout,ecoNorm,BOT_PAINTS:typeof BOT_PAINTS!=="undefined"?BOT_PAINTS:[]};',c);
runInContext(read('js/graphics.js')+';globalThis.LF=LiveFinish;',c);
const {PAINTS,ecoGrant,ecoPrice,ecoLoadout,ecoNorm,BOT_PAINTS}=c.R,LF=c.LF;
// ---- 1. the table ----
const live=Object.keys(PAINTS).filter(k=>k.endsWith('_live'));
ok(live.length===6&&['scorch','maglev','arc','vent','devil','grid'].every(k=>live.includes(k+'_live')),'the six LIVE finishes: '+live);
const FX={scorch:'embers',maglev:'rail',arc:'arcs',vent:'steam',devil:'dust',grid:'scan'};
for(const k of live){const P=PAINTS[k],base=k.slice(0,-5);
 ok(P.fx===FX[base]&&P.live===base&&PAINTS[base]&&PAINTS[base].only==='hazard','PAINTS.'+k+' is the LIVE version of the earned '+base+' and names its effect: '+P.fx);
 ok(Object.keys(P).every(f=>['n','hull','tur','trim','shine','only','live','fx','soon'].includes(f)),'PAINTS.'+k+' carries no animation data (only the fx key): '+Object.keys(P));
 ok(LF.T[P.fx]&&LF.of(P.fx)===LF.T[P.fx],'LiveFinish.T has a row for '+P.fx);}
ok(Object.keys(LF.T).sort().join()===Object.values(FX).sort().join(),'exactly six rows, keyed by fx: '+Object.keys(LF.T));
ok(new Set(Object.values(LF.T).map(r=>r.id)).size===6&&Object.values(LF.T).every(r=>Number.isInteger(r.id)&&r.id>=1&&r.id<=6),'each row has its own shader id 1..6');
for(const [fx,r] of Object.entries(LF.T)){ok(/^#[0-9a-f]{6}$/.test(r.a)&&/^#[0-9a-f]{6}$/.test(r.b),fx+' colours');ok(r.gain>0&&r.low>0&&r.low<r.gain||fx==='arcs'||fx==='scan'?r.low>0&&r.low<=r.gain:false,fx+': LOW is lighter than HIGH but still lit ('+r.low+' / '+r.gain+')');}
ok(Object.values(LF.T).filter(r=>r.low<r.gain).length===6,'every finish is drawn lighter on LOW');
// the store card and the tank use one colour: the entry's trim is the table's main colour. Two exceptions, both from the
// brief's fairness line ("never looks like ... a team colour"), which outranks matching the card (Checkpoint 53, critic round 2):
// Arc Charge's card is the pilot team's blue and Laser Grid's is the enemy team's red (TC in js/game.js), so on the tank the
// arcs are white-violet and the grid magenta-violet. Held here: neither of the two is close to a team colour.
const hue=h=>{const r=parseInt(h.slice(1,3),16)/255,g=parseInt(h.slice(3,5),16)/255,b=parseInt(h.slice(5,7),16)/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;if(d<1e-6)return {h:0,s:0};let H=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;H=(H*60+360)%360;return {h:H,s:d/mx};};
const hd=(a,b)=>{const d=Math.abs(a-b)%360;return Math.min(d,360-d);},TEAM=['#4d9fff','#ff4d5e'];
ok(TEAM.every(c=>read('js/game.js').includes(c)),'the two team colours are still '+TEAM);
for(const k of live){const a=LF.T[PAINTS[k].fx].a,X=hue(a);
 if(k==='arc_live'||k==='grid_live')ok(a.toLowerCase()!==PAINTS[k].trim.toLowerCase()&&TEAM.every(c=>X.s<.3||hd(X.h,hue(c).h)>=40),k+': on the tank its light is not a team colour ('+a+', hue '+X.h.toFixed(0)+', saturation '+X.s.toFixed(2)+')');
 else ok(PAINTS[k].trim.toLowerCase()===a.toLowerCase(),'the tank\'s '+k+' light is the store card\'s colour ('+PAINTS[k].trim+' / '+a+')');}
// ---- 2. each animates ----
const times=[];for(let i=0;i<48;i++)times.push(i*.085+.01);
for(const fx of Object.keys(LF.T)){
 const frames=times.map(t=>JSON.stringify(LF.shapes(fx,t)));ok(new Set(frames).size>=12,fx+' animates: '+new Set(frames).size+' different frames of 48 in 4 s');
 let lit=0,maxArea=0;for(const t of times){const S=LF.shapes(fx,t);ok(S.length<=8,fx+': at most eight shapes');if(S.length)lit++;let area=0;
  for(const s of S){ok(s.every(Number.isFinite),fx+' finite');ok(s[0]>-.15&&s[0]<1.15&&Math.abs(s[1])<=1,fx+': a shape stays on the deck: '+s);area+=4*s[2]*s[3];}
  maxArea=Math.max(maxArea,area/2);}
 ok(lit>=(fx==='arcs'?10:fx==='rail'?20:44),fx+' is seen most of the time ('+lit+' of 48 frames lit)');
 ok(maxArea<.4,fx+': the light is a detail on the tank, never a wash of colour over it ('+maxArea.toFixed(3)+' of the deck)');}
const g=LF.glsl;
for(let id=1;id<=5;id++)ok(new RegExp('id=='+id+'\\)\\{[^}]*\\bt\\b').test(g),'the shader pattern '+id+' reads the clock');
ok(/\}else\{[^}]*6\.2831853\*t\/2\.2/.test(g),'the scan line sweeps on the clock');
ok(g.includes('if(uLive.x<.5)return vec4(0.);'),'a tank without a LIVE finish gets no light at all (same program, zero work shown)');
// ---- 3. LOW and reduced motion ----
{const U={uLive:{value:{y:1.3},low:1}};LF.low(U);ok(U.uLive.value.y===-1,'LOW: the gain is the row\'s LOW gain, flagged for the lighter pattern');const U0={uLive:{value:{y:0},low:0}};LF.low(U0);ok(U0.uLive.value.y===0,'LOW leaves a tank without a LIVE finish alone');}
ok(/lite=step\(uLive\.y,0\.\)/.test(g)&&(g.match(/\(1\.-lite\)/g)||[]).length>=2,'LOW drops the second layers (the trail behind the chevrons, the bolt\'s fork, the glints, the faint always-on grid)');
LF.hold(2.5);LF.tick();ok(LF.clock.value===2.5,'tests and captures can hold the clock');LF.hold();
{const c2=createContext({console,Math,Date,matchMedia:()=>({matches:true})});c2.globalThis=c2;runInContext(read('js/graphics.js')+';globalThis.LF=LiveFinish;',c2);c2.LF.tick();const a=c2.LF.clock.value;c2.LF.tick();ok(a===1.24&&c2.LF.clock.value===1.24,'reduced motion: one still frame of the pattern');}
// ---- 4. fair ----
ok(!/gl_Position|transformed|discard|gl_FragDepth|\.a\s*=|alpha/i.test(g.replace(/\/\/[^\n]*/g,'')),'the finish only adds light to the surface: no vertex moved, nothing discarded, no transparency');
const meshy=read('js/meshy3d.js'),m3=read('js/models3d.js'),gfx=read('js/graphics.js');
ok(/vMeshyP=pos;|vMeshyP=position;/.test(meshy)&&(meshy.match(/vMeshyP/g)||[]).length<=6,'the vertex shader only passes the surface point on (no displacement)');
ok(/const now=Date\.now\(\)/.test(gfx)&&/\(now%\(WRAP\*1000\)\)\/1000/.test(gfx)&&!/Math\.random/.test(gfx.slice(gfx.indexOf('const LiveFinish'),gfx.indexOf('draw2d'))),'one wall clock for every viewer, nothing random');
ok(Math.abs(LF.WRAP/1.9-Math.round(LF.WRAP/1.9))<1e-6&&Math.abs(LF.WRAP/2.2-Math.round(LF.WRAP/2.2))<1e-6&&Math.abs(LF.WRAP/3.2-Math.round(LF.WRAP/3.2))<1e-6,'the clock wraps on a whole number of rail, scan and swirl cycles');
ok(!BOT_PAINTS.some(p=>p.endsWith('_live')),'no bot wears a LIVE finish');
// ---- 5. the simulation, the server and PvP never read it ----
const SIM=['js/game.js','js/match.js','js/proof.js','js/rules.js','js/net.js','js/pvp.js','js/range.js','js/conquest/combat.js','js/conquest/world.js','js/conquest/authority.js'].filter(f=>fs.existsSync(path.join(root,f)));
ok(SIM.length>=6,'simulation sources found: '+SIM.length);
for(const f of SIM){const s=read(f);ok(!/LiveFinish/.test(s),f+' never reads the LIVE finish module');ok(!/\.fx\s*===|PAINTS\[[^\]]+\]\.fx|paint\.fx|\.live\b\s*===/.test(s)||f==='js/rules.js'&&!/PAINTS\[[^\]]+\]\.fx/.test(s),f+' never branches on a finish\'s effect');}
for(const f of fs.readdirSync(path.join(root,'worker/src')).filter(f=>f.endsWith('.js'))){const s=read('worker/src/'+f);ok(!/LiveFinish|meshyLive|uLive/.test(s),'worker/src/'+f+' has no LIVE finish code');}
ok(['js/graphics.js','js/meshy3d.js','js/models3d.js','js/render.js'].every(f=>/LiveFinish/.test(read(f))),'the drawing code is where it is read');
// ---- 6. none can be bought or granted ----
const X={day:20000,week:2857,pk:'t',rnd:()=>.5};
for(const k of live){const P=PAINTS[k];
 ok(P.only==='soon'&&P.ton===undefined&&P.stars===undefined&&P.cost===undefined&&P.price===undefined,k+': not on sale (only:\'soon\', no price field)');
 let S=ecoNorm({});const before=JSON.stringify(S.paints);
 let price=null;try{price=ecoPrice(S,{kind:'paint',id:k},X);}catch(e){price=null;}ok(!price,k+': the price list has no price for it: '+JSON.stringify(price));
 try{ecoGrant(S,{kind:'paint',id:k,price:P.soon&&P.soon.ton},X);}catch(e){}ok(JSON.stringify(S.paints)===before&&!S.paints[k],k+': a paid delivery of it grants nothing');
 const L=ecoLoadout(S,{paint:k});ok(L.paint==='stock',k+': a pilot who does not own it cannot wear it into a match: '+L.paint);}
// the control: the same delivery call does grant a finish that is on sale, so the refusals above are real
{const sold=Object.keys(PAINTS).find(k=>PAINTS[k].stars&&!PAINTS[k].only),S=ecoNorm({});ok(!!sold,'a finish on sale exists for the control');ecoGrant(S,{kind:'paint',id:sold,price:PAINTS[sold].ton},X);ok(S.paints[sold]===1,'control: a paid delivery of '+sold+' grants it');}
const grantSites=(read('js/rules.js')+read('js/core.js')+read('js/ui.js')+read('js/game.js')).match(/paints(?:\.|\[['"])[a-z]+_live/g);
ok(!grantSites,'no code names a LIVE finish as owned: '+grantSites);
ok(!/_live/.test(read('worker/src/eco.js'))&&/only === "soon"\)\) delete S\.paints\[k\]/.test(read('worker/src/eco.js')),'the server strips any LIVE finish a phone save claims');
console.log('live-finish: '+checks+' checks OK');
