// One pair of vertical pullers per column. Each moves a two-block slime
// or honey carriage that takes the retracted face piston AND its brick
// into a pocket. Alternating materials keep neighbouring columns independent.
function buildPlaque(W, nBands=3, opt={}){
  const RSx = typeof module!=='undefined' ? require('../engine.js') : window.RS;
  const w=new RSx.World(), F=6, passage=!!opt.passage, mid=Math.floor((W-1)/2);
  const bands=Array.from({length:nBands},(_,i)=>(passage?0:1)+10*(nBands-1-i));
  const bricks=[], pistons=[], feeds=[], carriages=[];
  const P=(...args)=>w.put(...args);
  const wire=(x,y,z,t='dust',o)=>{
    P(x,y,z-1,'obsidian',{plaque:true});
    return P(x,y,z,t,o);
  };
  function piston(x,y,z,d){
    const p=P(x,y,z,'piston',{d,s:true,ext:true});
    const [dx,dy,dz]=RSx.D[d];
    P(x+dx,y+dy,z+dz,'head',{d,s:true,p});
    pistons.push(p);
  }

  const shift=passage?-3:0, bus=2+shift, tap=bus-9;
  const spine=tap-(nBands>1?2:0), home=bands[Math.floor(nBands/2)]+1;
  // Each tap reads the same toggle through a bulb and comparator. Carrier
  // taps are 3/4 observers further away. A second, delayed input to the
  // face inverter holds it off until the carriages have returned.
  function row(h,face){
    const X=mid, Y=bus-2;
    P(X,tap+1,h,'observer',{d:'N'});
    P(X,tap+2,h,'bulb');
    wire(X,tap+3,h,'comparator',{d:'S'});
    wire(X,Y-3,h);
    wire(X,Y-2,h);
    wire(X,Y-1,h,'repeater',{d:'S',delay:1});
    if (face){
      for (let x=X+1;x<=X+2;x++) wire(x,Y-3,h);
      for (let y=Y-2;y<=Y-1;y++) wire(X+2,y,h,'repeater',{d:'S',delay:4});
      wire(X+2,Y,h);
      wire(X+1,Y,h,'repeater',{d:'W',delay:1});
    }
    P(X,Y,h,'stone');
    feeds.push(P(X,Y+1,h,'torch',{att:'N',lit:true}));
    if (face && passage){
      // Bring power in from the jambs to keep the full passage walkable.
      for (let x=-2;x<=W+1;x++) wire(x,bus,h);
      for (const x of [-2,W+1]){
        for (let y=bus+1;y<=F-2;y++) wire(x,y,h);
        wire(x<0?-1:W,F-2,h,'repeater',{d:x<0?'E':'W',delay:1,on:true});
      }
    } else {
      for (let y=bus;y<2;y++) wire(X,y,h);
      for (let x=0;x<W;x++){
        wire(x,2,h);
        // The upper repeater directly drives the upper face piston. Its
        // neighbour update also actuates the lower one by quasi-connectivity.
        wire(x,3,h,'repeater',{d:'S',delay:1,on:true,plaque:true});
      }
    }
  }
  for (const z of bands){
    for (let x=0;x<W;x++){
      const sticky=x%2?'honey':'slime';
      for (const h of [z,z+1]){
        bricks.push(P(x,F,h,'bricks'));
        piston(x,F-2,h,'S');
      }
      for (const [h,d,shelf] of [[z-3,'U',z-1],[z+4,'D',z+2]]){
        piston(x,F-2,h,d);
        for (const y of [F-2,F-1]) carriages.push(P(x,y,shelf,sticky));
      }
    }
    for (let h=z-3;h<=z+4;h++) P(mid,tap,h,'observer',{d:h===z+1?'N':h<z+1?'U':'D'});
    if (nBands>1) P(mid,tap-1,z+1,'observer',{d:'N'});
    row(z+1,true);
    row(z-3,false);
    row(z+4,false);
  }
  if (nBands>1){
    for (let h=bands.at(-1)+1;h<=bands[0]+1;h++)
      P(mid,spine,h,'observer',{d:h===home?'N':h<home?'U':'D'});
  }
  let lever, latch;
  if (opt.trigger==='lever'){
    lever=wire(mid,spine-1,home,'lever',{att:'D',on:false});
  } else {
    latch=RSx.addLatch(w,mid,spine-4,-1,{z:home});
    for (let x=mid;x<=mid+3;x++) for (let y=spine-6;y<=spine-2;y++) P(x,y,home-1,'ground');
    wire(mid,spine-1,home,'repeater',{d:'S',delay:1});
  }
  const bottom=bands.at(-1)-4, top=bands[0]+4;
  for (let x=-1;x<=W;x++) for (let h=bottom;h<=top;h++){
    if (!w.get(x,F,h)) P(x,F,h,'wall');
  }
  const box=[-2,Math.max(W+1,mid+3),spine-(latch?6:1),F,bottom,top];
  return {world:w,F,W,bands,lever,bricks,feeds,pistons,carriages,sensor:latch?.sensor,button:latch?.button,box};
}
if (typeof module!=='undefined') module.exports = {buildPlaque};
