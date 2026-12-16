// Tick-based 3D redstone engine. x = east, y = toward the viewer (N = away), z = up. 1 tick = 100 ms.
const D = { N:[0,-1,0], E:[1,0,0], S:[0,1,0], W:[-1,0,0], U:[0,0,1], D:[0,0,-1] };
const OPP = { N:'S', S:'N', E:'W', W:'E', U:'D', D:'U' };
const DL = ['N','E','S','W','U','D'], HL = ['N','E','S','W'];
const K = (x,y,z) => ((x+512)*1024 + (y+512))*1024 + (z+512);
const CONDUCT = new Set(['bricks','wallb','stone','obsidian','lamp','barrel','slime','ground','wall','wool','planks','noteblock','dropper','dispenser','bulb']);
const MOVABLE = new Set(['wallb','ground','rblock','wool','bricks','stone','slime','honey','lamp','observer','piston','planks','noteblock','soulsand','glass','bulb']);
const STICKY = new Set(['slime','honey']);
const NONSOLID = new Set(['dust','repeater','comparator','torch','lever','button','plate','sculk','water']);
const SLOTS = {barrel:27, hopper:5, dropper:9, dispenser:9};
// A fill value is a convenience for building a real set of stacks. The
// comparator always measures the slots, including partially filled stacks.
function inventory(b){
  const capacity = SLOTS[b.t], fill = b.fill;
  b.stacks = Array.from({length:capacity}, (_,i)=>b.stacks?.[i] || 0);
  Object.defineProperty(b,'fill',{
    enumerable:true,
    get(){
      const fullness = this.stacks.reduce((f,n,i)=>f+n/(this.limits?.[i]||64),0);
      return fullness ? 1+Math.floor(14*fullness/capacity) : 0;
    },
    set(level){
      if (!Number.isInteger(level) || level<0 || level>15) throw RangeError('Fill must be 0 to 15');
      const n = level ? Math.max(1,Math.ceil((level-1)*capacity*64/14)) : 0;
      this.stacks = this.stacks.map((_,i)=>Math.max(0,Math.min(64,n-64*i)));
    }
  });
  if (fill!=null) b.fill = fill;
}
const moving = (b, t) => b.mv?.t > t-1;
const live = (b, t) => !(b.t==='piston' && b.ext) && !moving(b,t);

