'use strict';
// This is the only translation from the library's coordinates and block model
// to vanilla. No circuit-specific logic, scripted piston strokes or outputs.
const {OPP,World} = require('../src/engine');
const facing = { N:'north', E:'east', S:'south', W:'west', U:'up', D:'down' };
const blocks = {
  ground:'stone', wall:'obsidian', wallb:'stone_bricks', bricks:'bricks',
  stone:'stone', obsidian:'obsidian', planks:'oak_planks', wool:'white_wool',
  slime:'slime_block', honey:'honey_block', soulsand:'soul_sand',
  rblock:'redstone_block', water:'water', sculk:'sculk_sensor', glass:'glass',
  lamp:'redstone_lamp', plate:'stone_pressure_plate', bulb:'waxed_copper_bulb',
  barrel:'barrel', noteblock:'note_block'
};
const xyz = b => [b.x,b.y,b.z];
function describe(b){
  const look = facing[b.d], rear = facing[OPP[b.d]];
  const face = b.att==='D' ? 'floor' : b.att==='U' ? 'ceiling' : 'wall';
  const direction = face==='wall' ? facing[OPP[b.att]] : 'north';
  switch (b.t){
    case 'noteblock': return `note_block[note=${b.pitch||0}]`;
    case 'dust': return 'redstone_wire[north=side,east=side,south=side,west=side]';
    case 'button': case 'lever': return (b.t==='button'?'stone_button':'lever') +
      `[face=${face},facing=${direction},powered=${!!b.on}]`;
    case 'torch': return face==='floor' ? `redstone_torch[lit=${!!b.lit}]` :
      `redstone_wall_torch[facing=${direction},lit=${!!b.lit}]`;
    case 'lamp': return `redstone_lamp[lit=${!!b.lit}]`;
    case 'repeater': return `repeater[facing=${rear},delay=${b.delay||1},powered=${!!b.on}]`;
    case 'comparator': return `comparator[facing=${rear},mode=${b.mode==='sub'?'subtract':'compare'}]`;
    case 'piston': return `${b.s?'sticky_':''}piston[facing=${look},extended=${!!b.ext}]`;
    case 'head': return `piston_head[facing=${look},type=${b.s?'sticky':'normal'}]`;
    case 'hopper': case 'dropper': case 'dispenser': case 'observer': return `${b.t}[facing=${look}]`;
    case 'gate': return `oak_fence_gate[facing=${look},open=${!!b.open}]`;
    case 'trapdoor': return `iron_trapdoor[facing=${look},half=top,open=${!!b.open}]`;
    default:
      if (!Object.hasOwn(blocks,b.t)) throw Error('Missing vanilla block mapping for '+b.t);
      return blocks[b.t];
  }
}
function trial(name, scene, inputs, ticks, watch, warm=40){
  const w = scene.world;
  if (w.floor?.length || w.ev.length || w.pending.size ||
      Object.getPrototypeOf(w)!==World.prototype ||
      Object.getOwnPropertyNames(World.prototype).some(key=>Object.hasOwn(w,key)))
    throw Error(name+' uses nonphysical control logic');
  if (w.entities.length!==inputs.filter(a=>a.doWhat==='pearl').length)
    throw Error(name+' has an unaccounted entity');
  if (inputs.some(a=>!Number.isInteger(a.tick) || a.tick<=-warm || a.tick>ticks ||
      (a.tick<=0)!==(a.doWhat==='pearl')))
    throw Error(name+' has an input outside its observation window');
  const cells = [...w.c.values()].map(b=>({at:xyz(b), block:describe(b), stacks:b.stacks?.slice()}));
  if (!watch) watch = cells.map(c=>c.at);
  return {name, cells, inputs, ticks, warm, watch};
}
function action(tick, doWhat, b, options){
  return {tick, doWhat, at:Array.isArray(b)?b:xyz(b), ...options};
}
module.exports = {trial, action, xyz, describe};
