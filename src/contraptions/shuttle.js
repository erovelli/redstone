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
  const lever = world.put(0,3,0,'lever',{att:'D',on:false});
  world.put(1,3,0,'observer',{d:'W'});
  world.put(2,3,0,'repeater',{d:'E',delay:1});
  world.put(3,3,0,'obsidian',{feed:true});
  for (let x=0;x<=3;x++) world.put(x,3,-1,'ground');
  world.floor.push({feed:[3,3,0],cells:stations});
  const docked = x => left.x===x && right.x===x+3 && !east.ext && !west.ext;
  return {world, lever, left, right, east, west, docked, box:[-1,8,-1,3,-1,1]};
}
if (typeof module !== 'undefined') module.exports = {buildShuttle};
