'use strict';
const {HL,OPP} = require('../src/engine');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');

const dir={N:'north',E:'east',S:'south',W:'west',U:'up',D:'down'};
const staticTypes={wall:'obsidian',wallb:'stone_bricks',ground:'stone',planks:'oak_planks',wool:'white_wool',
  rblock:'redstone_block',soulsand:'soul_sand'};
const count=b=>b.stacks.reduce((sum,n)=>sum+n,0);

function simulated(b,w){
  if (!b) return 'air';
  let state, start=b.mv?.t, motion=start>=w.t-1 ? b.mv.d : null;
  const on=Number(!!b.on);
  switch (b.t){
    case 'piston':
      state=(b.s?'sticky_':'')+'piston:'+dir[b.d]+':'+Number(!!b.ext);
      if (!b.ext && b.mvAt>=w.t-1){ motion=OPP[b.d]; start=b.mvAt; }
      break;
    case 'head':
      state='head:'+dir[b.d]+':'+(b.s?'sticky':'normal');
      if (b.p?.mvAt>=w.t-1){ motion=b.d; start=b.p.mvAt; }
      break;
    case 'water': return w.bubbleColumn(b.x,b.y,b.z)?'bubble_column':'water';
    case 'lever': case 'plate': case 'button': return b.t+':'+on;
    case 'dust': return 'dust:'+b.lvl;
    case 'lamp': case 'torch': state=b.t+':'+Number(!!b.lit); break;
    case 'observer': state='observer:'+dir[b.d]+':'+on; break;
    case 'repeater': return 'repeater:'+on+':'+Number(!!b.locked);
    case 'comparator': return 'comparator:'+(b.out||0);
    case 'bulb': state='bulb:'+on+':'+Number(!!b.lit); break;
    case 'noteblock': state='note:'+b.pitch+':'+on; break;
    case 'sculk': return 'sculk:'+(b.state==='active'?'active':b.state==='cool'?'cooldown':'inactive')+':'+b.out;
    case 'barrel': return 'barrel:'+count(b);
    case 'dropper': return 'dropper:'+on+':'+count(b);
    case 'hopper': return 'hopper:'+Number(!b.locked)+':'+count(b);
    default: state=staticTypes[b.t]||b.t;
  }
  return motion ? state+'@'+dir[motion]+':'+(w.t-start) : state;
}

const cache=new Map(), properties=new Map();
function observed(raw){
  if (cache.has(raw)) return cache.get(raw);
  const [block,extra,progress,moving]=raw.slice(10).split('/');
  const [base,attrs]=block.replace(']','').split('[');
  const a=Object.fromEntries((attrs||'').split(',').map(pair=>pair.split('=')));
  properties.set(raw,a);
  const on=Number(a.powered==='true'),lit=Number(a.lit==='true');
  let value;
  switch (base){
    case 'moving_piston': value=observed(moving)+'@'+extra+':'+Number(progress); break;
    case 'piston': case 'sticky_piston': value=base+':'+a.facing+':'+Number(a.extended==='true'); break;
    case 'piston_head': value='head:'+a.facing+':'+a.type; break;
    case 'redstone_wire': value='dust:'+a.power; break;
    case 'redstone_lamp': value='lamp:'+lit; break;
    case 'redstone_wall_torch': case 'redstone_torch': value='torch:'+lit; break;
    case 'stone_button': value='button:'+on; break;
    case 'lever': value='lever:'+on; break;
    case 'stone_pressure_plate': value='plate:'+on; break;
    case 'observer': value='observer:'+a.facing+':'+on; break;
    case 'repeater': value='repeater:'+on+':'+Number(a.locked==='true'); break;
    case 'comparator': value='comparator:'+extra; break;
    case 'waxed_copper_bulb': value='bulb:'+on+':'+lit; break;
    case 'note_block': value='note:'+a.note+':'+on; break;
    case 'sculk_sensor': value='sculk:'+a.sculk_sensor_phase+':'+a.power; break;
    case 'barrel': value='barrel:'+extra; break;
    case 'hopper': value='hopper:'+Number(a.enabled==='true')+':'+extra; break;
    case 'dropper': value='dropper:'+Number(a.triggered==='true')+':'+extra; break;
    case 'slime_block': value='slime'; break;
    case 'honey_block': value='honey'; break;
    default: value=base;
  }
  cache.set(raw,value);
  return value;
}

// Check static settings as well as outputs. A reversed diode or a different
// delay can produce the correct resting output in a constant-input trial.
function settings(b){
  switch (b?.t){
    case 'repeater': return {facing:dir[OPP[b.d]],delay:String(b.delay||1)};
    case 'comparator': return {facing:dir[OPP[b.d]],mode:b.mode==='sub'?'subtract':'compare',powered:String(b.out>0)};
    case 'hopper': case 'dropper': return {facing:dir[b.d]};
    case 'torch': if (b.att!=='D') return {facing:dir[OPP[b.att]]}; break;
    case 'lever': case 'button':
      if (b.att==='D' || b.att==='U') return {face:b.att==='D'?'floor':'ceiling'};
      return {face:'wall',facing:dir[OPP[b.att]]};
    case 'noteblock': return {instrument:'harp'};
  }
}

