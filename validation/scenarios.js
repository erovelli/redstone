'use strict';
const assert = require('node:assert/strict');
const catalogue = require('../src/catalogue');
const {D} = require('../src/engine');
const {probes} = require('./probes');
const {trial, action, xyz} = require('./adapter');

// Each entry must have a physical interaction and a concrete outcome. New
// catalogue entries cannot silently inherit a pass from a build-only test.
function scenario(entry,params,options={}){
  const {id}=entry, scene=entry.build(params), {world:w, io}=scene;
  const name=id+Object.values(params).map(x=>'/'+x).join('')+(options.suffix||'');
  const positions=new Map();
  const watch=p=>positions.set(p.join(),p);
  for (const b of w.c.values()){
    watch(xyz(b));
    if (b.t==='piston') for (const n of [1,2]) watch(xyz(b).map((v,i)=>v+n*D[b.d][i]));
  }
  const inputs=[], checks=[];
  const apply=(...a)=>inputs.push(action(...a));
  const check=(tick,b,value)=>checks.push({tick,at:Array.isArray(b)?b:xyz(b),value});
  let ticks=96, warm=48, cycle=false;
  function toggle(b=io.lever, t=1){ apply(t,'toggle',b); }
  function paired(gap=48){
    cycle=true;
    ticks=gap*2;
    if (io.sensor){
      const s=io.sensor;
      apply(1,'step',[s.x,s.y+(id==='hidden-plaque'||id==='hidden-2x2'?-4:4),s.z]);
      apply(gap+1,'press',io.button||io.reset);
    } else {
      toggle(); toggle(io.lever,gap+1);
    }
  }
  const rectangle=(x0,x1,y0,y1,z0,z1,fn)=>{
    for (let x=x0;x<=x1;x++) for (let y=y0;y<=y1;y++) for (let z=z0;z<=z1;z++) fn([x,y,z]);
  };
  switch(id){
    case 'lever-lamp': case 'inverter':
      paired(); check(32,io.lamp,id==='lever-lamp'?'lamp:1':'lamp:0'); break;
    case 'and-gate': case 'or-gate': case 'xor-gate': {
      cycle=true; ticks=128;
      const truth={'and-gate':[0,1,0,0],'or-gate':[1,1,1,0],'xor-gate':[1,0,1,0]}[id];
      for (let i=0;i<4;i++){
        toggle(i%2?io.b:io.a,1+32*i); check(31+i*32,io.lamp,'lamp:'+truth[i]);
      }
      break;
    }
    case 'rs-latch':
      cycle=true; apply(1,'press',io.set); apply(49,'press',io.reset);
      check(40,io.lamp,'lamp:1'); check(90,io.lamp,'lamp:0'); break;
    case 't-flip-flop':
      cycle=true; ticks=144;
      for (let i=0;i<4;i++){
        apply(1+36*i,'press',io.button);
        check(33+36*i,io.lamp,'lamp:'+(1-i%2));
      }
      break;
    case 'sequencer':
      paired();
      for (const [lamp,t] of [[io.p1,10],[io.p2,14],[io.p3,24]]){
        check(t-1,lamp,'lamp:1'); check(t,lamp,'lamp:0');
      }
      break;
    case 'observer-pulse': case 'edge-detector':
      paired(); check(5,io.lamp,'lamp:1');
      check(53,io.lamp,'lamp:'+(id==='observer-pulse'?1:0)); break;
    case 'torch-clock':
      // Start between edges so the settled sample (GT 0) and the first
      // state after the control input (GT 1) are distinct observations.
      warm=50;
      toggle(); toggle(io.lever,49); ticks=160;
      check(40,io.lamp,'lamp:0'); check(55,io.lamp,'lamp:1'); check(74,io.lamp,'lamp:0'); break;
    case 'delay-line':
      paired(64); io.lamps.forEach(b=>check(60,b,'lamp:1')); break;
    case 'comparator-reader':
      ticks=8;
      check(0,io.comp,'comparator:'+params.fill);
      for (let x=2;x<=16;x++) check(0,[x,0,0],'dust:'+Math.max(0,params.fill+2-x));
      break;
    case 'comparator-subtractor': {
      ticks=8;
      const {a,b,mode}=params;
      check(0,io.comp,'comparator:'+(mode==='subtract'?Math.max(0,a-b):a>=b?a:0));
      break;
    }
    case 'sculk-latch':
      paired(64);
      check(4,io.sensor,'sculk:active:8'); check(34,io.sensor,'sculk:cooldown:0');
      check(44,io.sensor,'sculk:inactive:0'); check(60,io.lamp,'lamp:1');
      check(110,io.lamp,'lamp:0'); break;
    case 'plate-reveal':
      cycle=true; apply(1,'stand',io.plate); apply(55,'leave',io.plate);
      check(60,io.plate,'plate:1'); check(61,io.plate,'plate:0');
      scene.covers.forEach(b=>check(30,b,'air')); break;
    case 'shuttle': {
      paired(options.immediate ? 48 : 64);
      rectangle(0,7,0,0,0,1,watch);
      const docked=options.immediate ? 47 : 60;
      check(docked,[4,0,0],'observer:west:0'); check(docked,[7,0,1],'observer:east:0'); break;
    }
    case 'flying-machine': case 'split-door': {
      paired(208);
      const {W,L,zMin,zMax}=scene;
      rectangle(0,W-1,1,2,zMin,zMax,watch);
      rectangle(0,W-1,1,2,id==='split-door'?0:L,2*L-1,p=>check(200,p,'air'));
      break;
    }
    case 'piston-door-2x2':
      paired(); scene.door.forEach(b=>check(36,b,'air')); break;
    case 'hidden-2x2': case 'hidden-plaque':
      paired(options.immediate ? 26 : 96);
      if (options.immediate) ticks=60;
      for (const h of scene.bands){
        rectangle(0,scene.W-1,4,6,h-3,h+4,watch);
        rectangle(0,scene.W-1,id==='hidden-2x2'?0:scene.F-2,scene.F,h,h+1,p=>check(options.immediate?25:90,p,'air'));
      }
      break;
    case 'bulb-toggle':
      cycle=true; ticks=128;
      for (let i=0;i<4;i++){
        toggle(io.lever,1+32*i); check(31+i*32,io.comp,'comparator:'+(i<2?15:0));
      }
      break;
    case 'hopper-transfer':
      toggle(io.lock); toggle(io.lock,45);
      check(0,io.source,'barrel:4'); check(41,io.barrel,'barrel:4'); check(53,io.lamp,'lamp:1'); break;
    case 'dropper-feed':
      ticks=160;
      for (let i=0;i<5;i++){
        apply(1+32*i,'press',io.button); check(4+32*i,io.barrel,'barrel:'+Math.min(4,i+1));
      }
      break;
    case 'pearl-launcher': {
      cycle=true; warm=160;
      const first=scene.items[options.bay??0], wait=options.wait||0;
      if (options.blocked) w.put(first.xc,1,1,'obsidian');
      for (const it of scene.items){
        apply(-115,'pearl',it.home);
        for (let y=0;y<=48;y++) watch([it.xc,y,0]);
      }
      // The UI only chooses the instant of the button press. The game is
      // given the same physical input and simulates all motion independently.
      const sample={...first.pearl};
      for (let gt=0;gt<wait*2;gt++) w.stepProjectile(sample);
      const delay=scene.windowFor({pearl:sample});
      assert(delay>=0,'No launch window');
      const press=1+2*(wait+delay);
      apply(press,'press',first.button);
      ticks=press+81;
      check(press+9,[first.xc,1,1],options.blocked?'obsidian':'air');
      check(press+9,[first.xc,2,1],'slime');
      if (options.blocked) checks.push({tick:press+9,entity:first.i,blocked:true});
      else checks.push({tick:press+68,entity:first.i,hit:true});
      break;
    }
    default: throw Error('No Java Edition scenario for '+id);
  }
  assert(checks.length>0,name+' lacks a functional assertion');
  checks.filter(c=>c.at).forEach(c=>watch(c.at));
  const data=trial(name,scene,inputs,ticks,[...positions.values()],warm);
  return {id,scene,data,cycle,checks,animation:options.animation};
}

