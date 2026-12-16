// The same retracting face as the panel, with its buses outside the jambs.
function buildHidden(opt={}){
  const make = typeof module!=='undefined' ? require('./plaque.js').buildPlaque : buildPlaque;
  const g=make(2,1,{trigger:'lever',...opt,passage:true});
  g.door=g.bricks;
  return g;
}
if (typeof module!=='undefined') module.exports = {buildHidden};
