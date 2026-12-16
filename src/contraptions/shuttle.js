// Two interlocking halves. Each observer faces out, powering the opposite-facing
// piston behind it. Obsidian limits travel to four blocks in either direction.
function buildShuttle(){
  const {World} = typeof module !== 'undefined' ? require('../engine.js') : window.RS;
  const world = new World();
  const put = (x,z,t,opt) => world.put(x,0,z,t,opt);
  for (const x of [-1,8]) for (const z of [0,1]) put(x,z,'obsidian');
  const left = put(0,0,'observer',{d:'W'});
  const east = put(1,0,'piston',{d:'E',s:true});
  for (const x of [0,1]) put(x,1,'slime');
  for (const x of [2,3]) put(x,0,'slime');
  const west = put(2,1,'piston',{d:'W',s:true});
  const right = put(3,1,'observer',{d:'E'});

  // Both stations receive the same pulse. Only the docked piston is adjacent.
  const stations = [[1,-1,0],[6,-1,1]];
  for (const cell of stations) world.put(...cell,'obsidian',{station:true});
  // A step in the dust line carries the pulse up to the return station.
  const supported = (x,y,z,t,o) => {
    world.put(x,y,z-1,'obsidian');
    return world.put(x,y,z,t,o);
  };
  for (let x=1;x<=6;x++) supported(x,-3,x>=5?1:0,'dust');
  for (const [x,y,z] of stations) supported(x,y-1,z,'repeater',{d:'S',delay:1});
  supported(2,-4,0,'observer',{d:'N'});
  const lever = supported(2,-5,0,'lever',{on:false,att:'D'});
  const docked = x => left.x===x && right.x===x+3 && !east.ext && !west.ext;
  return {world, lever, left, right, east, west, docked, stations, box:[-1,8,-5,0,-1,1]};
}
if (typeof module !== 'undefined') module.exports = {buildShuttle};