// Torch RS latch. A at (ox,oy); output Q on the dust row (ox..ox+3, oy-2*s). s=1: dust row north, inputs south; s=-1 mirrored.
function addLatch(w, ox, oy, s=1, opt={}){
  const N = s===1 ? 'N' : 'S', Sd = s===1 ? 'S' : 'N', P = (u,v,t,o={}) => w.put(ox+u, oy+v*s, opt.z||0, t, o);
  P(0,0,'stone'); P(1,0,'torch',{att:'W',lit:true}); P(2,0,'repeater',{d:'E',delay:1,on:true,inp:true}); P(3,0,'stone');
  P(3,-1,'torch',{att:Sd,lit:false});
  for (let u=0;u<4;u++) P(u,-2,'dust');
  P(0,-1,'repeater',{d:Sd,delay:1});
  P(0,1,'repeater',{d:N,delay:1}); const sensor = opt.set==='button' ? P(0,2,'button',{on:false,att:'D'}) : P(0,2,'sculk');
  P(3,1,'repeater',{d:N,delay:1}); const button = P(3,2,'button',{on:false,att:'D'});
  if (opt.set!=='button'){ P(1,2,'wool'); P(2,2,'wool'); }
  return { sensor, set:sensor, button, reset:button, tB:w.get(ox+3, oy-s, opt.z||0), qRow: oy-2*s };
}
// Open/close sequencer. Lever L at (bx,by-1) feeding dust at (bx,by). Outputs are high while closed.
// Lever on: P1 falls (~2t), P2 (~5t), P3 (~10t). Lever off: P3 rises (~2t), P2 (~5t), P1 (~11t).
// P1 = NOT(L OR L+8)  (torch AND gate) ; P2 = S+4 ; P3 = S OR S+8 (two repeaters into one block) ; S = NOT L.
// An extra source (e.g. a latch) can drive L through a repeater placed at (bx-4,by) facing east.
function addSequencer(w, bx, by, opt={}){
  const Bp = (u,v,t,o={}) => w.put(bx+u,by+v,0,t,o), out = opt.out || 'feed';
  const sink = (u,v) => out==='lamp' ? Bp(u,v,'lamp',{lit:true}) : Bp(u,v,'obsidian',{feed:true});
  Bp(0,0,'dust'); const lever = Bp(0,-1,'lever',{on:false,att:'D'});
  Bp(1,0,'dust'); Bp(2,0,'stone'); Bp(3,0,'torch',{att:'W',lit:true});
  for (let v=0;v<=4;v++) Bp(4,v,'dust');
  Bp(5,0,'repeater',{d:'E',delay:4,on:true,inp:true}); const p2 = sink(6,0);
  Bp(5,4,'repeater',{d:'E',delay:1,on:true,inp:true}); const p3 = sink(6,4);
  Bp(4,5,'repeater',{d:'S',delay:4,on:true,inp:true}); Bp(4,6,'repeater',{d:'S',delay:4,on:true,inp:true});
  for (const [u,v] of [[4,7],[5,7],[6,7],[6,6]]) Bp(u,v,'dust');
  Bp(6,5,'repeater',{d:'N',delay:1,on:true,inp:true});
  for (let v=1;v<=3;v++) Bp(0,v,'dust'); Bp(0,4,'repeater',{d:'S',delay:1});
  Bp(0,5,'stone'); Bp(1,5,'torch',{att:'W',lit:true}); Bp(2,5,'dust'); Bp(2,6,'repeater',{d:'S',delay:1,on:true,inp:true}); const p1 = sink(2,7);
  for (const u of [-1,-2,-3]) Bp(u,0,'dust');
  Bp(-3,1,'repeater',{d:'S',delay:4}); Bp(-3,2,'repeater',{d:'S',delay:4});
  for (let v=3;v<=7;v++) Bp(-3,v,'dust');
  for (const u of [-2,-1,0]) Bp(u,7,'dust');
  Bp(0,6,'repeater',{d:'N',delay:1});
  return { lever, out:[p1,p2,p3], inject:[bx-4,by], bounds:[bx-3,bx+6,by-1,by+7] };
}
class World {
  constructor(){ this.c = new Map(); this.changed = new Set(); this.t = 0; this.pending = new Set(); this.ev = []; this.notes = []; this.sensors = []; this.vibs = []; this.hasWool = false; this.entities = []; this.strong = new Map(); this.weak = new Map(); }
  get(x,y,z){ return this.c.get(K(x,y,z)) || null; }
  set(x,y,z,b){ const k=K(x,y,z); this.changed.add(k); if (b){ b.x=x; b.y=y; b.z=z; this.c.set(k,b); } else this.c.delete(k); }
  put(x,y,z,t,o={}){ const b = Object.assign({ t }, o); if (t==='observer') b.seen = null; if (SLOTS[t]) inventory(b); if (t==='sculk'){ b.state='idle'; b.out=0; this.sensors.push(b); } if (t==='wool') this.hasWool = true; this.set(x,y,z,b); return b; }
  // Entity positions use block units, with velocity per game tick (20 Hz).
  spawn(kind, x, y, z, o={}){ const en = Object.assign({ kind, x, y, z, vx:0, vy:0, vz:0, px:x, py:y, pz:z, ground:false }, o); this.entities.push(en); return en; }
  solidAt(x, y, z){ const fx=Math.floor(x), fy=Math.floor(y), fz=Math.floor(z), b = this.get(fx,fy,fz); if (!b) return false;
    if (NONSOLID.has(b.t)) return false; if (b.t==='trapdoor') return !b.open && (z - fz) >= 0.8125; return true; }
  // Source water is 8/9 of a block high at the surface.
  waterAt(x, y, z){ const b = this.get(Math.floor(x), Math.floor(y), Math.floor(z)); return !!b && b.t==='water'; }
  bubbleColumn(x, y, z){ let k = Math.floor(z); if (!this.waterAt(x, y, k)) return false; while (this.waterAt(x, y, k-1)) k--; const b = this.get(Math.floor(x), Math.floor(y), k-1); return !!b && b.t==='soulsand'; }
  stepProjectile(en){
    if (en.gone) return;
    const {x,y,z}=en, top=Math.floor(z)+1;
    const water=this.waterAt(x,y,z) && (z<top-1/9 || this.waterAt(x,y,top));
    // Java Edition 26.3 applies gravity and inertia BEFORE sweeping the
    // segment. A projectile impacts a block instead of resting on it.
    const drag=Math.fround(water?.8:.99);
    en.vx*=drag;
    en.vy*=drag;
    en.vz=(en.vz-.03)*drag;
    const delta=[en.vx,en.vy,en.vz], source=[x,y,z];
    const times=[];
    for (let i=0;i<3;i++){
      const d=delta[i];
      if (!d) continue;
      const a=source[i], sign=Math.sign(d);
      let b=sign>0 ? Math.floor(a)+1 : Math.ceil(a)-1;
      for (;(b-a)/d<=1;b+=sign) times.push((b-a)/d);
    }
    let step=1;
    for (const t of times.sort((a,b)=>a-b)){
      const p=source.map((v,i)=>v+delta[i]*(t+1e-8));
      if (!this.solidAt(...p)) continue;
      step=t;
      en.gone=true;
      en.impact=p.map(Math.floor);
      break;
    }
    en.x+=en.vx*step; en.y+=en.vy*step; en.z+=en.vz*step;
    en.stasis=this.bubbleColumn(en.x,en.y,en.z);
    if (en.stasis){
      const submerged=this.waterAt(en.x,en.y,Math.floor(en.z)+1);
      en.vz=Math.min(submerged?.7:1.8,en.vz+(submerged?.06:.1));
    }
    if (en.z < -64) en.gone=true;
  }
  stepEntities(){
    for (const en of this.entities){
      if (en.gone) continue;
      if (en.projectile){ this.stepProjectile(en); continue; }
      if (!en.ground) en.vz -= 0.04;
      let nz = en.z + en.vz;
      if (en.vz < 0 && this.solidAt(en.x, en.y, nz - 1e-3)){ nz = Math.floor(nz - 1e-3) + 1; en.vz = 0; }
      else if (en.vz > 0 && this.solidAt(en.x, en.y, nz + .25)){ nz = en.z; en.vz = 0; }
      en.z = nz;
      const nx = en.x + en.vx; if (this.solidAt(nx, en.y, en.z + .1)) en.vx = 0; else en.x = nx;
      const ny = en.y + en.vy; if (this.solidAt(en.x, ny, en.z + .1)) en.vy = 0; else en.y = ny;
      en.ground = en.vz <= 0 && this.solidAt(en.x, en.y, en.z - 1e-3);
      const drag = .98, f = en.ground ? drag*.6 : drag;
      en.vx *= f; en.vy *= f; en.vz *= drag;
      if (en.z < -40 || Math.abs(en.y) > 200 || Math.abs(en.x) > 200) en.gone = true;
    }
  }
  // Sculk sensor: range 8, travel 1 block per game tick, active 15, cooldown 5. Wool occludes.
  vibrate(x,y,z,src,t0=Math.floor(this.t)){
    for (const s of this.sensors){
      if (s.state !== 'idle') continue;
      const d = Math.hypot(s.x-x, s.y-y, s.z-z); if (d > 8) continue;
      if (this.hasWool && this.occluded([x+.5,y+.5,z+.5],[s.x+.5,s.y+.5,s.z+.5])) continue;
      const delay = Math.max(1,Math.floor(d))/2, lv = Math.max(1, 15 - Math.floor(d*15/8));
      s.state = 'pending'; this.vibs.push({ from:[x,y,z], to:[s.x,s.y,s.z], t0, t1:t0+Math.max(.5,d/2) });
      this.at(t0+delay, () => { s.on = true; s.out = lv; s.state = 'active'; });
      this.at(t0+delay+15, () => { s.on = false; s.out = 0; s.state = 'cool'; });
      this.at(t0+delay+20, () => { s.state = 'idle'; });
    }
  }
  occluded(a, b){
    const n = Math.ceil(Math.hypot(b[0]-a[0], b[1]-a[1], b[2]-a[2]) * 4), sk = new Set([K(...a.map(Math.floor)), K(...b.map(Math.floor))]);
    for (let i=1;i<n;i++){ const p = a.map((v,j)=>Math.floor(v+(b[j]-v)*i/n)), k = K(...p); if (sk.has(k)) continue; const c = this.c.get(k); if (c && c.t==='wool') return true; }
    return false;
  }
  nb(b,d){ const v=D[d]; return this.get(b.x+v[0], b.y+v[1], b.z+v[2]); }
  stand(plate,occupied=true){
    if (plate.t!=='plate') throw TypeError('Expected a pressure plate');
    plate.occupied=occupied;
    if (!occupied || plate.on) return;
    const sense=()=>{
      plate.on=plate.occupied;
      if (plate.on) this.at(this.t+10,sense);
    };
    this.at(Math.floor(this.t)+.5,sense);
  }
  press(button,edge=Math.floor(this.t)){
    if (button.on || button.t!=='button') return false;
    button.on=true;
    this.vibrate(button.x,button.y,button.z,'button',edge);
    this.at(edge+10,()=>{
      button.on=false;
      this.vibrate(button.x,button.y,button.z,'button',this.t);
    });
    return true;
  }
  at(t, fn){ this.ev.push({ t, fn }); }
  // Dust can run down the exposed side of a block or up one step
  // if there is headroom. A solid ceiling cuts an ascending trail.
  wire(b,d){
    const [dx,dy] = D[d], x=b.x+dx, y=b.y+dy, adjacent=this.get(x,y,b.z);
    if (adjacent?.t==='dust') return adjacent;
    const up = CONDUCT.has(adjacent?.t) || adjacent?.t==='glass';
    if (up && CONDUCT.has(this.nb(b,'U')?.t)) return;
    const n = this.get(x,y,b.z+(up?1:-1));
    if (n?.t==='dust') return n;
  }
  computePower(){
    const strong = new Map(), weak = new Map(), dust = [];
    const bump = (m,k,v) => { if (v > (m.get(k)||0)) m.set(k,v); };
    for (const b of this.c.values()){
      if (b.t==='dust'){ b.lvl = 0; dust.push(b); continue; }
      let d = null, lv = 0;
      if ((b.t==='repeater' && b.on) || (b.t==='comparator' && b.out>0)){ d = D[b.d]; lv = b.t==='repeater'?15:b.out; }
      else if (b.t==='observer' && b.on){ d = D[OPP[b.d]]; lv = 15; }
      else if ((b.t==='lever'||b.t==='plate'||b.t==='button') && b.on && b.att){ d = D[b.att]; lv = 15; }
      else if (b.t==='sculk' && b.on){ d = D.D; lv = b.out; }
      if (lv){ const n=this.get(b.x+d[0], b.y+d[1], b.z+d[2]); if (n && CONDUCT.has(n.t)) bump(strong, K(n.x,n.y,n.z), lv); }
      if (b.t==='torch' && b.lit && b.att!=='U'){ const n=this.get(b.x, b.y, b.z+1); if (n && CONDUCT.has(n.t)) bump(strong, K(n.x,n.y,n.z), 15); }   // torches strongly power the block above
    }
    const src = (b, f) => {
      if (!f) return 0;
      switch (f.t){
        case 'lever': case 'plate': case 'button': return f.on?15:0;
        case 'sculk': return f.on?f.out:0;
        case 'rblock': return live(f,this.t)?15:0;
        case 'torch': return f.lit?15:0;
        case 'repeater': return (f.on && this.faces(f,b))?15:0;
        case 'comparator': return this.faces(f,b)?f.out:0;
        case 'observer': return (f.on && this.backOf(f,b))?15:0;
        default: return CONDUCT.has(f.t) ? (strong.get(K(f.x,f.y,f.z))||0) : 0;
      }
    };
    const q = [];
    for (const b of dust){ let m=0; for (const d of DL) m=Math.max(m, src(b, this.nb(b,d))); if (m){ b.lvl=m; q.push(b); } }
    q.sort((a,b)=>b.lvl-a.lvl);
    while (q.length){ const b=q.shift(); for (const d of HL){ const n=this.wire(b,d); if (n && n.lvl < b.lvl-1){ n.lvl=b.lvl-1; q.push(n); q.sort((a,c)=>c.lvl-a.lvl); } } }
    for (const b of dust){
      const con = HL.filter(d => { const n=this.nb(b,d); return this.wire(b,d) || (n && this.dustConnects(b,n,d)); });
      b.pts = !con.length ? HL.slice() : con.length===1 ? [con[0], OPP[con[0]]] : con;
      if (b.lvl) for (const d of [...b.pts,'D']){ const n=this.nb(b,d); if (n && CONDUCT.has(n.t)) bump(weak, K(n.x,n.y,n.z), b.lvl); }
    }
    // Conductors notify neighbours when the signal through them changes.
    for (const [before,after] of [[this.strong,strong],[this.weak,weak]]){
      for (const k of before.keys()) if (before.get(k)!==after.get(k)) this.changed.add(k);
      for (const k of after.keys()) if (!before.has(k)) this.changed.add(k);
    }
    this.strong=strong; this.weak=weak;
  }
  faces(b, n){ const d=D[b.d]; return b.x+d[0]===n.x && b.y+d[1]===n.y && b.z+d[2]===n.z; }
  backOf(b, n){ const d=D[b.d]; return b.x-d[0]===n.x && b.y-d[1]===n.y && b.z-d[2]===n.z; }
  dustConnects(b, n, d){
    switch (n.t){
      case 'dust': case 'lever': case 'plate': case 'button': case 'sculk': case 'torch': case 'rblock': return true;
      case 'repeater': case 'comparator': return n.d===d || n.d===OPP[d];
      case 'observer': return this.backOf(n, b);
      default: return false;
    }
  }
  into(tgt, n){
    if (!n) return 0;
    switch (n.t){
      case 'dust': return n.lvl && (n.z===tgt.z+1 || (n.z===tgt.z && n.pts.some(d => n.x+D[d][0]===tgt.x && n.y+D[d][1]===tgt.y))) ? n.lvl : 0;
      case 'repeater': return (n.on && this.faces(n,tgt))?15:0;
      case 'comparator': return this.faces(n,tgt)?n.out:0;
      case 'observer': return (n.on && this.backOf(n,tgt))?15:0;
      case 'lever': case 'plate': case 'button': return n.on?15:0;
      case 'sculk': return n.on?n.out:0;
      case 'rblock': return live(n,this.t)?15:0;
      case 'torch': { if (!n.lit) return 0; const a=D[n.att]; return (n.x+a[0]===tgt.x && n.y+a[1]===tgt.y && n.z+a[2]===tgt.z)?0:15; }
      default: if (CONDUCT.has(n.t)){ const k=K(n.x,n.y,n.z); return Math.max(this.strong.get(k)||0, this.weak.get(k)||0); } return 0;
    }
  }
  poweredAt(b, except){ let m=0; for (const d of DL){ if (d===except) continue; m=Math.max(m, this.into(b, this.nb(b,d))); } return m; }
  updated(b){
    return this.changed.has(K(b.x,b.y,b.z)) || DL.some(d=>{
      const [x,y,z]=D[d];
      return this.changed.has(K(b.x+x,b.y+y,b.z+z));
    });
  }
  quasiPower(b,except){
    // A diagonal source can power the space above without sending a
    // neighbour update here. The old state then persists until an update.
    const direct=this.poweredAt(b,except)>0;
    const desired=direct || this.poweredAt({x:b.x,y:b.y,z:b.z+1},'D')>0;
    if (direct || b.direct!==direct || this.updated(b)) b.energized=desired;
    b.direct=direct;
    return b.energized;
  }
  sideSignal(b,lock=false){
    let value=0;
    for (const d of HL){
      if (d===b.d || d===OPP[b.d]) continue;
      const n = this.nb(b,d);
      if (!n) continue;
      if (n.t==='repeater' || n.t==='comparator') value=Math.max(value,this.into(b,n));
      if (!lock && (n.t==='rblock' || n.t==='dust')) value=Math.max(value,n.t==='rblock'?15:n.lvl);
    }
    return value;
  }
  comparatorInput(b){
    const back=OPP[b.d], n=this.nb(b,back);
    let input=this.into(b,n);
    const read = part => !part ? null : SLOTS[part.t] ? part.fill : part.t==='bulb' ? (part.lit?15:0) : null;
    const direct=read(n);
    if (direct!=null) input=direct;
    else if (CONDUCT.has(n?.t) && input<15) input=read(this.nb(n,back)) ?? input;
    const side=this.sideSignal(b);
    return b.mode==='sub' ? Math.max(0,input-side) : (input>=side?input:0);
  }
  transfer(from,to){
    if (!from?.stacks || !to?.stacks) return false;
    const i=from.stacks.findIndex(n=>n>0), j=to.stacks.findIndex((n,k)=>n<(to.limits?.[k]||64));
    if (i<0 || j<0) return false;
    from.stacks[i]--;
    to.stacks[j]++;
    return true;
  }
  lampPowered(b){ return this.poweredAt(b)>0; }
  updateLamp(b,edge){
    const lit=this.lampPowered(b);
    if (lit) b.lit=true;
    if (b.offAt!=null && b.offAt<=this.t){
      b.offAt=null;
      if (!lit) b.lit=false;
    }
    if (!lit && b.lit && !b.offAt) this.wake(b.offAt=edge+2);
  }
  structure(start, md, pk, hk){
    const mv = D[md], set = new Set(), list = [], stack = [start];
    while (stack.length){
      const b = stack.pop(), k = K(b.x,b.y,b.z);
      if (set.has(k)) continue;
      if (!MOVABLE.has(b.t) || !live(b,this.t)) return null;
      set.add(k); list.push(b);
      if (list.length > 12) return null;
      const fk = K(b.x+mv[0], b.y+mv[1], b.z+mv[2]);
      if (fk === pk) return null;
      const f = this.c.get(fk);
      if (f && fk !== hk && !set.has(fk)) stack.push(f);
      if (STICKY.has(b.t)) for (const d of DL){
        const n = this.nb(b,d); if (!n) continue; const nk=K(n.x,n.y,n.z);
        if (nk===pk || nk===hk || set.has(nk)) continue;
        if (STICKY.has(n.t) && n.t!==b.t) continue;
        if (!MOVABLE.has(n.t) || !live(n,this.t)) continue;
        stack.push(n);
      }
    }
    return list;
  }
  shift(list, md){
    const mv = D[md];
    for (const b of list) this.set(b.x,b.y,b.z,null);
    const landed = new Map();
    for (const b of list){ this.set(b.x+mv[0], b.y+mv[1], b.z+mv[2], b); b.mv = { d:md, t:this.t }; if (b.t==='observer'){ b.firePending = true; b.on=false; } landed.set(K(b.x,b.y,b.z), b); }
    // blocks moving into an entity carry it along; slime also launches it in the push direction
    for (const en of this.entities){ if (en.gone) continue; const b = landed.get(K(Math.floor(en.x), Math.floor(en.y), Math.floor(en.z+.01))); if (!b) continue;
      // For drawing: the fraction of the block's 1-block stroke before its leading face reaches the entity (0.25 wide, bottom at z).
      const a = mv[0] ? 0 : mv[1] ? 1 : 2, s = mv[a], face = [b.x,b.y,b.z][a] + (s > 0 ? 0 : 1), pos = [en.x,en.y,en.z][a];
      const near = a===2 ? (s > 0 ? pos : pos+.25) : pos - s*.125;
      en.hit = { t:Math.floor(this.t), at:Math.max(0, Math.min(1, s*(near - face))) };
      // First half-stroke moves the near face just past the 0.5 boundary.
      // The next game tick's projectile velocity clears the rest of the stroke.
      const length=en.projectile ? Math.max(0,(en.hit.at>.5?1:.5)+.01-en.hit.at) : 1;
      en.x += mv[0]*length; en.y += mv[1]*length; en.z += mv[2]*length; en.ground = false;
      if (b.t==='slime'){ if (mv[0]) en.vx = mv[0]; if (mv[1]) en.vy = mv[1]; if (mv[2]) en.vz = mv[2]; } }
  }
  extend(p){
    const d=D[p.d], f=[p.x+d[0], p.y+d[1], p.z+d[2]], fb=this.get(...f);
    const list = fb ? this.structure(fb, p.d, K(p.x,p.y,p.z), -1) : [];
    if (list === null) return false;
    this.shift(list, p.d);
    this.set(...f, { t:'head', d:p.d, s:p.s, p });
    this.changed.add(K(p.x,p.y,p.z));
    p.ext = true; p.mvAt = this.t; this.wake(this.t+1); p.pushedAt = list.length ? this.t : -9; this.vibrate(p.x,p.y,p.z,'piston',this.t);
    return true;
  }
  retract(p){
    const d=D[p.d], h=[p.x+d[0], p.y+d[1], p.z+d[2]], hb=this.get(...h);
    if (hb && hb.t==='head') this.set(...h, null);
    this.changed.add(K(p.x,p.y,p.z));
    p.ext = false; p.mvAt = this.t; this.wake(this.t+1); this.vibrate(p.x,p.y,p.z,'piston',this.t);
    if (p.s && p.pushedAt !== this.t-1){
      const tb = this.get(h[0]+d[0], h[1]+d[1], h[2]+d[2]);
      if (tb && MOVABLE.has(tb.t) && live(tb,this.t)){ const list = this.structure(tb, OPP[p.d], K(p.x,p.y,p.z), K(...h)); if (list) this.shift(list, OPP[p.d]); }
    }
  }
  sig(x,y,z){ const b=this.get(x,y,z); if (!b) return '0'; return [b.t,b.d||'',b.ext?1:0,b.lit?1:0,b.on?1:0,b.lvl||0,b.out||0,b.open?1:0].join('|'); }
  // A redstone tick contains two game ticks. The engine uses half-tick
  // timestamps so block events can land on either phase of the clock.
  wake(time){ this.pending.add(time); }
  gameTick(){
    const now=this.t, sample=now%1!==0;
    if (!sample) for (const en of this.entities){ en.px=en.x; en.py=en.y; en.pz=en.z; }
    // Entity movement precedes the moving-piston block entity phase.
    // A slime impulse changes velocity now and displacement next game tick.
    this.stepEntities();
    const due=this.ev.filter(e=>e.t<=now);
    if (due.length) this.ev=this.ev.filter(e=>e.t>now);
    due.forEach(e=>e.fn());
    // Player actions arrive between game ticks. Their power is immediate,
    // while the resulting piston events run in the next block-event phase.
    const scheduled=this.pending.delete(now) || due.length>0;
    if (sample || scheduled || !now) this.update(now, sample && !scheduled ? now-.5 : now);
    this.t+=.5;
    if (this.vibs.length) this.vibs=this.vibs.filter(v=>v.t1>=this.t-2);
  }
  tick(){ this.gameTick(); this.gameTick(); }
  update(now,edge){
    this.computePower();
    // Scheduled comparator updates read the live input, including any
    // higher-priority repeaters that have just changed this tick.
    const refresh=[];
    for (const b of this.c.values()) if (b.refresh===now) refresh.push([b,this.comparatorInput(b)]);
    for (const [b,value] of refresh){ b.out=value; b.refresh=null; }
    if (refresh.length) this.computePower();
    const pistons = [], lamps=[];
    for (const b of this.c.values()){
      if (b.mv?.t===now-1) this.changed.add(K(b.x,b.y,b.z));
      if (b.on!=null || b.lvl!=null || b.out!=null || b.lit!=null){
        const signal=b.lvl ?? b.out ?? +!!(b.on||b.lit);
        if (signal!==b.previousSignal){
          b.previousSignal=signal;
          this.changed.add(K(b.x,b.y,b.z));
          if (b.t==='repeater' || b.t==='comparator' || b.t==='observer'){
            const [x,y,z]=D[b.t==='observer'?OPP[b.d]:b.d];
            this.changed.add(K(b.x+x,b.y+y,b.z+z));
          }
        }
      }
    }
    for (const b of this.c.values()){
      switch (b.t){
        case 'lamp': lamps.push(b); break;
        case 'torch': {
          const want = !this.into(b,this.nb(b,b.att));
          if (want!==b.lit && b.pend==null && !(b.burntUntil>now)){
            b.pend=want;
            this.at(edge+1,()=>{
              b.lit=b.pend; b.pend=null;
              if (b.lit) return;
              b.flips=(b.flips||[]).filter(t=>now-t<=30);
              b.flips.push(now);
              if (b.flips.length>=8) b.burntUntil=now+80;
            });
          }
          break;
        }
        case 'repeater': {
          b.locked=this.sideSignal(b,true)>0;
          b.inp=this.into(b,this.nb(b,OPP[b.d]))>0;
          if (!b.locked && !!b.on!==b.inp && !b.scheduled){
            b.scheduled=true;
            this.at(edge+(b.delay||1),()=>{
              b.scheduled=false;
              if (b.locked) return;
              // A scheduled rising edge survives a shorter input pulse.
              b.on=!b.on || b.inp;
            });
          }
          break;
        }
        case 'comparator': {
          const o=this.comparatorInput(b);
          if (o!==b.out && b.refresh==null) this.wake(b.refresh=edge+1);
          break;
        }
        case 'noteblock': {
          const powered=this.poweredAt(b)>0;
          if (powered && !b.on && !this.nb(b,'U')){
            this.notes.push({x:b.x,y:b.y,z:b.z,pitch:b.pitch||0,t:Math.floor(now)});
            if (this.notes.length>48) this.notes.shift();
          }
          b.on=powered;
          break;
        }
        case 'bulb': {
          const powered=this.poweredAt(b)>0;
          if (powered && !b.on) b.lit=!b.lit;
          b.on=powered;
          break;
        }
        case 'hopper': {
          b.locked=this.poweredAt(b)>0;
          if (b.locked || b.next>now || !now) break;
          const pushed=this.transfer(b,this.nb(b,b.d)), pulled=this.transfer(this.nb(b,'U'),b);
          if (pushed || pulled) this.wake(b.next=now+4);
          break;
        }
        case 'dropper': {
          const powered=this.quasiPower(b);
          if (powered && !b.on) this.at(edge+2,()=>this.transfer(b,this.nb(b,b.d)));
          b.on=powered;
          break;
        }
        case 'trapdoor': b.open = this.poweredAt(b) > 0; break;
        case 'piston': pistons.push(b); break;
      }
    }
    // A moving neighbour can wake another quasi-connected piston in
    // the same block-event phase, including the lower row of a flush door.
    let more;
    do {
      more=false;
      const want=pistons.filter(p=>!(p.mvAt>now-1) && !moving(p,now))
        .map(p=>({p,powered:this.quasiPower(p,p.d)}));
      for (const extending of [true,false]) for (const {p,powered} of want){
        if (powered!==extending || !!p.ext===powered || moving(p,now)) continue;
        if (powered){ if (this.extend(p)) more=true; }
        else { this.retract(p); more=true; }
      }
    } while (more);
    this.changed.clear();
    // A source stops powering its old neighbours as soon as a piston
    // picks it up. At the destination it powers them only after landing.
    for (const lamp of lamps) this.updateLamp(lamp,edge);
    for (const b of this.c.values()){
      if (b.t !== 'observer') continue;
      const d=D[b.d], s=this.sig(b.x+d[0], b.y+d[1], b.z+d[2]);
      if (b.seen === null){ b.seen = s; continue; }
      if (b.firePending || s !== b.seen){
        // A moving piston spends two game ticks in transit. Its observer
        // schedules its own two-game-tick delay only after landing.
        const fire=b.firePending?now+2:edge+1;
        b.firePending=false; b.seen=s;
        if (!b.busy){
          b.busy=true;
          this.at(fire,()=>{ b.on=true; });
          this.at(fire+1,()=>{ b.on=false; b.busy=false; });
        }
      }
    }
  }
  run(n){ for (let i=0;i<n;i++) this.tick(); }
}
if (typeof module !== 'undefined') module.exports = { World, D, OPP, DL, HL, K, addLatch, addSequencer };
if (typeof window !== 'undefined') window.RS = { World, D, OPP, DL, HL, K, addLatch, addSequencer };
