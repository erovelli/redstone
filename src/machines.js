// The circuit catalogue and animation compiler use these same factories.
// Only the recorded frames reach the standalone Web Components.
(function(){
const node=typeof module!=='undefined';
const {World}=node ? require('./engine.js') : window.RS;
const shuttle=node ? require('./contraptions/shuttle.js').buildShuttle : buildShuttle;
const plaque=node ? require('./contraptions/plaque.js').buildPlaque : buildPlaque;
const launcher=node ? require('./contraptions/launcher.js').buildHiddenLauncherNav : buildHiddenLauncherNav;
function line(end){
  const w=new World();
  for (let x=0;x<=end;x++) w.put(x,0,-1,'ground');
  return {world:w,box:[0,end,0,0,-1,0]};
}
const machines={
  'redstone-switch':{
    id:'lever-lamp',
    build(){
      const scene=line(4), w=scene.world;
      const lever=w.put(0,0,0,'lever',{on:false,att:'D'});
      for (let x=1;x<4;x++) w.put(x,0,0,'dust');
      const lamp=w.put(4,0,0,'lamp');
      return {...scene,io:{lever,lamp}};
    }
  },
  'redstone-progress':{
    id:'comparator-reader',
    build({fill=0}={}){
      const scene=line(16), w=scene.world;
      const barrel=w.put(0,0,0,'barrel',{fill});
      const comp=w.put(1,0,0,'comparator',{d:'E'});
      for (let x=2;x<=16;x++) w.put(x,0,0,'dust');
      return {...scene,comp,io:{comp,barrel}};
    }
  },
  'redstone-carousel':{
    id:'shuttle',
    build(){
      const g=shuttle();
      return {...g,io:{lever:g.lever}};
    }
  },
  'redstone-panel':{
    id:'hidden-plaque',
    build({width=14,bands=1,trigger='lever'}={}){
      const g=plaque(width,bands,{trigger});
      return {...g,io:{lever:g.lever,sensor:g.sensor,button:g.button}};
    }
  },
  'redstone-nav':{
    id:'pearl-launcher',
    build({items=1}={}){
      const g=launcher(items), {button,shutter,side,up}=g.items[0];
      return {...g,io:{button,shutter,side,up}};
    }
  }
};
if (node) module.exports=machines;
else window.RSMachines=machines;
})();
