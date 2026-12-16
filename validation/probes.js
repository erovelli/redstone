'use strict';
// Additional adversarial builds exercise failure paths and timing boundaries
// independently of the successful examples in the public catalogue.
const {World} = require('../src/engine');
const catalogue = require('../src/catalogue');
const machines = require('../src/machines');
const {trial, action, xyz} = require('./adapter');

function probes(){
  const cases=[];
  const build=id=>{ const entry=catalogue.entries.find(e=>e.id===id); return entry.build(catalogue.defaults(entry)); };
  function add(id,variant,g,inputs,ticks,expect,extra=[]){
    const checks=expect.map(([tick,at,value])=>({tick,at:Array.isArray(at)?at:xyz(at),value}));
    const watch=[...new Map([...g.world.c.values()].map(xyz).concat(extra,checks.map(c=>c.at)).map(p=>[p.join(),p])).values()];
    const data=trial(id+'/'+variant,g,inputs,ticks,watch);
    cases.push({id,scene:g,data,cycle:false,checks});
  }
  const flip=(t,b)=>action(t,'toggle',b);

  // Breaking the input in each UI build must actually disable its output.
  {
    const g=machines['redstone-switch'].build();
    g.world.set(2,0,0,null);
    add('lever-lamp','cut-wire',g,[flip(1,g.io.lever)],16,[[12,g.io.lamp,'lamp:0']]);
  }
  {
    const g=machines['redstone-progress'].build({fill:15});
    g.world.set(1,0,0,null);
    add('comparator-reader','missing-reader',g,[],8,[[8,[2,0,0],'dust:0']]);
  }
  {
    const g=machines['redstone-panel'].build(), b=g.io.lever;
    g.world.set(b.x,b.y+1,b.z,null);
    add('hidden-plaque','cut-input',g,[flip(1,b)],48,g.bricks.map(brick=>[47,brick,'bricks']));
  }
  {
    const g=build('shuttle');
    g.world.set(2,-4,0,null);
    add('shuttle','cut-input',g,[flip(1,g.lever)],64,[[60,g.left,'observer:west:0'],[60,[7,0,1],'air']]);
  }
  {
    const g=build('lever-lamp');
    add('lever-lamp','repower',g,[1,3,5,11].map(t=>flip(t,g.io.lever)),18,
      [[6,g.io.lamp,'lamp:1'],[13,g.io.lamp,'lamp:1'],[14,g.io.lamp,'lamp:0']]);
  }
  {
    const g=build('hopper-transfer');
    g.io.barrel.fill=15;
    add('hopper-transfer','receiver-full',g,[flip(1,g.io.lock)],48,[
      [39,g.io.barrel,'barrel:1728'],[39,g.io.device,'hopper:1:4'],[39,g.io.source,'barrel:0']]);
  }
  {
    const g=build('inverter');
    const inputs=Array.from({length:16},(_,i)=>flip(1+i*4,g.io.lever));
    add('inverter','burnout',g,inputs,240,[[100,g.io.torch,'torch:0'],[230,g.io.torch,'torch:1']]);
  }
  {
    const g=build('observer-pulse');
    const r=g.world.put(2,0,0,'repeater',{d:'E',delay:4});
    add('observer-pulse','stretch',g,[flip(1,g.io.lever)],40,[
      [9,r,'repeater:0:0'],[10,r,'repeater:1:0'],[17,r,'repeater:1:0'],[18,r,'repeater:0:0']]);
  }
  {
    const world=new World();
    const device=(x,y,t,o)=>{world.put(x,y,-1,'ground');return world.put(x,y,0,t,o);};
    const input=device(0,0,'lever',{att:'D'}), main=device(1,0,'repeater',{d:'E'});
    device(2,0,'lamp'); device(1,1,'repeater',{d:'N'});
    const lock=device(1,2,'lever',{att:'D'});
    add('delay-line','lock',{world},[flip(1,input),flip(15,lock),flip(29,input),flip(43,lock)],64,
      [[7,main,'repeater:1:0'],[35,main,'repeater:1:1'],[49,main,'repeater:0:0']]);
  }
  for (const n of [12,13]){
    const world=new World(), lever=world.put(-1,0,0,'lever',{att:'D'});
    world.put(-1,0,-1,'ground'); world.put(0,0,0,'piston',{d:'E',s:true});
    for (let x=1;x<=n;x++) world.put(x,0,0,'stone');
    add('piston-door-2x2','push-'+n,{world},[flip(1,lever),flip(17,lever)],32,
      [[12,[n+1,0,0],n===12?'stone':'air'],[12,[0,0,0],'sticky_piston:east:'+(n===12?1:0)]]);
  }
  {
    const world=new World(), piston=world.put(0,0,0,'piston',{d:'E',s:true});
    world.put(-2,0,1,'stone');
    const diagonal=world.put(-1,0,1,'lever',{att:'W'});
    const adjacent=world.put(0,-3,0,'lever',{att:'D'});
    world.put(0,-3,-1,'stone'); world.put(0,-2,0,'piston',{d:'S'});
    add('hidden-2x2','quasi-connectivity',{world},
      [flip(1,diagonal),flip(13,adjacent),flip(25,diagonal),flip(37,adjacent)],64,
      [[10,piston,'sticky_piston:east:0'],[20,piston,'sticky_piston:east:1'],
        [31,piston,'sticky_piston:east:1'],[50,piston,'sticky_piston:east:0']],[[1,0,0],[0,-1,0]]);
  }
  for (let distance=1;distance<=9;distance++){
    const g=build('sculk-latch'), sensor=g.io.sensor;
    const input=action(1,'step',[sensor.x,sensor.y+distance,sensor.z]);
    add('sculk-latch','range-'+distance,g,[input],72,[[65,g.io.lamp,'lamp:'+(distance<=8?1:0)]]);
  }
  {
    const g=build('sculk-latch');
    g.world.put(0,4,0,'wool');
    add('sculk-latch','insulated',g,[action(1,'step',[0,7,0])],60,[[57,g.io.lamp,'lamp:0']]);
  }
  {
    const g=build('comparator-reader');
    const inputs=[], outputs=[];
    for (let n=0;n<=15;n++){
      const sample=new World().put(0,0,0,'barrel',{fill:n});
      inputs.push(action(1+n*8,'fill',g.io.barrel,{stacks:sample.stacks}));
      outputs.push([7+n*8,g.io.comp,'comparator:'+n]);
    }
    add('comparator-reader','refill',g,inputs,132,outputs);
  }
  {
    const g=build('dropper-feed');
    g.io.barrel.fill=15;
    add('dropper-feed','receiver-full',g,[action(1,'press',g.io.button)],40,
      [[39,g.io.source,'dropper:0:4'],[39,g.io.barrel,'barrel:1728']]);
  }
  {
    // Visit every ordered pair, including equal values. A constant visual
    // state per signal and one common delay must cover all 256 transitions.
    const g=machines['redstone-progress'].build();
    const inputs=[],outputs=[];
    const setLevel=level=>{
      const stacks=new World().put(0,0,0,'barrel',{fill:level}).stacks;
      const tick=1+inputs.length*6;
      inputs.push(action(tick,'fill',g.io.barrel,{stacks}));
      outputs.push([tick+4,g.io.comp,'comparator:'+level]);
    };
    for (let from=0;from<16;from++) for (let to=0;to<16;to++){
      setLevel(from);
      setLevel(to);
    }
    add('comparator-reader','ui-transitions',g,inputs,inputs.length*6,outputs);
    cases.at(-1).animation={tag:'redstone-progress'};
  }
  return cases;
}
module.exports={probes};
