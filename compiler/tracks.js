'use strict';
const assert = require('node:assert/strict');
const {D} = require('../src/engine');

function bounds(tag, g) {
  switch (tag) {
    case 'redstone-panel': return {box:[-1,g.W,g.F-3,g.F,1,2], cut:g.box};
    case 'redstone-carousel': return {box:[-1,8,-1,0,0,1], cut:g.box};
    case 'redstone-nav': return {box:[0,4,-1,2,-2,3], cut:[0,4,...g.box.slice(2)]};
    default: return {box:g.box, cut:g.box};
  }
}

// -1 means that this face is omitted by the indicated camera.
function tint(tag, g, b, x, cut, [x0,x1,y0,y1,z0,z1]) {
  if (x<x0 || x>x1 || b.y<y0 || b.y>y1 || b.z<z0 || b.z>z1) return -1;
  if (tag === 'redstone-panel') {
    if (cut ? b.t==='wall' || b.t==='obsidian' : b.plaque) return -1;
    return +Math.min(.55,Math.max(0,g.F-b.y)*(cut ? .025 : .13)).toFixed(3);
  }
  if (tag === 'redstone-nav') {
    if (b.t==='water' || (cut ? b.t==='wall' : b.buried || b.t==='button' || b.t==='noteblock' && b.y<0)) return -1;
    return +Math.min(.4,Math.max(0,-b.y*.1)).toFixed(2);
  }
  return 0;
}

function position(w,b) {
  const head = b.t === 'head', start = head ? b.p?.mvAt : b.mv?.t;
  const xyz = [b.x,b.y,b.z];
  if (start >= w.t-1) {
    const direction = D[head ? b.d : b.mv.d];
    return xyz.map((v,i) => v + direction[i]*(w.t-start-1));
  }
  return xyz;
}

function capture(c, atlas) {
  const {animation:{tag,bay},scene:g} = c;
  const camera = bounds(tag,g), w = g.world;
  const offset = bay == null ? 0 : g.items[bay].xc-2;
  const watched = new Set(c.data.watch.map(p=>p.join()));
  return {camera, frame(seam=false) {
    const poses = new Map();
    for (const b of w.c.values()) {
      const x = b.x-offset-(seam ? 5 : 0);
      if (seam && x!==0) continue;
      const front = tint(tag,g,b,x,false,camera.box), cut = tint(tag,g,b,x,true,camera.cut);
      if (front<0 && cut<0) continue;
      assert(watched.has([b.x,b.y,b.z].join()),'Unverified sprite in '+c.data.name);
      const [px,py,pz] = position(w,b);
      poses.set(b,[atlas.material(w,b,front,cut),px-offset,py,pz]);
    }
    return poses;
  }};
}

const same = (a,b) => a.length === b.length && a.every((v,i)=>v === b[i]);

// Object identity exists only during compilation. A positional track stores
// [game tick, sprite style, x, y, z] on change. Style 0 hides a removed part.
function recorder() {
  const byPart = new Map(), hud = [];
  let last = new Map(), previous = [];
  function add(t, part, value) {
    if (!byPart.has(part)) byPart.set(part,[]);
    byPart.get(part).push(t,...value);
  }
  return {
    record(t, poses, labels) {
      for (const [part, value] of poses) {
        if (!same(last.get(part)||[],value)) add(t,part,value);
      }
      for (const part of last.keys()) if (!poses.has(part)) add(t,part,[0,0,0,0]);
      if (!same(previous,labels)) hud.push([t,...labels]);
      last = poses;
      previous = labels;
    },
    finish() {
      const still = [], groups = new Map();
      for (const keys of byPart.values()) {
        if (keys.length===5 && keys[0]===0) {
          still.push(...keys.slice(1));
          continue;
        }
        // Adjacent panel columns often have the same motion. Share a track
        // only when every time, style and relative coordinate is identical.
        const origin = keys[2];
        for (let i=2;i<keys.length;i+=5) if (keys[i-1]) keys[i]-=origin;
        const signature = JSON.stringify(keys);
        if (!groups.has(signature)) groups.set(signature,[[],keys]);
        groups.get(signature)[0].push(origin);
      }
      return {still,tracks:[...groups.values()],hud};
    }
  };
}
module.exports = {capture,recorder,position};
