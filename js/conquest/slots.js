/* LUNAR Conquest — the one model list of the code-built world (Session 5E-2d1; the pattern of js/assets/meshy-v1/manifest.json).
 * Every code-drawn building and prop kind of the Conquest world and town has a stable slot id here.
 *   size   [width x, height y, depth z] in metres: the box a model must fit (a placement may pass its own w / d / h)
 *   fit    how a replacement model sits in the box: "contain" = uniform scale to fit the box, centred, standing on the ground
 *   solid  where collision comes from (never from a model): the shared world / plot rule named here
 *   model  null = the code-built model (js/conquest/kit/*.js). A Meshy item id from js/assets/meshy-v1/manifest.json here
 *          (for example "town-storage") replaces the code-built model at load with no other code change.
 *   h      optional: the placement height the code-built model is drawn for when it is not the box height (a dam's crest
 *          under its control hut, a block's walls under its roof kit); a replacement model still fits the whole box
 *   code   optional: slots whose HIGH model is already the owner's Meshy item keep a code-built LOW / loading stand-in
 * Presentation only. */
(function(root){
'use strict';
const S=(faction,label,size,solid,extra)=>Object.assign({faction,label,size,fit:'contain',solid:solid||'none',model:null},extra||{});
root.ConquestSlots={version:1,items:{
 // ---- military: the Refuge (ConquestStyle.refuge) ----
 'refuge-habitat':S('military','Refuge habitat pod',[16.6,11.6,16.6],'world disc r7.8'),
 'refuge-processor':S('military','Oxygen processor tower',[25.4,146,25.4],'world disc r12 (placement h = tower height)'),
 'refuge-pipe':S('military','Processor pipe bridge',[6,3,3],'none (overhead, 8 m clear)'),
 'refuge-terminal':S('military','Supply terminal',[12,8,12],'none'),
 'refuge-solar':S('military','Refuge solar array',[14.4,5,9.4],'none'),
 'refuge-lamp':S('military','Refuge light pylon',[1.8,7.4,1.8],'inside a habitat disc'),
 'relay-mast':S('military','Relay mast',[1.6,9.6,1.6],'none'),
 // ---- military: the viaduct (ConquestStyle.viaduct) ----
 'viaduct-segment':S('military','Viaduct girder and curbs (4 m)',[4,2.4,18.4],'world deck (the drive surface is drawn from deckAt)'),
 'viaduct-pier':S('military','Viaduct pier',[3.6,24,3.6],'world pier (placement h = pier height)'),
 'viaduct-lamp':S('military','Viaduct light post',[1,4.2,1.6],'none'),
 'viaduct-gantry':S('military','Viaduct sign gantry',[1,4.6,6],'none'),
 // ---- military: Command Base I-V in the world (ConquestStyle.commandBase) ----
 'base-pad':S('military','Command Base pad',[38,2.6,34],'none (drivable)'),
 'base-wall':S('military','Command Base perimeter wall',[6,5,35],'base rule baseBlocked (placement d = length)'),
 'base-gate':S('military','Command Gate arch and flank bastions',[40.8,12,6],'base rule baseBlocked (corner towers)'),
 'base-hangar':S('military','Command Base hangar',[16,8,16],'base rule baseBlocked'),
 'base-reactor':S('military','Command Base reactor',[16,12,16],'base rule baseBlocked (r8)'),
 'base-tower':S('military','Command Base gun tower',[8,14,8],'base rule baseBlocked (8x8)'),
 'base-module':S('military','Command Base module',[4,9,4],'on the back wall line'),
 'base-spire':S('military','Command tower (tier V)',[8,34,8],'on the back wall line'),
 'base-kiosk':S('military','Build terminal',[2.2,5,1.8],'none'),
 'veteran-monument':S('military','Field veteran monument',[3,5.8,3],'none'),
 // ---- military: the frontier wall and the terraformers' works ----
 'frontier-wall':S('military','Frontier wall run',[13,6,3.4],'colony lot (placement w = length)'),
 'frontier-watch':S('military','Frontier watchtower',[6.6,13.2,6.6],'colony lot'),
 'frontier-gate':S('military','Frontier gate tower',[5,9.4,5],'colony lot'),
 'atmo-pylon':S('military','Atmosphere pylon',[3.6,15.2,3.6],'none'),
 'dam':S('military','Reservoir dam',[66,12.6,5],'world water rule (placement w = length, h = crest height)',{h:9}),
 'creek-bridge':S('military','Creek bridge span',[18,2.2,7.2],'world deck (the drive surface follows deckAt)'),
 'ice-rig':S('military','Ice-mining drill rig',[5,9.6,5],'none'),
 'rail-pylon':S('military','Monorail pylon',[2.2,12.4,2.2],'none'),
 'rail-beam':S('military','Monorail beam (8 m)',[8,1.4,1.2],'none'),
 'rail-train':S('military','Monorail train',[22.4,3,2.8],'none (moving)'),
 // ---- settlers: the colony (ConquestStyle.colonyWorld) ----
 'settler-home':S('settler','Settler dome home',[9,7.6,9],'colony lot'),
 'settler-hall':S('settler','Meeting hall',[10,13.5,8],'colony lot'),
 'settler-block':S('settler','Habitat block',[10,15,8],'colony lot (placement h = wall height; the roof kit stands above it)',{h:12.2}),
 'settler-shop':S('settler','Market workshop',[10,5.6,7],'colony lot'),
 'settler-barn':S('settler','Workshop barn',[16,9.6,11],'colony lot'),
 'settler-water-tower':S('settler','Water tower',[6,30,6],'colony lot'),
 'settler-greenhouse':S('settler','Greenhouse',[16,5.2,8],'colony lot'),
 'settler-silo':S('settler','Grain silo',[7,13.4,7],'colony lot'),
 'settler-turbine':S('settler','Wind turbine mast',[3,20,3],'colony lot'),
 'settler-rotor':S('settler','Wind turbine rotor',[18,18,1],'none (turning)'),
 'settler-solar':S('settler','Farm solar rack',[8,2.4,4],'colony lot'),
 'settler-plaza':S('settler','Market square',[20,.9,20],'none (drivable)'),
 'settler-pen':S('settler','Livestock pen',[14,1.4,10],'none'),
 'settler-lamp':S('settler','Street lamp',[.6,6.2,3.6],'none'),
 'settler-pole':S('settler','Power pole',[2.6,9.2,.4],'none'),
 'settler-fence':S('settler','Field fence (4 m)',[4,1.3,.3],'none'),
 'settler-rover':S('settler','Settler rover',[3.4,2.3,2],'none (moving)'),
 'settler-person':S('settler','Settler',[.6,1.8,.6],'none (moving)'),
 'livestock':S('settler','Engineered livestock',[1.9,1.5,.9],'none (moving)'),
 'bird':S('nature','Bird',[2.2,.4,.6],'none (moving)'),
 'hopper':S('nature','Hopper',[.6,.7,.7],'none (moving)'),
 // ---- frontier dressing (ConquestStyle.frontierWorld) ----
 'tank-wreck':S('wreck','Overgrown tank wreck',[5.8,2.6,3.8],'none'),
 'sandbags':S('wreck','Sandbag line (4 m)',[4,1,1.3],'none'),
 'barbed-wire':S('wreck','Barbed wire (3 m)',[3,1.5,1.1],'none'),
 'pipeline':S('wreck','Rusted pipeline (6 m)',[6,1.8,1.2],'none'),
 'crane-wreck':S('wreck','Abandoned crane',[4,9,7],'none'),
 'drill-wreck':S('wreck','Abandoned drill machine',[5,5,3],'none'),
 // ---- nature: rocks, growths, trees, flora (ConquestStyle.props / flora / terraWorld) ----
 'rock':S('nature','Moon rock',[2,1,2],'world rock ellipse (unit shape, scaled per rock)'),
 'rock-moss':S('nature','Mossy rock',[2,1,2],'world rock ellipse (unit shape, scaled per rock)'),
 'crystal-growth':S('nature','Crystal growth',[2,1,2],'none (passable, at most 1.45 m)'),
 'fungus-growth':S('nature','Fungus growth',[1.8,1,1.8],'none (passable, at most 1.3 m)'),
 'tree-conifer':S('nature','Wind-bent conifer',[4.6,7.6,4.6],'forest canopy rule'),
 'tree-broadleaf':S('nature','Broadleaf tree',[4.6,6.8,4.6],'forest canopy rule'),
 'tree-dead':S('nature','Dead tree',[3.8,7.2,3.8],'forest canopy rule'),
 'tree-far':S('nature','Tree (far LOD)',[4.4,7.2,4.4],'forest canopy rule'),
 'scrub':S('nature','Hardy scrub',[1.7,1,1.7],'none'),
 'flower-patch':S('nature','Flower patch',[.9,.5,.9],'none'),
 'fern':S('nature','Fern',[2,1,2],'none'),
 'crystal-sprout':S('nature','Crystal sprout',[.7,1.5,.7],'none'),
 'moss-cushion':S('nature','Moss cushion',[2,.35,1.6],'none'),
 'burnt-stump':S('nature','Burnt stump',[.6,1.2,.6],'none'),
 'grass-tuft':S('nature','Grass clump',[.7,.8,.7],'none'),
 'bio-node':S('nature','Bio-flora node (ready)',[1.4,1.2,1.4],'none'),
 'bio-node-dim':S('nature','Bio-flora node (regrowing)',[1.2,1.1,1.2],'none'),
 'ice-block':S('nature','Ice block',[2.4,3,2.4],'none'),
 'ore-fe':S('nature','Ferrite Regolith deposit',[2.6,1.2,2.6],'none'),
 'ore-il':S('nature','Ilmenite deposit',[2.4,1.9,2.4],'none'),
 'ore-ar':S('nature','Armalcolite deposit',[2.6,2.4,2.6],'none'),
 'ore-tq':S('nature','Tranquillityite deposit',[2.8,2.4,2.8],'none'),
 'ore-starter':S('nature','Starter vein',[4,4.8,4],'none'),
 'ore-spent':S('nature','Spent deposit',[1.8,.4,1.6],'none'),
 'meteor':S('nature','Strike meteor',[17.8,18,3.4],'none (moving; the head is at the origin)'),
 'strike-crater':S('nature','Meteor Strike crater',[17.4,2.2,17.4],'none'),
 // ---- Parasite structures (owner, Nov 21: greedy humans, not aliens; stolen machines, the red growth is the only organic part) ----
 'hive':S('parasite','Parasite hive (growth nest on a captured installation)',[22,13.6,16],'world box 22 x 16'),
 'hive-mast':S('parasite','Hive mast',[4.2,20.4,4.2],'world disc r2'),
 'cover-wall':S('parasite','Raid cover wall',[18,5,3],'world raid obstacle box (placement w, d, h)'),
 'raid-spire':S('parasite','Raid spire',[8.8,7.4,7.6],'none'),
 'par-battery':S('parasite','Plasma battery (o.part: base | gun)',[6.7,11.6,5.8],'none (the sim owns the hitbox)'),
 'portal-gate':S('parasite','Portal gate (o.state: dormant | open | suppressed)',[16,14.6,6.2],'none (scenery until Session 7)'),
 // ---- Parasite units (Session 5E-2d2). o.part: hull | gun (the gun turns at the model's pivot); o.town: the light model the
 //      town raid instances; o.cmd: a general's doctrine (shield | ambush | artillery | carrier | plasma). The sim owns every hitbox ----
 'par-raider':S('parasite','Scavenger (interceptor)',[2.9,2.6,5.4],'none (moving; the sim owns the hitbox)'),
 'par-breacher':S('parasite','Siphon (oxygen saboteur)',[4,4.3,6.2],'none (moving; the sim owns the hitbox)'),
 'par-sentinel':S('parasite','Hoard Fortress (heavy)',[5.6,6,8.6],'none (moving; the sim owns the hitbox)'),
 'par-command':S('parasite','Warlord (fire coordinator)',[4.7,6.6,5.8],'none (moving; the sim owns the hitbox)'),
 'par-swarm':S('parasite','Grabber (swarm buggy)',[1.7,1.4,2.4],'none (moving; the sim owns the hitbox)'),
 'par-brute':S('parasite','Wrecker (wall breaker)',[5.4,4.6,8],'none (moving; the sim owns the hitbox)'),
 'par-drone':S('parasite','Stolen drone',[2.8,1.2,3],'none (flying)'),
 // ---- Parasite dropships (o.part: hull | ramp; o.wreck: the shot-down hulk; o.seed patches each raid's ships differently) ----
 'par-shuttle':S('parasite','Scavenger shuttle (light dropship)',[14.3,6.5,16.5],'none (flying)'),   // 5E-2d2 critic round 2: 1.4 x its first size (it was about 65 px on a phone and got lost among the boulders)
 'par-hauler':S('parasite','Heavy hauler (dropship with a ramp; the box holds it with the ramp raised)',[16.2,10.3,26],'none (flying)'),
 // ---- the Lunar Defense Force post (scenery until Session 7; o.seed varies each post) ----
 'ldf-post':S('military','LDF post',[8,12,8],'none (scenery until Session 7)'),   // 5E-2d2 critic round 2: 12 m tall (it was 7): every post carries the tall signature mast with the searchlight lantern; the footprint is unchanged
 'loot-cache':S('prop','Loot cache',[2.4,1.6,1.8],'none'),
 // ---- the four consumables (the 64 px HUD / drop icons are rendered from these: dev/tests/conquest-item-sprites.py) ----
 'item-repair':S('prop','Repair Kit',[1.1,.9,.8],'none'),
 'item-shield':S('prop','Shield Cell',[.8,1.2,.8],'none'),
 'item-scanner':S('prop','Scanner Charge',[1,1,1],'none'),
 'item-decoy':S('prop','Decoy Beacon',[.9,1.3,.9],'none'),
 'wreck-cache':S('prop','Wreck salvage',[3,1.6,2.2],'none'),
 'sector-flag':S('prop','Sector flag mast',[2.6,8,1],'none'),
 // ---- the town (ConquestTownKit): the eight buildings with no Meshy model ----
 'town-foundry':S('town','Foundry',[12,9,12],'plot footprint 3x3'),
 'town-biodome':S('town','Biodome',[12,7,12],'plot footprint 3x3'),
 'town-hangar':S('town','Hangar',[16,7,12],'plot footprint 4x3'),
 'town-helium':S('town','Helium-3 extractor',[8,11.5,8],'plot footprint 2x2'),
 'town-radar':S('town','Radar station',[8,6,8],'plot footprint 2x2'),
 'town-radar-dish':S('town','Radar dish (turning)',[4.4,2.4,4.4],'none (turning)'),
 'town-uplink':S('town','Uplink mast',[8,15,8],'plot footprint 2x2'),
 'town-trophy':S('town','Trophy Hall',[12,7,12],'plot footprint 3x3'),
 'town-gate':S('town','Town gate',[4,4,4],'plot footprint 1x1'),
 // ---- the town: the six buildings whose HIGH model is the owner's Meshy item (a code-built LOW / loading stand-in remains) ----
 'town-cc':S('town','Command Center',[16,14,16],'plot footprint 4x4',{model:'town-cc',code:'low'}),
 'town-refinery':S('town','Refinery',[12,11,16],'plot footprint 3x4',{model:'town-refinery',code:'low'}),
 'town-storage':S('town','Storage depot',[12,6,12],'plot footprint 3x3',{model:'town-storage',code:'low'}),
 'town-reactor':S('town','Reactor',[12,8,12],'plot footprint 3x3',{model:'town-reactor',code:'low'}),
 'town-shield':S('town','Shield generator',[8,9,8],'plot footprint 2x2',{model:'town-shield',code:'low'}),
 'town-lab':S('town','Science Lab',[12,7,12],'plot footprint 3x3',{model:'town-lab',code:'low'}),
 // ---- the town: turrets (one slot each: pedestal + turning head). Five are code-built at every quality; six are the owner's Meshy items on HIGH ----
 'town-missile':S('town','Missile turret',[4,3.4,4],'plot footprint 1x1'),
 'town-mortar':S('town','Mortar turret',[4,3.8,4],'plot footprint 1x1'),
 'town-flame':S('town','Flame turret',[4,2.8,4.4],'plot footprint 1x1'),
 'town-siege':S('town','Siege turret',[8,2.9,10],'plot footprint 2x1 (the barrel overhangs as it turns)'),
 'town-lasercannon':S('town','Laser cannon turret',[8,2.7,4.6],'plot footprint 2x1'),
 'town-cannon':S('town','Cannon turret',[4,2.4,9],'plot footprint 1x1 (the barrel overhangs as it turns)',{model:'town-cannon',code:'low'}),
 'town-mg':S('town','Machine-gun turret',[4,2.2,7.4],'plot footprint 1x1 (the barrels overhang as it turns)',{model:'town-mg',code:'low'}),
 'town-laser':S('town','Laser turret',[4,3,4.4],'plot footprint 1x1',{model:'town-laser',code:'low'}),
 'town-rocket':S('town','Rocket turret',[4,3.4,4],'plot footprint 1x1',{model:'town-rocket',code:'low'}),
 'town-tesla':S('town','Tesla turret',[8,4.6,4],'plot footprint 2x1',{model:'town-tesla',code:'low'}),
 'town-railgun':S('town','Railgun turret',[8,2.7,9.4],'plot footprint 2x1 (the rails overhang as it turns)',{model:'town-railgun',code:'low'}),
 // ---- the town: walls, settler homes and decorations ----
 'town-wall':S('town','Town wall cell',[4.2,4,4.2],'plot wall cell (placement ore, level)'),
 'town-post':S('town','Wall corner post',[1.9,5.6,1.9],'none (on a wall cell)'),
 'town-rubble':S('town','Ruined wall cell',[4,1.4,4],'none'),
 'town-home-dome':S('settler','Town home: dome',[7,5,7],'plot home lot 2x2'),
 'town-home-block':S('settler','Town home: block',[7,7.2,7],'plot home lot 2x2'),
 'town-home-tower':S('settler','Town home: water tower',[7,10,7],'plot home lot 2x2'),
 'town-home-green':S('settler','Town home: greenhouse',[7,3.6,7],'plot home lot 2x2'),
 'town-home-shop':S('settler','Town home: market stall',[7,4.2,7],'plot home lot 2x2'),
 'town-person':S('settler','Town crew',[.5,1.5,.5],'none (moving)'),
 'town-rover':S('settler','Town rover',[1.6,1.5,2.2],'none (moving)'),
 'decor-lamps':S('town','Decoration: lamp',[.6,3.6,.6],'none'),
 'decor-crates':S('town','Decoration: crates',[1.9,1,1.4],'none'),
 'decor-antenna':S('town','Decoration: antenna',[.6,5.4,.6],'none'),
 'decor-plants':S('town','Decoration: planter',[1.6,1.5,1.2],'none'),
 'decor-statue':S('town','Decoration: statue',[1.7,3,1.7],'none'),
 'decor-flags':S('town','Decoration: flags',[2.2,3.7,.3],'none')
}};
})(typeof globalThis!=='undefined'?globalThis:window);
