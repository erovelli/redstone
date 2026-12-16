// Vertical flying-machine door. Columns are 1 wide (x) and 2 deep (y=1 back, y=2 front).
// Wall at y=0. Top halves park in an attic above, bottom halves in a pit below the floor.
function buildDoor(W, opts={}){
  const RSx = typeof module!=='undefined' ? require('../engine.js') : window.RS;
  const w = new RSx.World();
  const Rc = opts.Rc ?? 2, Fc = opts.Fc ?? 2, L = Rc + 4 + Fc;
  const G = { W, L, Rc, Fc, zMin:-L-1, zMax:3*L, areaZ0:0, areaZ1:2*L };
  for (let x=0;x<W;x++){
    for (let z=G.zMin; z<=G.zMax; z++) w.put(x,0,z,'wall');
    for (const y of [1,2]){ w.put(x,y,G.zMin,'obsidian'); w.put(x,y,G.zMax,'obsidian'); }
  }
  const s1 = [], s2 = [];
  const halvesSel = opts.halves || ['top','bot'];
  if (halvesSel.length === 1) for (let x=0;x<W;x++) for (const y of [1,2]) w.put(x, y, halvesSel[0]==='top' ? L-1 : L, 'obsidian');   // seam stopper when there is no opposite half
  const halves = opts.halves || ['top','bot'];
  for (let x=0; x<W; x++) for (const half of halves){
    const type = ((x%2===0) === (half==='top')) ? 'slime' : 'honey';
    const zOf = m => half==='top' ? L+m : L-1-m;
    const out = half==='top' ? 'U' : 'D', inn = half==='top' ? 'D' : 'U';
    const P = (c,m,t,o={}) => w.put(x, 1+c, zOf(m), t, o);
    for (let m=0; m<Rc; m++){ P(0,m,'stone'); P(1,m,type); }
    P(0,Rc,'observer',{d:inn}); P(1,Rc,type);
    const a = P(0,Rc+1,'piston',{d:out,s:true}); P(1,Rc+1,type);
    P(0,Rc+2,type); const b = P(1,Rc+2,'piston',{d:inn,s:true});
    P(0,Rc+3,type); P(1,Rc+3,'observer',{d:out});
    for (let m=Rc+4; m<L; m++){ P(0,m,type); P(1,m,'stone'); }
    const sh = half==='top' ? L : -L;
    s1.push({ half, cell:[x,0,a.z] });               // wall block behind the closed S1
    const beam = [x,3,b.z+sh];                      // beam block in front of the parked S2
    w.put(...beam,'obsidian',{station:true}); s2.push({ half, cell:beam });
  }
  // A vertical observer chain carries a one-tick pulse to four levels.
  // At each tap a centre-fed bus reaches every column with equal delay.
  const X=-3, Y=1, z=L, mid=Math.floor((W-1)/2);
  const supported=(x,y,h,t,o)=>{
    w.put(x,y,h-1,'obsidian');
    return w.put(x,y,h,t,o);
  };
  let latch=null, lever=null;
  if (opts.trigger==='lever'){
    lever=supported(X-1,Y,z,'lever',{on:false,att:'D'});
  } else {
    latch=RSx.addLatch(w,X-12,Y+2,1,{z});
    for (let x=X-12;x<=X-1;x++) for (let y=Y;y<=Y+4;y++) w.put(x,y,z-1,'ground');
    for (let x=X-8;x<X-1;x++) w.put(x,Y,z,'dust');
    w.put(X-1,Y,z,'repeater',{d:'E',delay:1});
  }
  w.put(X,Y,z,'observer',{d:'W'});
  for (const {cell:[,y,h]} of [...s1,...s2].filter(b=>b.cell[0]===0)){
    const step=Math.sign(h-z), dir=y===0?-1:1;
    for (let k=z+step;k!==h+step;k+=step) w.put(X,Y,k,'observer',{d:step>0?'D':'U'});
    w.put(X,Y+dir,h,'observer',{d:dir>0?'N':'S'});
    const edge=y+dir*4, d=dir===1?'N':'S';
    for (let v=Y+2*dir;v!==edge;v+=dir) supported(X,v,h,'dust');
    for (let x=X;x<=mid;x++) supported(x,edge,h,'dust');
    supported(mid,y+dir*3,h,'repeater',{d,delay:1});
    for (let x=0;x<W;x++){
      supported(x,y+dir*2,h,'dust');
      supported(x,y+dir,h,'repeater',{d,delay:1});
    }
  }
  const box=[latch?X-12:X-1,W-1,-4,7,G.zMin,G.zMax];
  Object.assign(G, {world:w,lever,sensor:latch?.sensor,button:latch?.button,halves,box,yMax:7});
  return G;
}
if (typeof module!=='undefined') module.exports = { buildDoor };