function input(w,{doWhat,at,stacks}){
  const b=w.get(...at);
  switch (doWhat){
    case 'toggle': b.on=!b.on; w.vibrate(...at,'lever'); break;
    case 'fill': b.stacks=[...stacks]; break;
    case 'press': assert(w.press(b),'Button cannot be pressed'); break;
    case 'step': w.vibrate(...at,'step'); break;
    case 'stand': w.stand(b); break;
    case 'leave': w.stand(b,false); break;
    default: throw Error('Unrecognized input '+doWhat);
  }
}

function compare(scenario,trace,observe){
  const {scene,data,checks,cycle}=scenario;
  const w=scene.world, ref=[], positions=new Map(data.watch.map((p,i)=>[p.join(),i]));
  const {name,ticks,watch}=data;
  const fail=message=>{ throw Error(name+' — '+message); };
  // The launcher is supplied with a pearl already in stasis at GT -1.
  // Settle only the wiring during warm-up. GT 0 completes its 116th tick.
  const projectiles=w.entities;
  w.entities=[]; w.run(data.warm/2); w.entities=projectiles;
  let next=0;
  const bodies=[], raw=[], connections=[], priorSides=[], priorStacks=[], updated=[];
  const digest=createHash('sha256'), previous=[];
  let initial, javaInitial;
  const sample=p=>[p.x,p.y,p.z,p.vx,p.vy,p.vz,!p.gone];
  function read(until){
    if (!trace) return;
    while (next<trace.length && trace[next][0]<=until){
      const row=trace[next++], i=row[1];
      if (i<0) (bodies[row[0]]??=[])[-1-i]=row.slice(2);
      else {
        raw[i]=row[2];
        ref[i]=observed(raw[i]);
        updated.push(i);
        if (raw[i].startsWith('minecraft:redstone_wire[')){
          connections[i]=HL.map(d=>properties.get(raw[i])[dir[d]]).join(',');
        }
      }
    }
  }
  for (let t=0;t<=ticks;t++){
    read(t);
    if (trace){
      if (cycle && t===0) javaInitial=raw.slice();
      for (const check of checks){
        if (check.tick!==t) continue;
        if (check.at){
          const result=ref[positions.get(check.at.join())];
          if (result!==check.value) fail(`game tick ${t} at ${check.at}, expected ${check.value}, game produced ${result}`);
        } else if (check.hit || check.blocked){
          const p=bodies[t][check.entity];
          if (!p || p[6]) fail('the pearl never collided');
          if (check.hit && (p[1]<46 || p[1]>49 || Math.abs(p[2]-1)>1e-5)) fail('the pearl missed the target');
          if (check.blocked && Math.abs(p[1]-1)>1e-5) fail('the pearl passed through an obstruction');
        }
      }
    }
    for (const a of data.inputs) if (a.tick===t) input(w,a);
    w.gameTick();
    for (const i of updated){
      const config=settings(w.get(...watch[i]));
      if (config) for (const [key,v] of Object.entries(config)){
        if (properties.get(raw[i])[key]!==v) fail(`game tick ${t} at ${watch[i]}, Java ${raw[i]}, engine ${key}=${v}`);
      }
    }
    updated.length=0;
    for (let i=0;i<watch.length;i++){
      const b=w.get(...watch[i]), value=simulated(b,w);
      if (b?.t==='dust'){
        const sides=HL.map(d=>!b.pts.includes(d)?'none':w.wire(b,d)?.z>b.z?'up':'side').join(',');
        if (trace && sides!==connections[i])
          fail(`game tick ${t} at ${watch[i]}, Java wire ${connections[i]}, engine wire ${sides}`);
        if (sides!==priorSides[i]) digest.update('wire:'+t+':'+i+':'+sides+'\n');
        priorSides[i]=sides;
      }
      if (trace && ref[i]!==value) fail(`game tick ${t} at ${watch[i]}, Java ${ref[i]}, engine ${value}`);
      if (b?.stacks){
        const slots=b.stacks.join(',');
        if (trace && slots!==raw[i].split('/')[2])
          fail(`game tick ${t} at ${watch[i]}, Java ${raw[i]}, engine slots ${slots}`);
        if (slots!==priorStacks[i]) digest.update('slots:'+t+':'+i+':'+slots+'\n');
        priorStacks[i]=slots;
      }
      if (previous[i]!==value) digest.update(t+','+i+','+value+'\n');
      previous[i]=value;
    }
    if (t===0) initial=previous.slice();
    for (const [i,projectile] of projectiles.entries()){
      const state=sample(projectile);
      if (trace){
        const actual=bodies[t]?.[i];
        if (!actual || actual.length!==7 || actual[6]!==state[6] ||
            actual.some((v,k)=>k<6 && !(Math.abs(v-state[k])<=1e-5))){
          fail(`game tick ${t}, pearl ${i+1}, Java ${actual}, engine ${state}`);
        }
      }
      digest.update(JSON.stringify(state.map(v=>typeof v==='number'?Math.round(v*1e5):v)));
    }
    // The compiler samples this exact pass. It can never advance a different
    // machine or inject inputs into the copy that the game was compared to.
    if (observe) observe(t);
  }
  if (trace && cycle){
    const index=raw.findIndex((v,i)=>v!==javaInitial[i]);
    if (index>=0) fail(`Java did not restore ${watch[index]} (${javaInitial[index]} → ${raw[index]})`);
  }
  if (cycle){
    const index=previous.findIndex((v,i)=>v!==initial[i]);
    if (index>=0) fail(`cycle left ${watch[index]} as ${previous[index]} instead of ${initial[index]}`);
  }
  return digest.digest('hex');
}
module.exports={compare,observed,simulated};
