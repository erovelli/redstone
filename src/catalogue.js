// Redstone kit catalogue. Each entry: metadata, params, controls, build(params) -> { world, box, io, ... }.
(function(){
const N = typeof module!=='undefined';
const Lg = N ? require('./contraptions/logic.js') : window.Logic;
const Sc = N ? require('./contraptions/scenes.js') : window.Scenes;
const machines = N ? require('./machines.js') : window.RSMachines;
const { buildDoor } = N ? require('./contraptions/door.js') : window;
const { buildHidden } = N ? require('./contraptions/hidden.js') : window;
const { buildPistonDoor } = N ? require('./contraptions/pistondoor.js') : window;

const doorArea = (G) => { const w=G.world; let n=0; for (let x=0;x<G.W;x++) for (const y of [1,2]) for (let z=0;z<2*G.L;z++) if (w.get(x,y,z)) n++; return n; };
const hiddenClear = (H) => { for (const x of [0,1]) for (let y=0;y<=H.F;y++) for (const z of [0,1]) if (H.world.get(x,y,z)) return false; return true; };

const entries = [
{ id:'lever-lamp', name:'Lever and lamp', category:'Toggles & logic',
  summary:'The simplest circuit: a lever powers dust, and the dust powers a lamp.',
  inputs:['lever'], outputs:['lamp'], timing:'The lamp turns on immediately and off two ticks after power drops.',
  notes:['Dust loses 1 level per block, so a lamp must be within 15 blocks of the source.'],
  controls:[{ kind:'lever', io:'lever', label:'Lever' }],
  build:machines['redstone-switch'].build
},

{ id:'inverter', name:'Torch inverter (NOT)', category:'Toggles & logic',
  summary:'A torch on a block turns off when the block is powered, so the output is the opposite of the input.',
  inputs:['lever'], outputs:['lamp (inverted)'], timing:'1 tick per torch.',
  notes:['A torch never powers the block it is attached to.'],
  controls:[{ kind:'lever', io:'lever', label:'Lever' }],
  build:() => Lg.inverter()
},

{ id:'or-gate', name:'OR gate', category:'Toggles & logic',
  summary:'Two dust lines meet, so either input lights the lamp.',
  inputs:['lever A','lever B'], outputs:['lamp (A OR B)'], timing:'The lamp turns on immediately and off two ticks after both inputs drop.',
  notes:['Dust carries power both ways, so the inputs also feed each other. Put a repeater on each input if the sources must stay isolated.'],
  controls:[{ kind:'lever', io:'a', label:'Lever A' },{ kind:'lever', io:'b', label:'Lever B' }],
  build:() => Lg.orGate()
},

{ id:'and-gate', name:'AND gate (torch)', category:'Toggles & logic',
  summary:'Each input turns off its torch. The torch outputs join into a block, and the torch on that block is lit only when both inputs are on.',
  inputs:['lever A','lever B'], outputs:['lamp (A AND B)'], timing:'Lamp on at +3 after the second input.',
  notes:['A AND B = NOT(NOT A OR NOT B).'],
  controls:[{ kind:'lever', io:'a', label:'Lever A' },{ kind:'lever', io:'b', label:'Lever B' }],
  build:() => Lg.andGate()
},

{ id:'xor-gate', name:'XOR gate (comparator)', category:'Toggles & logic',
  summary:'A comparator in subtract mode takes A OR B at the rear and A AND B at the side, so the output is on when exactly one input is on.',
  inputs:['lever A','lever B'], outputs:['lamp (A XOR B)'], timing:'One input lights the lamp at +3. Adding the second turns it off at +6 through the slower AND path.',
  notes:['XOR = (A OR B) - (A AND B). The AND torch also feeds the rear, which is harmless: it is only on when OR is.','Switching from one input to both can flash the output for a tick while the AND path catches up.'],
  controls:[{ kind:'lever', io:'a', label:'Lever A' },{ kind:'lever', io:'b', label:'Lever B' }],
  build:() => Lg.xorGate()
},

{ id:'rs-latch', name:'Torch RS latch', category:'Toggles & logic',
  summary:'Two torches feeding each other remember a bit. Set turns the output on, reset turns it off, and it holds without power.',
  inputs:['set button','reset button'], outputs:['Q (torch and lamp)'], timing:'Set lights the lamp at +5. Reset turns it off at +5.',
  notes:['If set and reset are both held, both torches go dark and whichever input releases last wins.'],
  controls:[{ kind:'button', io:'set', label:'Set' },{ kind:'button', io:'reset', label:'Reset' }],
  build:() => Lg.rsLatch()
},

{ id:'t-flip-flop', monitor:(c) => ({ state: c.io.block.x===4 ? 'on (block dropped)' : 'off (block home)' }), name:'T flip-flop (block dropping)', category:'Toggles & logic',
  summary:'One button toggles a lamp. A rising-edge detector makes a 1-tick pulse. On that pulse a sticky piston drops its redstone block on one press and grabs it back on the next.',
  inputs:['button'], outputs:['lamp (toggles each press)'], timing:'A one-tick edge pulse arrives at +3. The lamp lights at +4.',
  notes:['A vertical sticky piston lifts an observer into contact with the horizontal one.','Relies on Java block dropping: a sticky piston that retracts 1 tick after pushing leaves the block behind.'],
  controls:[{ kind:'button', io:'button', label:'Press' }],
  build:() => Lg.tFlipFlop()
},

{ id:'sequencer', name:'Open/close sequencer', category:'Toggles & logic',
  summary:'Three outputs that switch in one order when opening and the reverse order when closing. Repeaters delay both edges equally, so this needs a torch AND gate and an OR.',
  inputs:['lever'], outputs:['P1 (first to open, last to close)','P2 (middle)','P3 (last to open, first to close)'], timing:'P1, P2 and P3 switch off at +6, +8 and +13. They come back on in reverse order at +3, +6 and +12.',
  notes:['Outputs are high while closed.','P1 = NOT(L OR L+8), P2 = S+4, P3 = S OR S+8, where S = NOT L.','Another source (such as a latch) can drive it through a repeater at the inject cell.'],
  controls:[{ kind:'lever', io:'lever', label:'Lever' }],
  build:() => Lg.sequencer()
},

{ id:'observer-pulse', name:'Observer pulse', category:'Clocks & pulses',
  summary:'An observer watching a lever emits a 1-tick pulse from its back every time the lever changes.',
  inputs:['lever'], outputs:['1-tick pulse on each flip'], timing:'Pulse on at +1 tick, off at +2.',
  notes:['Fires on both edges. Moved observers also fire (Java behavior), which is what drives flying machines.'],
  controls:[{ kind:'lever', io:'lever', label:'Lever' }],
  build:() => Lg.observerPulse()
},

{ id:'edge-detector', name:'Rising-edge detector', category:'Clocks & pulses',
  summary:'A sticky piston lifts an observer into position. Only the raised observer reaches the lamp.',
  inputs:['lever'], outputs:['1-tick pulse when the lever turns on'], timing:'Pulse at +3, 1 tick long (the lamp stays lit 2 ticks longer).',
  notes:['On the return stroke the observer pulses into empty space.','The same detector drives the T flip-flop.'],
  controls:[{ kind:'lever', io:'lever', label:'Lever' }],
  build:() => Lg.edgeDetector()
},

{ id:'torch-clock', monitor:(c) => ({ period: `${2*(1+c.io.repeaters.reduce((n,r)=>n+r.delay,0))} ticks` }), name:'Torch clock', category:'Clocks & pulses',
  summary:'A torch on a block feeds two repeaters that loop back into the block, so the torch keeps turning itself off and on. A lever on the block stops it.',
  inputs:['stop lever','repeater delays (tap)'], outputs:['lamp blinking'], timing:'The period is twice the combined torch and repeater delays, 14 ticks by default.',
  notes:['Eight switch-offs within 30 redstone ticks burn out the torch. It cools for 80 ticks.','The lever powers the block directly, which holds the torch off.'],
  controls:[{ kind:'lever', io:'lever', label:'Stop' },{ kind:'repeaters', io:'repeaters' }],
  build:() => Lg.torchClock()
},

{ id:'delay-line', name:'Repeater delay line', category:'Clocks & pulses',
  summary:'A signal crawls down a line of repeaters, lighting each lamp in turn. Repeaters delay turning off by the same amount.',
  inputs:['lever','repeater delays (tap)'], outputs:['one lamp per stage'], timing:'Each stage adds its repeater delay (1 to 4 ticks).',
  params:[{ key:'stages', label:'Stages', min:2, max:6, def:4 }],
  controls:[{ kind:'lever', io:'lever', label:'Lever' },{ kind:'repeaters', io:'repeaters' }],
  build:(p) => Lg.delayLine([2,4,3,4,2,3].slice(0,p.stages))
},

{ id:'comparator-reader', name:'Comparator fill reader', category:'Signals',
  summary:'A comparator reads how full a barrel is as a signal from 0 to 15. The dust loses a level per block, so the length of the glowing line shows the value.',
  inputs:['barrel fill'], outputs:['signal 0 to 15'], timing:'1 tick.',
  params:[{ key:'fill', label:'Fill', min:0, max:15, def:10 }],
  controls:[],
  build:machines['redstone-progress'].build
},

{ id:'comparator-subtractor', name:'Comparator subtractor', category:'Signals',
  summary:'A comparator reads barrel A at its rear and barrel B at its side, through a second comparator. In subtract mode it outputs A minus B; in compare mode it passes A unless B is stronger.',
  inputs:['barrel A fill','barrel B fill'], outputs:['signal A - B (subtract) or A / 0 (compare)'], timing:'2 ticks (two comparators).',
  notes:['The front torch on the comparator is lit in subtract mode.','Dust, redstone blocks and correctly oriented diodes provide side inputs.'],
  params:[{ key:'a', label:'Fill A', min:0, max:15, def:12 },{ key:'b', label:'Fill B', min:0, max:15, def:5 },{ key:'mode', label:'Mode', options:['subtract','compare'], def:'subtract' }],
  controls:[],
  build:(p) => Lg.subtractor(p.a, p.b, p.mode==='compare' ? 'cmp' : 'sub')
},

{ id:'sculk-latch', name:'Sculk presence latch', category:'Sensors',
  summary:'A sculk sensor hears footsteps within 8 blocks and sets a torch latch, so the output stays on after the visitor stops moving. A button resets it.',
  inputs:['footsteps or any vibration','reset button'], outputs:['Q (latched)'], timing:'Vibration travels about 1 block per game tick. Sensor active 15 ticks, cooldown 5.',
  notes:['Wool between the sensor and the reset button stops the button click from re-setting the latch.','Keep the sensor more than 8 blocks from any piston it drives, or the machine will hear itself.'],
  controls:[{ kind:'walk', io:'sensor' },{ kind:'button', io:'reset', label:'Reset' }],
  build:() => Lg.sculkLatch()
},

{ id:'plate-reveal', monitor:(c) => ({ 'covers down': `${c.covers.filter(b=>b.z===0).length} / ${c.covers.length}` }), name:'Pull-down cover reveal', category:'Reveals',
  summary:'Standing on a pressure plate turns off a torch under the floor. Sticky pistons lose power and pull a row of cover blocks down, revealing what is behind them. Step off and they push the covers back up.',
  inputs:['pressure plate'], outputs:['one row revealed'], timing:'About 3 ticks to reveal.',
  params:[{ key:'width', label:'Width', min:4, max:16, def:10 }],
  controls:[{ kind:'plate', io:'plate', label:'Stand on plate' }],
  build:(p) => { const c=Sc.contact(p.width); c.io={ plate:c.plate }; return c; }
},

{ id:'shuttle', name:'Carousel shuttle', category:'Flying machines',
  summary:'A horizontal flying machine shuttles four blocks between obsidian stops. Each lever change sends one pulse to both stations.',
  inputs:['lever'], outputs:['observer positions'], timing:'First push at +3, docked at +21, settled at +24.',
  notes:['A stepped line of dust feeds both stations through repeaters. Only one piston starts beside a station.',
    'The two observers face outward. When one moves, it pulses the piston behind it.',
    'The carousel maps the midpoint between observers to one slide of HTML. Both directions use the same shuttle.'],
  controls:[{kind:'lever',io:'lever',label:'Dispatch'}],
  build:machines['redstone-carousel'].build,
  monitor:g=>({'west observer':g.left.x,'east observer':g.right.x,'dock':g.docked(0)?'west':g.docked(4)?'east':'in transit'})
},

{ id:'flying-machine', monitor:(c) => { let z=1e9; for (const b of c.world.c.values()) if (b.x===0 && (b.y===1||b.y===2) && b.t!=='obsidian') z=Math.min(z,b.z); return { 'height above home': `${z-c.L} blocks` }; }, name:'2-way flying machine', category:'Flying machines',
  summary:'A column that flies itself: 2 sticky pistons, 2 observers, slime or honey, plus cargo. Powering one piston sends it out; powering the other brings it back.',
  inputs:['lever (observer pulse into the wall behind each engine)'], outputs:['column position'], timing:'First move at +8, then 1 block every 5 ticks.',
  params:[{ key:'cargo', label:'Cargo rows', min:1, max:4, def:2 }],
  notes:['An observer tower branches into centred dust buses and rows of repeaters at the docking stations.','Push limit 12: each half (4 engine blocks plus cargo) must stay at or under 12.','Needs block dropping so the pushing piston does not pull its load back.','A moved observer fires, so each half triggers the other.'],
  controls:[{ kind:'lever', io:'lever', label:'Lever' }],
  build:(p) => { const G=buildDoor(1,{ halves:['top'], trigger:'lever', Rc:p.cargo, Fc:p.cargo }); G.io={ lever:G.lever }; return G; }
},

{ id:'split-door', monitor:(c) => ({ 'opening clear': `${Math.round(100*(1-doorArea(c)/(c.W*4*c.L)))}%` }), name:'Flying-machine split door', category:'Flying machines',
  summary:'A wide door made of 1-wide, 2-deep flying machines. Top halves fly into an attic and bottom halves drop into a pit one tick later. Neighbors alternate slime and honey so they never stick, and they move in lockstep.',
  inputs:['lever or sculk latch'], outputs:['opening 2L tall, any width'], timing:'With two cargo rows, open at +47 and closed at +56.',
  params:[{ key:'width', label:'Width', min:2, max:16, def:8 },{ key:'cargo', label:'Cargo rows', min:1, max:4, def:2 },{ key:'trigger', label:'Trigger', options:['lever','sculk'], def:'lever' }],
  notes:['An observer tower branches into centred dust buses and rows of repeaters at the docking stations.','Columns must move in lockstep. Out-of-step neighbors line up slime against non-sticky blocks and glue together.','Seam cargo must be at least 1 row, or the seam observers see the other half.'],
  controls:[{ kind:'lever', io:'lever', label:'Lever' },{ kind:'walk', io:'sensor' },{ kind:'button', io:'button', label:'Reset' }],
  build:(p) => { const G=buildDoor(p.width,{ trigger:p.trigger, Rc:p.cargo, Fc:p.cargo }); G.io={ lever:G.lever, sensor:G.sensor, button:G.button }; return G; }
},

{ id:'piston-door-2x2', monitor:(c) => { const n=[0,1].reduce((m,x)=>m+[0,1].filter(z=>c.world.get(x,0,z)).length,0); return { opening: n===4 ? 'closed' : n ? 'moving' : 'open' }; }, name:'2x2 piston door', category:'Doors',
  summary:'The classic starter door: two sticky pistons on each side pull the door blocks into the wall. One torch per side drives both of its pistons, the upper one through the block above the torch.',
  inputs:['lever'], outputs:['2x2 passage'], timing:'Open at +3, closed at +3.',
  notes:['The lever line runs in a trench under the floor, and each torch powers its lower piston directly and its upper piston through the block above it.','Pistons are extended while the torches are lit, so the door is closed at rest and the lever opens it.'],
  controls:[{ kind:'lever', io:'lever', label:'Lever' }],
  build:() => { const G=buildPistonDoor(); G.io={ lever:G.lever }; return G; }
},

{ id:'hidden-2x2', monitor:(c) => ({ door: c.door.every(b => b.y===c.F && c.world.get(b.x,b.y,b.z)===b) && [0,1].every(x => [0,1].every(z => c.world.get(x,c.F,z))) ? 'closed (flush)' : hiddenClear(c) ? 'open (passage clear)' : 'moving' }), name:'Flush 2x2 hidden door', category:'Doors',
  summary:'A 2x2 opening in a brick wall that looks seamless when closed. Each brick pulls back one block. Slime and honey carriages lift the upper row and lower the other row into the floor.',
  inputs:['lever or sculk latch','reset button'], outputs:['2x2 passage'], timing:'One band opens at +11 and closes at +15.', depth:true,
  params:[{ key:'trigger', label:'Trigger', options:['lever','sculk'], def:'lever' }],
  notes:['Repeaters in both jambs power the upper face pistons and update the lower pair by quasi-connectivity.','Eight sticky pistons clear the entire corridor.','A delayed branch keeps the face pistons off until the carriages have returned.'],
  controls:[{ kind:'lever', io:'lever', label:'Lever' },{ kind:'walk', io:'sensor' },{ kind:'button', io:'button', label:'Reset' }],
  build:(p) => { const H=buildHidden({ trigger:p.trigger }); H.io={ lever:H.lever, sensor:H.sensor, button:H.button }; return H; }
},

{ id:'hidden-plaque', monitor:(c) => ({ 'bands open': `${c.bands.filter(z0 => { for (let x=0;x<c.W;x++) for (let y=c.F-2;y<=c.F;y++) for (const z of [z0,z0+1]) if (c.world.get(x,y,z)) return false; return true; }).length} / ${c.bands.length}` }), name:'Hidden plaque (stacked bands)', category:'Doors',
  summary:'A flush hidden door scaled up to reveal text. Each band is a 2-tall opening of any width, with hidden pullers above and below, revealing a plaque 3 blocks deep.',
  inputs:['lever or sculk latch','reset button'], outputs:['n text bands, 2 rows each'], timing:'A single band opens at +11 and closes at +15. The outside bands in a stack take 12 ticks longer.', depth:true, plaque:true,
  params:[{ key:'width', label:'Width', min:4, max:20, def:10 },{ key:'bands', label:'Bands', min:1, max:3, def:2 },{ key:'trigger', label:'Trigger', options:['sculk','lever'], def:'sculk' }],
  notes:['A copper bulb at each level remembers the last pulse. Comparators and torches feed the pistons.','Bands are capped at 2 tall: after a brick pulls in, it must slide into an empty neighbor.','Each band has its own observer taps, copper bulbs and signal buses.','Use a low camera tilt; at a steep angle the slot lip hides the plaque.'],
  controls:[{ kind:'lever', io:'lever', label:'Lever' },{ kind:'walk', io:'sensor' },{ kind:'button', io:'button', label:'Reset' }],
  build:machines['redstone-panel'].build
},

{ id:'bulb-toggle', name:'Copper bulb toggle', category:'Toggles & logic',
  summary:'A copper bulb stores a bit. Each rising edge flips it. A comparator reads the light state even when the lever is off.',
  inputs:['lever'], outputs:['stored bit','lamp'], timing:'The bulb changes immediately. The comparator adds one tick.',
  notes:['The waxed bulb keeps its oxidation state. Its comparator output is either 0 or 15.'],
  controls:[{kind:'lever',io:'lever',label:'Power'}], build:()=>Lg.bulbToggle()
},
{ id:'hopper-transfer', name:'Hopper transfer', category:'Inventory',
  summary:'Unlock the hopper to move four items from the upper barrel to the lower one. A comparator reports the first delivery.',
  inputs:['locking lever'], outputs:['item counts','lamp'], timing:'One transfer every four redstone ticks.',
  notes:['A powered hopper is locked. The hopper pushes out before it pulls in another item.'],
  controls:[{kind:'lever',io:'lock',label:'Lock'}], build:()=>Lg.transferLine(true)
},
{ id:'dropper-feed', name:'Dropper feed', category:'Inventory',
  summary:'A stone button triggers a dropper facing a barrel. A single item crosses on each press until the dropper is empty.',
  inputs:['button'], outputs:['item counts','lamp'], timing:'One item after two redstone ticks.',
  notes:['A held signal never repeats. A full receiver leaves the item in the dropper.'],
  controls:[{kind:'button',io:'button',label:'Send one'}], build:()=>Lg.transferLine(false)
},
{ id:'pearl-launcher', name:'Ender pearl launcher', category:'Navigation',
  summary:'One button lifts the glass shutter and fires two slime pistons. A thrown pearl leaves a bubble column, arcs over the wall and hits a platform 46 blocks away.',
  inputs:['one button per bay','fresh pearl'], outputs:['pearl impact','three notes'],
  timing:'After a timed press the shutter lifts at game tick 4. The pistons strike at 6 and 8. Impact follows at 69.',
  params:[{key:'items',label:'Bays',min:1,max:6,def:2}],
  notes:['The host waits for a clear crossing above the water before pressing the stone button. The bubble column stays intact.',
    'An extra repeater path holds the shutter open until both launch pistons return.',
    'The landing platform sits beyond the view. Restocking supplies a new projectile, as a player would.'],
  controls:[{kind:'action',label:'Launch first',fn:g=>g.release(g.items[0])},
    {kind:'action',label:'Launch last',fn:g=>g.release(g.items.at(-1))},
    {kind:'action',label:'Restock pearls',fn:g=>g.items.forEach(g.restock)}],
  monitor:g=>Object.fromEntries(g.items.map(it=>['Bay '+(it.i+1),g.where(it)])),
  build:machines['redstone-nav'].build
},
];
const CATEGORIES = ['Toggles & logic','Clocks & pulses','Signals','Inventory','Sensors','Reveals','Flying machines','Doors','Navigation'];
const defaults = e => Object.fromEntries((e.params||[]).map(p => [p.key, p.def]));
const api = {entries,CATEGORIES,defaults};
if (N) module.exports=api; else window.Catalogue=api;
})();
