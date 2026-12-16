// Shared pixel-art recipes. The circuit inspector paints directly to canvas.
// The project compiler records only the sprites used in the verified clips.
function redstoneTextures(art, pal, powered){
const ANG = { N:0, E:Math.PI/2, S:Math.PI, W:-Math.PI/2 };
const FRONT = { U:'N', D:'S', E:'E', W:'W', S:'face', N:'back' }, TOP = { N:'N', S:'S', E:'E', W:'W', U:'face', D:'back' };
const mix = (a,b,t) => `rgb(${a.map((v,i)=>Math.round(v+(b[i]-v)*t)).join(',')})`;
const hex = h => { const n=parseInt(h.replace('#',''),16); return [n>>16&255, n>>8&255, n&255]; };
const rot = (x, d) => { x.translate(8,8); x.rotate(ANG[d]||0); x.translate(-8,-8); };
const stoneArt = (R,b='#85858c',hi='#a6a6ad',lo='#5f5f67') => { R(0,0,8,8,b); R(0,0,8,.5,hi); R(0,0,.5,8,hi); R(0,7.5,8,.5,lo); R(7.5,0,.5,8,lo); R(2,3,1,1,lo); R(5,5,1,1,lo); R(5,2,1,1,hi); R(1.5,6,1,.5,lo); };
function cubeArt(b, face){
  switch (b.t){
    case 'stone': return art('stone', R => stoneArt(R));
    case 'sculk': { const on = !!b.on; return face==='top' ? art('skT'+on, R => { R(0,0,8,8,'#123f45'); R(1,1,6,6,'#0d2e33'); const c = on ? '#5ff3f0' : '#1f8a90'; R(1,1,1,3,c); R(6,1,1,3,c); R(3.5,0.5,1,4,c); R(2,5,4,1.5,on?'#c8fffd':'#2a6c70'); }) : art('skF'+on, R => { R(0,0,8,8,'#0b2328'); R(0,0,8,1.5,'#155e63'); R(1,3,6,.5,'#123f45'); R(2,5,1,1,on?'#5ff3f0':'#1b5a60'); R(5,5,1,1,on?'#5ff3f0':'#1b5a60'); }); }
    case 'glass': return art('glass', R => { R(0,0,8,8,'rgba(190,230,250,.16)'); R(0,0,8,.5,'rgba(255,255,255,.75)'); R(0,0,.5,8,'rgba(255,255,255,.6)'); R(7.5,0,.5,8,'rgba(255,255,255,.35)'); R(0,7.5,8,.5,'rgba(255,255,255,.35)'); R(1.5,1.5,1,2.5,'rgba(255,255,255,.55)'); });
    case 'wool': return art('wool', R => { R(0,0,8,8,'#e4e0d8'); R(1,1,2,1,'#d0cbc1'); R(4,3,3,1,'#d0cbc1'); R(2,5,2,1,'#d0cbc1'); R(5,6,2,1,'#f4f1ea'); });
    case 'bricks': case 'wallb': return art('bricks', R => { R(0,0,8,8,'#8e8a84'); const m='#6a665f', h='#aaa59d'; R(0,3.5,8,.5,m); R(0,7.5,8,.5,m); R(3.5,0,.5,3.5,m); R(7.5,4,.5,3.5,m); R(0,0,3.5,.5,h); R(4,0,3.5,.5,h); R(0,4,7.5,.5,h); });
    case 'obsidian': { const lit = (b.station||b.feed) && powered(b);
      return art('obs'+lit, R => { R(0,0,8,8,'#1c1430'); R(1,2,2,1,'#3b2a60'); R(5,1,1,2,'#3b2a60'); R(4,5,3,1,'#2e2148'); R(1,6,1,1,'#4a3878'); if (lit){ R(2,2,4,4,'#ff3420'); R(3,3,2,2,'#ffb199'); } }); }
    case 'slime': return art('slime', R => { R(0,0,8,8,'#7bcb52'); R(2,2,4,4,'#58a835'); R(1,1,2,.5,'#b8f095'); R(1,1,.5,2,'#b8f095'); R(0,7.5,8,.5,'#4c9430'); });
    case 'honey': return art('honey', R => { R(0,0,8,8,'#f2a83a'); R(2,2,4,4,'#cf8614'); R(1,1,2,.5,'#ffd88a'); R(1,1,.5,2,'#ffd88a'); R(0,7.5,8,.5,'#b0700e'); });
    case 'barrel': if (b.d==='S' && face==='front') return art('barrelLid'+!!b.open, R => { R(0,0,8,8,'#6e4e2a'); R(.5,.5,7,7,'#9a7040'); R(1.5,1.5,5,5,'#6e4e2a'); if (b.open){ R(2,2,4,4,'#1b130a'); R(2,2,4,1,'#2b1f12'); } else { R(2,2,4,4,'#8a6334'); R(2,3.5,4,.5,'#6e4e2a'); R(2,5,4,.5,'#6e4e2a'); } R(.5,.5,7,.5,'#b88b54'); });
      if (b.crate && face==='front') return art('crate', R => { R(0,0,8,8,'#54361e'); R(0,0,8,1,'#bb8d50'); R(0,1,1,7,'#a4783f'); R(7,1,1,7,'#a4783f'); R(1,7,6,1,'#8e612f'); R(1,1,6,.5,'#d3a46d'); R(0,2,1,.5,'#423329'); R(7,2,1,.5,'#423329'); R(0,6,1,.5,'#423329'); R(7,6,1,.5,'#423329'); }); return face==='top' ? art('barrelT', R => { R(0,0,8,8,'#7a5530'); R(1,1,6,6,'#9a7040'); R(3,3,2,2,'#4e361b'); }) : art('barrelF', R => { R(0,0,8,8,'#9a7040'); R(0,2,8,.5,'#6e4e2a'); R(0,5.5,8,.5,'#6e4e2a'); R(2,0,.5,8,'#b88b54'); R(5.5,0,.5,8,'#b88b54'); });
    case 'bulb': return art('bulb'+!!b.lit+!!b.on,R=>{
      R(0,0,8,8,'#773f34'); R(.5,.5,7,7,'#c5714c');
      R(1,1,6,6,b.lit?'#ffd676':'#794837'); R(2,2,4,4,b.lit?'#fff5bb':'#48332f');
      for (const x of [.5,6.5]) for (const y of [.5,6.5]) R(x,y,1,1,'#f5ac73');
      R(3,3,2,2,b.on?'#ff4127':b.lit?'#ffe58c':'#b16140');
    });
    case 'hopper': return art('hopper'+face+b.d+!!b.locked,R=>{
      R(0,0,8,3,'#454550'); R(0,0,8,.5,'#888892');
      if (face==='top'){
        R(0,0,8,8,'#595960'); R(.5,.5,7,7,'#24242c'); R(1,1,6,6,'#15151d');
      } else {
        R(.5,1,7,.5,'#686872'); R(1.5,3,5,2,'#33333d'); R(3,5,2,2,'#4d4d57');
        R(b.d==='W'?0:4,5,4,1.5,'#41414c'); R(.5,1.5,1,1,b.locked?'#ff4438':'#292931');
      }
    });
    case 'dropper': return art('dropper'+face+!!b.on,R=>{
      stoneArt(R,'#6c6d73','#96979e','#3d3e44');
      if (face==='front'){
        R(.5,2,7,4,'#55565c'); R(1,2.5,6,3,'#76777f');
        R(5,3,2,2,'#2b2b33'); R(1.5,3.5,1,1,b.on?'#ff4438':'#403d43');
      }
    });
    case 'lamp': return art('lamp'+!!b.lit, R => b.lit ? (R(0,0,8,8,'#ffd56e'), R(1,1,6,6,'#fff0b8'), R(3.5,0,1,8,'#f2b84a'), R(0,3.5,8,1,'#f2b84a')) : (R(0,0,8,8,'#6a4a2a'), R(1,1,6,6,'#55391e'), R(3.5,0,1,8,'#7b5833'), R(0,3.5,8,1,'#7b5833')));
    case 'ground': { const f = hex(pal.floor||'#cfc8b8'); return face==='top' ? art('gT'+pal.floor, R => { R(0,0,8,8,pal.floor); R(0,0,8,.5,pal.line); R(0,0,.5,8,pal.line); }) : art('gF'+pal.floor, R => { R(0,0,8,8,mix(f,[0,0,0],.38)); R(0,0,8,1,mix(f,[0,0,0],.18)); R(2,3,1,1,mix(f,[0,0,0],.5)); R(5,5,1,1,mix(f,[0,0,0],.5)); }); }
    case 'rblock': return art('rblock', R => { R(0,0,8,8,'#b0170c'); R(0,0,8,.5,'#e0402c'); R(0,0,.5,8,'#e0402c'); R(0,7.5,8,.5,'#6e0c05'); R(7.5,0,.5,8,'#6e0c05'); R(1.5,1.5,2,2,'#ff5a3c'); R(4.5,4.5,2,2,'#ff5a3c'); R(4.5,1.5,2,2,'#7c0f07'); R(1.5,4.5,2,2,'#7c0f07'); });
    case 'planks': return art('planks', R => { R(0,0,8,8,'#a4783f'); R(0,1.75,8,.25,'#6e4c24'); R(0,3.75,8,.25,'#6e4c24'); R(0,5.75,8,.25,'#6e4c24'); R(0,7.75,8,.25,'#6e4c24'); R(3,0,.25,1.75,'#6e4c24'); R(6,2,.25,1.75,'#6e4c24'); R(1.5,4,.25,1.75,'#6e4c24'); R(5,6,.25,1.75,'#6e4c24'); });
    case 'soulsand': return art('soulsand', R => { R(0,0,8,8,'#51402f'); R(0,0,8,.5,'#5f4c39'); [[1,1],[4.5,1.5],[2,4.5],[5.5,5]].forEach(([x,y]) => { R(x,y,2,1.5,'#3a2c20'); R(x+.5,y+.5,.5,.5,'#2a1f16'); R(x+1.5,y+.5,.5,.5,'#2a1f16'); }); R(0,7.5,8,.5,'#3a2c20'); });
    // Note block and jukebox: the same dark wood. The jukebox side has a slightly darker band, and its top a disc slot.
    case 'noteblock': return art('noteB', R => { R(0,0,8,8,'#6b4530'); R(0,0,8,.5,'#5a3826'); R(0,0,.5,8,'#5a3826'); R(0,7.5,8,.5,'#3f2619'); R(7.5,0,.5,8,'#3f2619');
        [[1,1.5],[4.5,1],[2.5,4],[6,3.5],[1,6],[4.5,6]].forEach(([x,y]) => { R(x,y,2,.5,'#7d5539'); R(x,y+.5,2,.5,'#55351f'); }); });
    case 'jukebox': return face==='top' ? art('jukeT', R => { R(0,0,8,8,'#6b4530'); R(0,0,8,.5,'#5a3826'); R(0,7.5,8,.5,'#3f2619'); R(1.5,1.5,5,5,'#55351f'); R(2,3.5,4,1,'#1c120c'); R(2,3.5,4,.5,'#2b1c13'); })
      : art('jukeS', R => { R(0,0,8,8,'#6b4530'); R(0,0,8,.5,'#5a3826'); R(0,0,.5,8,'#5a3826'); R(0,7.5,8,.5,'#3f2619'); R(7.5,0,.5,8,'#3f2619');
        [[1,1.5],[4.5,1],[2.5,4],[6,3.5],[1,6],[4.5,6]].forEach(([x,y]) => { R(x,y,2,.5,'#7d5539'); R(x,y+.5,2,.5,'#55351f'); }); R(.5,3.75,7,.5,'#4c2f20'); });
    // Dispenser side (the cobblestone side it shares with furnaces and droppers) and its smooth stone top.
    case 'dispenser': if (b.d==='S' && face==='front') return art('dispFront', R => { R(0,0,8,8,'#6b6b6b'); R(0,0,8,1.5,'#7e7e7e'); R(0,0,8,.5,'#9a9a9a'); R(0,7.5,8,.5,'#4f4f4f');
        R(.5,.5,.5,7,'#5a5a5a'); R(7,.5,.5,7,'#5a5a5a'); R(2,2.5,4,3.5,'#3b3b3b'); R(2.5,3,3,2.5,'#1a1a1a'); R(3,3,2,.5,'#2a2a2a'); R(2,2.5,4,.5,'#8a8a8a'); });
      return face==='top' ? art('dispT', R => { R(0,0,8,8,'#9a9a9a'); R(0,0,8,.5,'#b3b3b3'); R(0,0,.5,8,'#b3b3b3'); R(0,7.5,8,.5,'#7a7a7a'); R(7.5,0,.5,8,'#7a7a7a'); R(1,1,6,6,'#a2a2a2'); })
      : art('dispS', R => { R(0,0,8,8,'#6b6b6b');
        [[0,0,3,1.5,'#7d7d7d'],[3.5,0,4.5,1.5,'#767676'],[0,2,2,2,'#787878'],[2.5,2,3,1.5,'#828282'],[6,2,2,2.5,'#747474'],[0,4.5,3.5,1.5,'#7f7f7f'],[4,4,2,2.5,'#797979'],[6.5,5,1.5,1.5,'#828282'],[0.5,6.5,2.5,1.5,'#747474'],[3.5,7,4,1,'#7b7b7b']].forEach(([x,y,w,h,c]) => { R(x,y,w,h,c); R(x,y,w,.5,'#8c8c8c'); });
        R(0,0,8,.5,'#5a5a5a'); R(0,0,.5,8,'#5a5a5a'); R(0,7.5,8,.5,'#4f4f4f'); R(7.5,0,.5,8,'#4f4f4f'); });
    case 'wall': return art('wall', R => { R(0,0,8,8,'#4d4d56'); R(0,3.5,8,.5,'#3a3a42'); R(0,7.5,8,.5,'#3a3a42'); R(3.5,0,.5,3.5,'#3a3a42'); R(7.5,4,.5,3.5,'#3a3a42'); R(0,0,8,.5,'#5d5d67'); });
    case 'piston': { const v = (face==='top'?TOP:FRONT)[b.d], s=!!b.s, e=!!b.ext;
      if (v==='face') return art(`pf${s}${e}`, R => { R(0,0,8,8,'#b58b52'); R(0,0,8,.5,'#d0a873'); if (e){ R(1,1,6,6,'#3a3a40'); R(3,3,2,2,'#7d5d30'); } else { if (s) R(2,2,4,4,'#7bcb52'); R(3.5,3.5,1,1,'#7d5d30'); } });
      if (v==='back') return art('pb', R => { stoneArt(R,'#7c7c84'); R(2.5,2.5,3,3,'#55555c'); });
      return art(`ps${v}${s}${e}`, (R,x) => { rot(x,v); if (e){ R(0,2,8,6,'#7c7c84'); R(0,2,8,.5,'#9c9ca4'); R(3,0,2,2,'#7d5d30'); R(2,4,4,3,'#55555c'); } else { R(0,0,8,8,'#7c7c84'); R(0,0,8,2,'#b58b52'); if (s) R(2,0,4,2,'#7bcb52'); R(0,7.5,8,.5,'#55555c'); R(2,4,4,3,'#55555c'); R(3,2,2,2,'#5f5f67'); } }); }
    case 'head': { const v = (face==='top'?TOP:FRONT)[b.d], s=!!b.s;
      if (v==='face'||v==='back') return art(`hf${s}${v}`, R => { R(0,0,8,8,'#b58b52'); R(0,0,8,.5,'#d0a873'); if (s && v==='face') R(2,2,4,4,'#7bcb52'); });
      return art(`hs${v}${s}`, (R,x) => { rot(x,v); R(3,2,2,6,'#7d5d30'); R(0,0,8,2,'#b58b52'); if (s) R(2,0,4,2,'#7bcb52'); }); }
    case 'observer': { const v = (face==='top'?TOP:FRONT)[b.d], on=!!b.on;
      if (v==='face') return art('of', R => { R(0,0,8,8,'#38383e'); R(1,2,2,2,'#141418'); R(5,2,2,2,'#141418'); R(2,5.5,4,1,'#5c5c63'); });
      if (v==='back') return art('ob'+on, R => { R(0,0,8,8,'#5c5c63'); R(3,3,2,2, on?'#ff3420':'#4a100b'); });
      return art(`os${v}${on}`, (R,x) => { rot(x,v); R(0,0,8,8,'#5c5c63'); R(0,0,8,3,'#38383e'); R(1,1,2,1,'#141418'); R(5,1,2,1,'#141418'); R(3,6,2,2, on?'#ff3420':'#4a100b'); }); }
  }
  return null;
}
const DOFF=[74,16,11], DON=[255,52,32];
function flatArt(b){
  switch (b.t){
    case 'dust': { const lv=b.lvl||0, pts=(b.pts||[]).join(''); return art(`d${lv}${pts}`, R => { const c=mix(DOFF,DON,lv/15); R(3,3,2,2,c); for (const d of b.pts||[]){ if (d==='N') R(3.25,0,1.5,3,c); if (d==='S') R(3.25,5,1.5,3,c); if (d==='W') R(0,3.25,3,1.5,c); if (d==='E') R(5,3.25,3,1.5,c); } }); }
    case 'repeater': case 'comparator': { const lit = b.t==='repeater' ? !!b.on : b.out>0, dl = b.delay||1, sub = b.mode==='sub';   // comparator: front torch lit in subtract mode
      return art(`${b.t}${b.d}${lit}${dl}${sub}`, (R,x) => { rot(x,b.d); R(0,0,8,8,'#b4b4ba'); R(0,0,8,.5,'#d0d0d6'); R(0,7.5,8,.5,'#8e8e96'); const on='#ff3420', off='#6a1d16';
        if (b.t==='repeater'){ R(3,1,2,2, lit?on:off); R(3,2+dl,2,2, lit?on:off); } else { R(3,1,2,2, sub?on:off); R(1,5,2,2, lit?on:off); R(5,5,2,2, lit?on:off); } }); }
    case 'plate': return art('plate'+!!b.on, R => b.on ? (R(1,1,6,6,'#7a7a82'), R(1,1,6,.5,'#5f5f67')) : (R(1,1,6,6,'#a6a6ad'), R(1,6.5,6,.5,'#6f6f77'), R(1,1,6,.5,'#c4c4ca')));
    case 'torch': return art('torch'+!!b.lit, R => { R(3.5,2,1,5,'#7d5d30'); R(3,1,2,2, b.lit?'#ff4a2a':'#5a1a14'); });
    case 'button': return art('btn'+!!b.on, R => b.on ? (R(2.5,2.5,3,3,'#6f6f77')) : (R(2,2,4,4,'#a6a6ad'), R(2,5.5,4,.5,'#6f6f77')));
    case 'lever': return art('leverbase', R => { R(2,2,4,4,'#6e6e76'); R(2,2,4,.5,'#8e8e96'); });
  }
  return null;
}
const FLAT = new Set(['dust','repeater','comparator','plate','torch','lever','button']);

const dirtTexture = () => art('dirt', R => { R(0,0,8,8,'#866043'); [[1,1,'#593d29'],[5,0.5,'#b9855c'],[3,3,'#6c4a30'],[6.5,4,'#593d29'],[0.5,5.5,'#966c4a'],[4,6.5,'#593d29'],[2,4.5,'#b9855c'],[6,7,'#79553a'],[7,2,'#6c4a30'],[2.5,0,'#79553a']].forEach(([x,y,c]) => R(x,y,1,.5,c)); });

return {cubeArt,flatArt,FLAT,dirtTexture};
}
if (typeof module!=='undefined') module.exports=redstoneTextures;
