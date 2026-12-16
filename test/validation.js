// A broken validator can otherwise turn a real game disagreement into a pass.
'use strict';
const assert = require('node:assert/strict');
const {World} = require('../src/engine');
const {trial,action} = require('../validation/adapter');
const {compare} = require('../validation/compare');

const make = () => ({world:new World()});
for (const key of ['tick','gameTick','update','shift','stepProjectile']){
  const g=make();
  g.world[key]=()=>{};
  assert.throws(()=>trial(key,g,[],4),/nonphysical/);
}
for (const edit of [w=>w.at(1,()=>{}), w=>w.wake(2), w=>w.floor=[{}]]){
  const g=make();
  edit(g.world);
  assert.throws(()=>trial('shortcut',g,[],4),/nonphysical/);
}
{
  const g=make();
  g.world.put(0,0,0,'unknown');
  assert.throws(()=>trial('missing mapping',g,[],4),/Missing vanilla/);
  g.world.spawn('pearl',0,0,0);
  assert.throws(()=>trial('missing entity',g,[],4),/unaccounted/);
}
function pulse(){
  const scene=make();
  const w=scene.world;
  const lever=w.put(0,0,0,'lever',{att:'D'});
  w.put(1,0,0,'lamp');
  const data=trial('pulse',scene,[action(1,'toggle',lever),action(3,'toggle',lever)],8);
  return {scene,data,cycle:true,checks:[{tick:1,at:[1,0,0],value:'lamp:1'}]};
}
const lever=on=>'minecraft:lever[face=floor,facing=north,powered='+on+']';
const lamp=on=>'minecraft:redstone_lamp[lit='+on+']';
const trace=[[0,0,lever(false)],[0,1,lamp(false)],[1,0,lever(true)],[1,1,lamp(true)],
  [3,0,lever(false)],[6,1,lamp(false)]];
assert.equal(compare(pulse(),trace),compare(pulse()));
const late=trace.slice(0,-1).concat([[7,1,lamp(false)]]);
assert.throws(()=>compare(pulse(),late),/game tick 6 at 1,0,0/);
assert.throws(()=>compare(pulse(),trace.filter(row=>row[0]!==1)),/expected lamp:1/);
assert.throws(()=>compare(pulse(),trace.concat([[8,0,lever(false).replace('north','west')]])),/did not restore/);
console.log('Validation rejects scripted builds, missing mappings, late changes and incomplete cycles.');

const {checkProof}=require('../compiler');
const proof={sources:{case:'stimulus'},sha256:'recording'};
const components=Object.fromEntries(Object.entries(require('../src/machines')).map(([tag,m])=>[tag,m.id]));
const reference={animations:proof,components};
checkProof(reference,proof);
assert.throws(()=>checkProof({...reference,components:{}},proof),/verified component/);
assert.throws(()=>checkProof({...reference,animations:undefined},proof),/Unverified/);
assert.throws(()=>checkProof(reference,{...proof,sources:{}}),/Unverified/);
assert.throws(()=>checkProof(reference,{...proof,sha256:'modified'}),/Unverified/);
console.log('Animation checks reject stale recordings, changed inputs and missing components.');