// Enumerate the full, finite set of build parameters exposed by the
// catalogue. In particular, exercise the complete 16 × 16 comparator tables.
function combinations(entry){
  let cases=[{}];
  for (const p of entry.params||[]){
    const options=p.options||Array.from({length:p.max-p.min+1},(_,i)=>p.min+i);
    assert(options.includes(p.def),entry.id+' has an unreachable default '+p.key);
    cases=cases.flatMap(values=>options.map(value=>({...values,[p.key]:value})));
  }
  return cases;
}
function scenarios(){
  const results=[];
  for (const e of catalogue.entries){
    for (const params of combinations(e)){
      if (e.id==='pearl-launcher'){
        for (let bay=0;bay<params.items;bay++)
          results.push(scenario(e,params,{bay,wait:bay*2,suffix:'/bay-'+(bay+1)}));
      } else results.push(scenario(e,params,e.id==='lever-lamp'?{animation:{tag:'redstone-switch'}}:{}));
    }
    // Earliest possible reversals in the interactive controls, plus launches
    // after the initial UI warm-up and a long idle period in the test bench.
    if (e.id==='shuttle' || e.id==='hidden-plaque'){
      const params=e.id==='shuttle'?{}:{width:14,bands:1,trigger:'lever'};
      const tag=e.id==='shuttle'?'redstone-carousel':'redstone-panel';
      results.push(scenario(e,params,{immediate:true,suffix:'/immediate-return',animation:{tag}}));
    }
    if (e.id==='pearl-launcher'){
      for (const wait of [4,500])
        results.push(scenario(e,{items:1},{wait,suffix:'/idle-'+wait}));
      results.push(scenario(e,{items:1},{blocked:true,suffix:'/blocked'}));
      // Identical pre-roll for every pitch. Translation of a single animated
      // tile is allowed only after all six bays agree, including at the ends.
      for (let bay=0;bay<6;bay++){
        const wait=4;
        results.push(scenario(e,{items:6},{
          bay,wait,suffix:'/ui-'+(bay+1),animation:{tag:'redstone-nav',bay,start:2*wait}
        }));
      }
    }
  }
  results.push(...probes());
  assert.equal(new Set(results.map(c=>c.data.name)).size,results.length);
  assert.deepEqual(new Set(results.map(c=>c.id)),new Set(catalogue.entries.map(e=>e.id)));
  return results;
}
module.exports={scenarios};
