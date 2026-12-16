// Fast local checks for the project and interactive catalogue. Excluded from both npm bundles.
(function(){
const N = typeof module!=='undefined';
const Lg = N ? require('../src/contraptions/logic.js') : window.Logic;
const Sc = N ? require('../src/contraptions/scenes.js') : window.Scenes;
const { buildShuttle } = N ? require('../src/contraptions/shuttle.js') : window;
const { buildDoor } = N ? require('../src/contraptions/door.js') : window;
const { buildHidden } = N ? require('../src/contraptions/hidden.js') : window;
const { buildPlaque } = N ? require('../src/contraptions/plaque.js') : window;
const { buildHiddenLauncherNav } = N ? require('../src/contraptions/launcher.js') : window;
const { buildPistonDoor } = N ? require('../src/contraptions/pistondoor.js') : window;

const press = (w,b) => w.press(b);
const first = (w, f, max=200) => { for (let i=1;i<=max;i++){ w.tick(); if (f()) return i; } return -1; };   // ticks until f() holds, counting the first tick as 1
const snapIn = (w, f) => [...w.c.values()].filter(f).map(b=>b.t+(b.ext?'E':'')+[b.x,b.y,b.z]).sort().join(';');
const T = (name, fn) => ({ name, fn });
const doorArea = (G) => { const w=G.world; let n=0; for (let x=0;x<G.W;x++) for (const y of [1,2]) for (let z=0;z<2*G.L;z++) if (w.get(x,y,z)) n++; return n; };
const hiddenClear = (H) => { for (const x of [0,1]) for (let y=0;y<=H.F;y++) for (const z of [0,1]) if (H.world.get(x,y,z)) return false; return true; };
const truth = (build, want) => [[0,0],[1,0],[0,1],[1,1]].every(([a,b],i) => { const c=build(), w=c.world; w.run(5); c.io.a.on=!!a; c.io.b.on=!!b; w.run(20); return !!c.io.lamp.lit === !!want[i]; });
const plaqueClear = (P) => P.bands.every(z0 => { for (let x=0;x<P.W;x++) for (let y=P.F-2;y<=P.F;y++) for (const z of [z0,z0+1]) if (P.world.get(x,y,z)) return false; return true; });

const checks = {
  'lever-lamp': [ T('lamp follows the lever', () => { const c=Lg.leverLamp(), w=c.world; w.run(3); const a=!c.io.lamp.lit; c.io.lever.on=true; w.run(2); const b=c.io.lamp.lit; c.io.lever.on=false; w.run(3); return a && b && !c.io.lamp.lit; }) ],
  'inverter': [ T('output is inverted', () => { const c=Lg.inverter(), w=c.world; w.run(3); const a=c.io.lamp.lit; c.io.lever.on=true; w.run(4); const b=!c.io.lamp.lit; c.io.lever.on=false; w.run(4); return a && b && c.io.lamp.lit; }) ],
  'or-gate': [ T('truth table 0111', () => truth(Lg.orGate, [0,1,1,1])) ],
  'and-gate': [ T('truth table 0001', () => truth(Lg.andGate, [0,0,0,1])),
          T('timing: lamp on at +3 after the second input', () => { const c=Lg.andGate(), w=c.world; w.run(5); c.io.a.on=true; w.run(10); c.io.b.on=true; return first(w,()=>c.io.lamp.lit)===3; }) ],
  'xor-gate': [ T('truth table 0110', () => truth(Lg.xorGate, [0,1,1,0])),
          T('follows a sequence of inputs', () => { const c=Lg.xorGate(), w=c.world; w.run(5); return [[1,0,1],[1,1,0],[0,1,1],[0,0,0],[1,1,0],[1,0,1]].every(([a,b,q]) => { c.io.a.on=!!a; c.io.b.on=!!b; w.run(20); return !!c.io.lamp.lit===!!q; }); }),
          T('timing: on at +3, off at +6 when the second input joins', () => { const c=Lg.xorGate(), w=c.world; w.run(5); c.io.a.on=true; const a=first(w,()=>c.io.lamp.lit); w.run(10); c.io.b.on=true; return a===3 && first(w,()=>!c.io.lamp.lit)===6; }) ],
  'rs-latch': [ T('set holds, reset holds', () => { const c=Lg.rsLatch(), w=c.world; w.run(3); const a=!c.io.lamp.lit; press(w,c.io.set); w.run(25); const b=c.io.lamp.lit; press(w,c.io.reset); w.run(25); return a && b && !c.io.lamp.lit; }),
          T('timing: set +5, reset +5', () => { const c=Lg.rsLatch(), w=c.world; w.run(3); press(w,c.io.set); const a=first(w,()=>c.io.lamp.lit); w.run(25); press(w,c.io.reset); return a===5 && first(w,()=>!c.io.lamp.lit)===5; }) ],
  't-flip-flop': [ T('toggles on every press', () => { const c=Lg.tFlipFlop(), w=c.world; w.run(5); const s=[]; for (let k=0;k<4;k++){ press(w,c.io.button); w.run(25); s.push(c.io.lamp.lit?1:0); } return s.join('')==='1010'; }),
          T('timing: edge +3, lamp +4', () => { const c=Lg.tFlipFlop(), w=c.world; w.run(5); press(w,c.io.button); let e=-1, l=-1; for (let t=1;t<20;t++){ w.tick(); if (e<0 && (c.io.edge.z===2 && c.io.edge.on)) e=t; if (l<0 && c.io.lamp.lit) l=t; } return e===3 && l===4; }),
          T('exactly one edge pulse per press', () => { const c=Lg.tFlipFlop(), w=c.world; w.run(5); let n=0; for (let k=0;k<3;k++){ press(w,c.io.button); for (let i=0;i<25;i++){ w.tick(); if ((c.io.edge.z===2 && c.io.edge.on)) n++; } } return n===3; }) ],
  'sequencer': [ T('opens P1, P2, P3 and closes P3, P2, P1', () => { const c=Lg.sequencer(), w=c.world, io=c.io; w.run(5);
      io.lever.on=true; const o=[0,0,0]; let t=0; for (;t<30;t++){ w.tick(); ['p1','p2','p3'].forEach((k,i)=>{ if (!o[i] && !io[k].lit) o[i]=t+1; }); }
      io.lever.on=false; const cl=[0,0,0]; for (t=0;t<30;t++){ w.tick(); ['p1','p2','p3'].forEach((k,i)=>{ if (!cl[i] && io[k].lit) cl[i]=t+1; }); }
      return o[0]<o[1] && o[1]<o[2] && cl[2]<cl[1] && cl[1]<cl[0]; }),
          T('timing: open 6, 8, 13; close 3, 6, 12', () => { const c=Lg.sequencer(), w=c.world, io=c.io; w.run(5); io.lever.on=true; const o={}; for (let t=1;t<30;t++){ w.tick(); for (const k of ['p1','p2','p3']) if (o[k]==null && !io[k].lit) o[k]=t; }
      io.lever.on=false; const cl={}; for (let t=1;t<30;t++){ w.tick(); for (const k of ['p1','p2','p3']) if (cl[k]==null && io[k].lit) cl[k]=t; }
      return [o.p1,o.p2,o.p3,cl.p3,cl.p2,cl.p1].join()==='6,8,13,3,6,12'; }) ],
  'observer-pulse': [ T('one 1-tick pulse per flip', () => { const c=Lg.observerPulse(), w=c.world; w.run(3); let on=0; c.io.lever.on=true; for (let i=0;i<6;i++){ w.tick(); if (c.io.observer.on) on++; } c.io.lever.on=false; for (let i=0;i<6;i++){ w.tick(); if (c.io.observer.on) on++; } return on===2; }) ],
  'edge-detector': [ T('one 1-tick pulse on rising edges only', () => { const c=Lg.edgeDetector(), w=c.world; w.run(5); const on=[]; c.io.lever.on=true; for (let t=1;t<15;t++){ w.tick(); if ((c.io.edge.z===2 && c.io.edge.on)) on.push(t); } c.io.lever.on=false; let off=0; for (let t=1;t<15;t++){ w.tick(); if ((c.io.edge.z===2 && c.io.edge.on)) off++; } return on.join()==='3' && off===0; }) ],
  'torch-clock': [ T('period is 2 x (1 + delays)', () => [[3,3],[2,4],[4,4]].every(d => { const c=Lg.torchClock(d), w=c.world; w.run(5); const ts=[]; let prev=c.io.torch.lit; for (let t=1;t<80;t++){ w.tick(); if (c.io.torch.lit!==prev){ prev=c.io.torch.lit; ts.push(t); } } const want=1+d[0]+d[1]; return ts.length>4 && ts.slice(1).every((t,i)=>t-ts[i]===want); })),
          T('the lever stops it', () => { const c=Lg.torchClock(), w=c.world; w.run(5); c.io.lever.on=true; w.run(20); let n=0; const s=c.io.lamp.lit; for (let i=0;i<40;i++){ w.tick(); if (c.io.lamp.lit!==s) n++; } return n===0 && !s; }) ],
  'delay-line': [ T('lights in order and turns off in order', () => { const c=Lg.delayLine([2,4,3,4]), w=c.world, L=c.io.lamps; w.run(3); c.io.lever.on=true; const on=L.map(()=>0); for (let t=1;t<30;t++){ w.tick(); L.forEach((l,i)=>{ if (!on[i] && l.lit) on[i]=t; }); }
      c.io.lever.on=false; const off=L.map(()=>0); for (let t=1;t<30;t++){ w.tick(); L.forEach((l,i)=>{ if (!off[i] && !l.lit) off[i]=t; }); }
      return on.every((v,i)=>v>0 && (!i || v>on[i-1])) && off.every((v,i)=>v>0 && (!i || v>off[i-1])); }) ],
  'comparator-reader': [ T('output equals fill, dust decays per block', () => [0,3,9,15].every(f => { const c=Sc.status(f), w=c.world; w.run(4); const lv=[...Array(15)].map((_,k)=>w.get(2+k,0,0).lvl); return (c.comp.out||0)===f && lv.every((v,k)=>v===Math.max(0,f-k)); })) ],
  'comparator-subtractor': [ T('subtract: A - B, floored at 0', () => [[12,5],[5,12],[15,15],[9,0]].every(([a,b]) => { const c=Lg.subtractor(a,b,'sub'), w=c.world; w.run(5); return c.io.comp.out===Math.max(0,a-b) && w.get(2,0,0).lvl===Math.max(0,a-b); })),
          T('compare: A unless B is stronger', () => [[12,5],[5,12],[15,15],[9,0]].every(([a,b]) => { const c=Lg.subtractor(a,b,'cmp'), w=c.world; w.run(5); return c.io.comp.out===(a>=b?a:0); })) ],
  'sculk-latch': [ T('ignores steps beyond 8 blocks', () => { const c=Lg.sculkLatch(), w=c.world; w.run(3); w.vibrate(1,10,0); w.run(30); return !c.io.lamp.lit; }),
          T('latches on a near step and holds', () => { const c=Lg.sculkLatch(), w=c.world; w.run(3); w.vibrate(1,5,0); w.run(60); return c.io.lamp.lit && c.io.sensor.state==='idle'; }),
          T('reset clears it and the button is not heard', () => { const c=Lg.sculkLatch(), w=c.world; w.run(3); w.vibrate(1,5,0); w.run(40); press(w,c.io.reset); w.vibrate(c.io.reset.x,c.io.reset.y,0); w.run(40); return !c.io.lamp.lit; }) ],
  'plate-reveal': [
    T('the plate samples occupancy every 20 game ticks',()=>{
      const {world:w,plate,covers}=Sc.contact(12);
      w.run(4);
      w.stand(plate); w.tick();
      w.stand(plate,false); w.run(9);
      if (!plate.on || !covers.every(b=>b.z===0)) return false;
      w.tick();
      if (plate.on) return false;
      w.run(4);
      return covers.every(b=>b.z===1);
    }),
    T('revealed on step 3',()=>{
      const {world:w,plate,covers}=Sc.contact(10);
      w.run(4); w.stand(plate);
      return first(w,()=>covers.every(b=>b.z===0))===3;
    })
  ],
  'shuttle': [
    T('four blocks each way, exact return after three round trips',()=>{
      const g=buildShuttle(), w=g.world;
      w.run(5);
      const home=snapIn(w,()=>true);
      for (let i=0;i<6;i++){
        g.lever.on=!g.lever.on;
        if (first(w,()=>g.docked(g.lever.on?4:0))!==21) return false;
        w.run(3);
        if (w.ev.length || (!g.lever.on && snapIn(w,()=>true)!==home)) return false;
      }
      return true;
    }),
    T('no pulse reaches the machine with the input observer removed',()=>{
      const g=buildShuttle();
      g.world.set(2,-4,0,null); g.world.run(5); g.lever.on=true; g.world.run(24);
      return g.docked(0);
    })
  ],
  'flying-machine': [ T('flies out and returns identical', () => { const G=buildDoor(1,{ halves:['top'], trigger:'lever' }), w=G.world, sn=()=>snapIn(w,b=>b.y===1||b.y===2); w.run(5); const c0=sn(); G.lever.on=true; w.run(80); const moved = !w.get(0,1,G.L+1); G.lever.on=false; w.run(80); return moved && sn()===c0; }),
          T('timing: first move +8, then every 5 ticks', () => { const G=buildDoor(1,{ halves:['top'], trigger:'lever' }), w=G.world, h=()=>{ let z=1e9; for (const b of w.c.values()) if (b.x===0 && (b.y===1||b.y===2) && b.t!=='obsidian') z=Math.min(z,b.z); return z-G.L; }; w.run(5); G.lever.on=true; const ts=[]; let last=0; for (let t=1;t<40;t++){ w.tick(); if (h()!==last){ last=h(); ts.push(t); } } return ts.slice(0,4).join()==='11,16,21,26'; }) ],
  'split-door': [ T('opens fully and recloses identical, twice (lever)', () => { const G=buildDoor(6,{ trigger:'lever' }), w=G.world, sn=()=>snapIn(w,b=>b.y===1||b.y===2); w.run(5); const c0=sn(); let ok=true; for (let k=0;k<2;k++){ G.lever.on=true; w.run(80); ok = ok && doorArea(G)===0; G.lever.on=false; w.run(80); ok = ok && sn()===c0; } return ok; }),
          T('sculk trigger opens; reset closes; it cannot hear itself', () => { const G=buildDoor(6), w=G.world; w.run(5); w.vibrate(G.sensor.x,G.sensor.y+4,G.sensor.z); w.run(90); const a=doorArea(G)===0; press(w,G.button);  w.run(120); return a && doorArea(G)===G.W*4*G.L; }),
          T('timing: open +47, closed +56 (widths 2 and 16)', () => [2,16].every(W => { const G=buildDoor(W,{ trigger:'lever' }), w=G.world; w.run(5); G.lever.on=true; const o=first(w,()=>doorArea(G)===0); w.run(40); G.lever.on=false; return o===47 && first(w,()=>doorArea(G)===G.W*4*G.L)===56; })),
          T('sculk trigger at width 16, cargo 4', () => { const G=buildDoor(16,{ Rc:4, Fc:4 }), w=G.world; w.run(5); w.vibrate(G.sensor.x,G.sensor.y+4,G.sensor.z); w.run(90); const a=doorArea(G)===0; press(w,G.button);  w.run(150); return a && doorArea(G)===G.W*4*G.L; }) ],
  'piston-door-2x2': [ T('opens and recloses identical, twice', () => { const G=buildPistonDoor(), w=G.world, sn=()=>snapIn(w,()=>true), clear=()=>[0,1].every(x=>[0,1].every(z=>!w.get(x,0,z))); w.run(5); const c0=sn(); let ok=true; for (let k=0;k<2;k++){ G.lever.on=true; w.run(10); ok = ok && clear(); G.lever.on=false; w.run(10); ok = ok && sn()===c0; } return ok; }),
          T('timing: open +3, closed +3', () => { const G=buildPistonDoor(), w=G.world, sn=()=>snapIn(w,()=>true), clear=()=>[0,1].every(x=>[0,1].every(z=>!w.get(x,0,z))); w.run(5); const c0=sn(); G.lever.on=true; const o=first(w,clear); w.run(10); G.lever.on=false; return o===3 && first(w,()=>sn()===c0)===3; }) ],
  'hidden-2x2': [ T('opens a clear passage and recloses identical, twice', () => { const H=buildHidden(), w=H.world, sn=()=>snapIn(w,b=>b.y<=H.F), clear=()=>{ for (const x of [0,1]) for (let y=0;y<=H.F;y++) for (const z of [0,1]) if (w.get(x,y,z)) return false; return true; }; w.run(3); const c0=sn(); let ok=true; for (let k=0;k<2;k++){ H.lever.on=true; w.run(25); ok = ok && clear(); H.lever.on=false; w.run(25); ok = ok && sn()===c0; } return ok; }),
          T('timing: open +11, closed +15', () => { const H=buildHidden(), w=H.world, sn=()=>snapIn(w,b=>b.y<=H.F); w.run(3); const c0=sn(); H.lever.on=true; const o=first(w,()=>hiddenClear(H)); w.run(20); H.lever.on=false; return o===11 && first(w,()=>sn()===c0)===15; }),
          T('sculk opens, reset closes identical and it cannot hear itself', () => { const H=buildHidden({ trigger:'sculk' }), w=H.world, sn=()=>snapIn(w,b=>b.y<=H.F); w.run(3); const c0=sn(); w.vibrate(H.sensor.x,H.sensor.y-4,H.sensor.z); w.run(60); const a=hiddenClear(H); press(w,H.button);  w.run(100); return a && sn()===c0; }) ],
  'hidden-plaque': [ T('opens all bands and recloses identical, twice', () => { const P=buildPlaque(8,2,{ trigger:'lever' }), w=P.world, sn=()=>snapIn(w,b=>b.y<=P.F); w.run(3); const c0=sn(); let ok=true; for (let k=0;k<2;k++){ P.lever.on=true; w.run(30); ok = ok && plaqueClear(P); P.lever.on=false; w.run(30); ok = ok && sn()===c0; } return ok; }),
          T('sculk opens, reset closes and stays closed', () => { const P=buildPlaque(8,2), w=P.world; w.run(3); w.vibrate(P.sensor.x,P.sensor.y-4,P.sensor.z); w.run(40); const a=plaqueClear(P); press(w,P.button);  w.run(80); return a && !plaqueClear(P); }),
          T('timing: two bands open +23, closed +27', () => { const P=buildPlaque(8,2,{ trigger:'lever' }), w=P.world, sn=()=>snapIn(w,b=>b.y<=P.F); w.run(3); const c0=sn(); P.lever.on=true; const o=first(w,()=>plaqueClear(P)); w.run(20); P.lever.on=false; return o===23 && first(w,()=>sn()===c0)===27; }),
          T('sculk trigger at width 20, 3 bands', () => { const P=buildPlaque(20,3), w=P.world; w.run(3); w.vibrate(P.sensor.x,P.sensor.y-4,P.sensor.z); w.run(40); const a=plaqueClear(P); press(w,P.button);  w.run(80); return a && !plaqueClear(P); }) ],
  'bulb-toggle': [
    T('rising edges flip the bulb, falling edges preserve the bit',()=>{
      const {world:w,io}=Lg.bulbToggle();
      return [15,15,0,0,15].every(expected=>{
        io.lever.on=!io.lever.on; w.run(5);
        return !!io.bulb.lit===!!expected && io.comp.out===expected && !!io.lamp.lit===!!expected;
      });
    })
  ],
  'hopper-transfer': [
    T('the comparator responds exactly two game ticks after the first delivery',()=>{
      const {world:w,io}=Lg.transferLine(true);
      w.run(4); w.gameTick();
      io.lock.on=false;
      for (let t=1;t<=11;t++){
        w.gameTick();
        if (io.barrel.stacks[0]!==Number(t>=9) || io.comp.out!==Number(t>=11)) return false;
      }
      return io.lamp.lit;
    }),
    T('locked hopper waits, then pushes and pulls every four ticks',()=>{
      const {world:w,io}=Lg.transferLine(true);
      w.run(8);
      if (io.source.stacks[0]!==4 || io.barrel.fill) return false;
      io.lock.on=false;
      for (let t=0;t<=16;t++){
        w.tick();
        if (io.barrel.stacks[0]!==Math.floor(t/4) ||
            io.source.stacks[0]+io.device.stacks[0]+io.barrel.stacks[0]!==4) return false;
      }
      return io.lamp.lit && io.device.fill===0;
    })
  ],
  'dropper-feed': [
    T('one item per press and no duplication on empty',()=>{
      const {world:w,io}=Lg.transferLine(false); w.run(5);
      for (let i=0;i<5;i++){
        press(w,io.button); w.run(2);
        if (io.barrel.stacks[0]!==Math.min(4,i)) return false;
        w.run(12);
        if (io.barrel.stacks[0]!==Math.min(4,i+1)) return false;
      }
      return io.source.fill===0 && io.lamp.lit;
    }),
    T('full inventory refuses the item',()=>{
      const {world:w,io}=Lg.transferLine(false);
      io.barrel.fill=15; press(w,io.button); w.run(20);
      return io.barrel.fill===15 && io.source.stacks[0]===4;
    })
  ],
  'pearl-launcher': [
    T('bubble column holds a thrown pearl for 1,000 game ticks',()=>{
      const g=buildHiddenLauncherNav(1), it=g.items[0];
      for (let t=0;t<500;t++){
        g.world.tick();
        if (it.pearl.gone || it.pearl.z<.6 || it.pearl.z>1.7 || it.pearl.y!==.5) return false;
      }
      return g.world.bubbleColumn(it.xc,.5,.5);
    }),
    T('all bays launch independently and return to their initial blocks',()=>{
      for (let n=1;n<=6;n++){
        const g=buildHiddenLauncherNav(n), w=g.world, home=snapIn(w,()=>true);
        for (const it of g.items){
          if (!g.release(it) || g.release(it) || g.restock(it)) return false;
          let open=false,side=false,up=false;
          for (let t=0;t<50;t++){
            w.tick();
            if (it.cover.z===2) open=true;
            if (open && it.side.ext && it.pearl.vy>.9) side=true;
            if (side && it.up.ext && it.pearl.vz>.8) up=true;
            if (g.items.some(other=>other!==it && (other.pearl.gone || other.pearl.y!==.5 || !g.ready(other)))) return false;
          }
          if (!up || g.where(it)!=='landed' || !g.ready() || snapIn(w,()=>true)!==home || !g.restock(it)) return false;
        }
      }
      return true;
    }),
    T('three notes from physical rising edges, in order',()=>{
      const g=buildHiddenLauncherNav(1);
      g.release(g.items[0]); g.world.run(42);
      return g.notes.map(n=>n.t+':'+n.pitch).join()==='1:6,3:10,4:13';
    }),
    T('fresh throws across the stasis cycle land at the same target',()=>{
      const g=buildHiddenLauncherNav(1), it=g.items[0];
      for (let wait=0;wait<32;wait++){
        g.world.run(wait);
        if (!g.release(it)) return false;
        g.world.run(48);
        if (g.where(it)!=='landed' || !g.restock(it) || g.world.entities.length!==1) return false;
      }
      return true;
    }),
    T('removing the horizontal repeater prevents a launch',()=>{
      const g=buildHiddenLauncherNav(1), it=g.items[0];
      g.world.set(it.xc+1,-3,1,null);
      g.release(it); g.world.run(48);
      return !it.pearl.gone && it.pearl.y===.5;
    }),
    T('each 50 ms half-step exposes the projectile and actual stroke position',()=>{
      const g=buildHiddenLauncherNav(1), it=g.items[0], w=g.world;
      if (!g.release(it)) return false;
      for (let t=0;t<=69;t++){
        w.gameTick();
        if (t===6 && (w.t-it.striker.mv.t!==.5 || it.pearl.vy!==1)) return false;
        if (t===7 && w.t-it.striker.mv.t!==1) return false;
        if (t===8 && (w.t-it.pad.mv.t!==.5 || it.pearl.vz!==1)) return false;
        if (!!it.pearl.gone!==(t===69)) return false;
      }
      return g.where(it)==='landed';
    }),
    T('an unrelated impact at the destination never counts as a landing',()=>{
      const g=buildHiddenLauncherNav(1), it=g.items[0];
      for (let y=46;y<=48;y++) g.world.put(it.xc,y,0,'stone');
      g.release(it); g.world.run(48);
      return g.where(it)==='missed';
    }),
    T('a blocked shutter intercepts the projectile',()=>{
      const g=buildHiddenLauncherNav(1), it=g.items[0];
      g.world.set(it.xc,1,1,null);
      g.world.put(it.xc,1,1,'obsidian');
      g.release(it); g.world.run(48);
      return g.where(it)==='missed' && it.pearl.impact[1]===1;
    }),
    T('flight integrates gravity then drag twice per redstone tick',()=>{
      const g=buildHiddenLauncherNav(1), it=g.items[0];
      g.release(it); g.world.run(7);
      const p=it.pearl;
      let {y,z,vy,vz}=p;
      for (let i=0;i<2;i++){ vy*=Math.fround(.99); vz=(vz-.03)*Math.fround(.99); y+=vy; z+=vz; }
      g.world.tick();
      return [p.y-y,p.z-z,p.vy-vy,p.vz-vz].every(d=>Math.abs(d)<1e-9);
    })
  ]
};
// Generic checks every entry gets, run through build(params) at every parameter edge (min, default, max, each option).
const edges = e => (e.params||[]).reduce((acc,p) => acc.flatMap(a => [...new Set(p.options || [p.min, p.def, p.max])].map(v => ({ ...a, [p.key]:v }))), [{}]);
const fail = (p, msg) => { throw new Error(`${msg} with ${JSON.stringify(p)}`); };
function wellFormed(e){
  for (const p of edges(e)){
    const c = e.build(p), w = c.world, bx = c.box;
    if (!w || typeof w.tick!=='function') fail(p, 'no world');
    if (!Array.isArray(bx) || bx.length!==6 || !bx.every(Number.isFinite) || bx[0]>bx[1] || bx[2]>bx[3] || bx[4]>bx[5]) fail(p, 'bad box');
    for (const [k,v] of Object.entries(c.io||{})) if (v && !(Array.isArray(v)?v:[v]).every(b => b && w.get(b.x,b.y,b.z)===b)) fail(p, `io.${k} is not a block in the world`);
    for (const ctl of e.controls) if (ctl.io && !(ctl.io in (c.io||{}))) fail(p, `control io '${ctl.io}' missing`);
    if (!e.controls.some(ctl => !ctl.io || (c.io||{})[ctl.io]) && e.controls.length) fail(p, 'no usable control');
    w.run(4); if (e.monitor && typeof e.monitor(c)!=='object') fail(p, 'monitor did not return an object');
  }
  return true;
}
function leverCycle(e){
  for (const p of edges(e)){
    const c = e.build(p), w = c.world, L = c.io && c.io.lever; if (!L) continue;
    w.run(5); const s0 = snapIn(w,()=>true);
    for (let k=0;k<2;k++){ L.on = true; w.run(120); L.on = false; w.run(120); if (snapIn(w,()=>true)!==s0) fail(p, `blocks differ after cycle ${k+1}`); }
  }
  return true;
}
const testsOf = e => [...checks[e.id], T('builds at every parameter edge with valid box, io and controls', () => wellFormed(e)),
  ...(e.controls.some(c => c.kind==='lever' && c.io==='lever') ? [T('every block returns to its start after two lever cycles (every parameter edge)', () => leverCycle(e))] : [])];
function runTests(e){ return testsOf(e).map(t => { const t0=Date.now(); let pass=false, err=null; try { pass = !!t.fn(); } catch(x){ err = String(x && x.message || x); } return { name:t.name, pass, err, ms:Date.now()-t0 }; }); }
const catalogue=N ? require('../src/catalogue.js') : window.Catalogue;
const api={...catalogue,testsOf,runTests,edges};
if (N) module.exports=api; else window.Catalogue=api;
})();
