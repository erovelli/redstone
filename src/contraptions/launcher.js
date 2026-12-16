// A 5-wide tile. One button powers three note blocks on independent delays.
// A torch holds the shutter down. The other two notes energise the horizontal
// and vertical sticky pistons in sequence, a single redstone tick apart.
function buildHiddenLauncherNav(n){
  const {World} = typeof module!=='undefined' ? require('../engine.js') : window.RS;
  const w=new World(), items=[];
  function throwPearl(home){
    const p=w.spawn('pearl',...home,{projectile:true});
    // A player supplies a fresh pearl. The first game tick in the scene
    // completes 116 ticks of stasis in the bubble column.
    for (let t=0;t<115;t++) w.stepProjectile(p);
    return p;
  }
  for (let i=0;i<n;i++){
    const xc=6*i+2;
    const P=(x,y,z,t,o)=>w.put(xc+x,y,z,t,o);
    const wire=(x,y,z,t='dust',o)=>{
      P(x,y,z-1,(x===0&&y===-3)||(x===-1&&y===-2&&z===3)?'glass':'obsidian',{buried:true});
      return P(x,y,z,t,{buried:true,...o});
    };
    const pitch=[6,8,10,11,13,15][i%6];
    const note=(x,y,z,delta)=>P(x,y,z,'noteblock',{pitch:pitch+delta});
    const button=wire(0,-6,4,'button',{att:'D',on:false});
    for (let y=-5;y<=-3;y++) wire(0,y,3);
    wire(0,-2,3,'repeater',{d:'S',delay:1});
    // Hold the shutter up past both return strokes. Otherwise the retreating
    // slime grabs its glass, or the launch pad is left stuck to the shutter.
    for (const [y,delay] of [[-5,4],[-4,2],[-3,1]]) wire(-1,y,3,'repeater',{d:'S',delay});
    wire(-1,-2,3); wire(-2,-2,3); wire(-2,-1,3);
    wire(-1,-1,3,'repeater',{d:'E',delay:1});
    const chord=[note(0,-1,3,0)];
    const torch=P(0,0,3,'torch',{att:'N',lit:true});
    const shutter=P(0,1,3,'piston',{d:'D',s:true,ext:true});
    P(0,1,2,'head',{d:'D',s:true,p:shutter});
    const cover=P(0,1,1,'glass');

    for (const s of [-1,1]){
      wire(s,-6,3); wire(s*2,-6,3); wire(s*2,-5,2); wire(s*2,-4,1);
    }
    wire(1,-4,1);
    wire(1,-3,1,'repeater',{d:'S',delay:3});
    chord.push(note(1,-2,1,4));
    const side=P(0,-2,1,'piston',{d:'S',s:true});
    const striker=P(0,-1,1,'slime');
    wire(-2,-3,0); wire(-2,-2,-1);
    wire(-2,-1,-1,'repeater',{d:'S',delay:3});
    wire(-2,0,-1); wire(-1,0,-1);
    wire(-1,1,-1,'repeater',{d:'S',delay:1});
    chord.push(note(-1,2,-1,7));
    const up=P(0,2,-1,'piston',{d:'U',s:true});
    const pad=P(0,2,0,'slime');

    const soul=P(0,0,-1,'soulsand');
    P(0,0,0,'water');
    for (const [x,y] of [[-1,0],[1,0],[0,-1],[0,1]]) P(x,y,0,'obsidian');
    // Immovable lintel behind the raised shutter. Wood trims each bay.
    P(0,0,2,'obsidian');
    for (const x of [-2,-1,1,2]) for (let z=0;z<=3;z++){
      P(x,1,z,z===3 && Math.abs(x)===1?'planks':'wall');
    }
    for (const x of [-2,-1,0,1,2]) P(x,1,-2,'wall');
    if (i<n-1) for (let z=-2;z<=3;z++) P(3,1,z,'wall');
    for (let y=46;y<=48;y++) P(0,y,0,'stone',{target:true});
    const home=[xc+.5,.5,1.8], pearl=throwPearl(home);
    items.push({i,xc,button,torch,shutter,cover,chord,side,striker,up,pad,soul,home,pearl,pistons:[shutter,side,up]});
  }
  const stored=it=>!it.pending && !it.button.on && it.shutter.ext && it.cover.y===1 && it.cover.z===1 &&
    !it.side.ext && it.striker.y===-1 && !it.up.ext && it.pad.z===0 && it.chord.every(b=>!b.on);
  const ready=it=>it ? stored(it) : items.every(stored);
  // The live bench can time a button press for the next clear crossing.
  // The compiler records a fixed, validated launch window for the UI.
  function windowFor(it){
    const sample={...it.pearl};
    w.stepProjectile(sample); // Position at the button's clock edge.
    for (let gt=1;gt<=80;gt++){
      w.stepProjectile(sample);
      if (gt<6 || gt%2 || sample.z<=1) continue;
      // The pearl must clear the water rim and intersect the first half
      // of the vertical pad stroke two game ticks later.
      const crossing={...sample};
      w.stepProjectile(crossing);
      if (crossing.z<=1) continue;
      w.stepProjectile(crossing);
      if (crossing.z>1 && crossing.z<1.5) return (gt-6)/2;
    }
    return -1;
  }
  function release(it){
    if (!items.includes(it) || !ready(it) || it.pearl.gone || it.pearl.y>1) return false;
    const delay=windowFor(it);
    if (delay<0) return false;
    it.pending=true;
    w.at(w.t+delay,()=>{ it.pending=false; w.press(it.button,w.t); });
    return true;
  }
  function restock(it){
    if (!items.includes(it) || !ready(it)) return false;
    const index=w.entities.indexOf(it.pearl);
    if (index<0) return false;
    w.entities.splice(index,1);
    it.pearl=throwPearl(it.home);
    return true;
  }
  function where(it){
    if (it.pearl.gone){
      const impact=it.pearl.impact;
      return impact && impact[0]===it.xc && w.get(...impact)?.target ? 'landed' : 'missed';
    }
    if (it.pearl.y>2) return 'launched';
    if (it.striker.y===0) return 'launching';
    if (!it.shutter.ext || it.button.on) return 'opening';
    return it.pending?'arming':'closed';
  }
  return {world:w,items,cols:6*n-1,box:[0,6*n-2,-6,2,-2,4],release,restock,where,ready,windowFor,notes:w.notes};
}
// Compatibility entry points use the same physically verified machine.
function buildLauncherNav(n){ return buildHiddenLauncherNav(n); }
function buildSharedLauncherNav(n){ return buildHiddenLauncherNav(n); }
if (typeof module!=='undefined') module.exports={buildHiddenLauncherNav,buildLauncherNav,buildSharedLauncherNav};
