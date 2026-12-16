// Replay the serialized data with the exact sampling functions bundled for a
// website. Compare every game tick to a fresh engine pass, including waits,
// half strokes, repeated columns, both endpoints and the launcher's six bays.
import assert from 'node:assert/strict';
import {scenarios} from './scenarios.js';
import {compare} from './compare.js';
import {atlas} from '../compiler/textures.js';
import {capture,position} from '../compiler/tracks.js';
import {sample,frameAt,readout,interpolate} from '../ui/sample.mjs';

const sorted = rows => [...rows].sort();

export function replay(payload) {
  const {clips,atlas:art} = JSON.parse(JSON.stringify(payload));
  const textures = atlas();
  let count = 0;
  for (const c of scenarios().filter(c=>c.animation)) {
    const {scene:g,animation:{tag,bay,start},data:{inputs}} = c;
    const data = clips[tag], {camera,frame} = capture(c,textures);
    const end = data.action && frameAt(data.action.ticks);
    assert.deepEqual(camera,{box:data.box,cut:data.cut});
    let level = 0, prior, change, i = 0;
    compare(c,null,t=>{
      let clip, time;
      if (tag==='redstone-progress') {
        if (inputs[i]?.tick===t) {
          prior = level;
          change = t;
          level = Number(c.checks[i++].value.split(':')[1]);
        }
        clip = data;
        time = t-change+1 < data.delay ? prior : level;
        assert.equal(time,g.io.comp.out || 0);
        assert.equal(data.items[level],g.io.barrel.stacks.reduce((n,x)=>n+x,0));
      } else if (tag==='redstone-nav') {
        time = t-start;
        if (time<0 || time>end) return;
        clip = data.action;
        const it = g.items[bay], phase = g.where(it);
        if (!time && !bay) assert.deepEqual(data.seam,[...frame(true).values()].flat());
        assert.equal(time===end,phase==='landed');
        assert.deepEqual(readout(clip,time),[phase==='closed'?'arming':phase,
          +it.shutter.ext,+!!it.side.ext,+!!it.up.ext,+it.button.on]);
        assert.equal(interpolate(clip.path,time,2),it.pearl.y);
        assert.equal(interpolate(clip.path,time,2,1),it.pearl.z);
        for (const other of g.items) if (other!==it) assert.equal(interpolate(clip.stasis,time),other.pearl.z);
        const notes = clip.cues.filter(([at])=>at<=time)
          .map(([,x,y,z],j)=>[x+it.xc-2,y,z,data.pitches[bay][j]]);
        assert.deepEqual(notes,g.notes.map(n=>[n.x,n.y,n.z,n.pitch]));
      } else {
        const back = t>=inputs[1].tick-1;
        clip = data.actions[+back];
        time = Math.min(t-inputs[+back].tick+1,frameAt(clip.ticks));
        const labels = readout(clip,time);
        if (tag==='redstone-switch') {
          assert.deepEqual(labels,[+!!g.io.lamp.lit,...[1,2,3].map(x=>g.world.get(x,0,0).lvl)]);
        } else if (tag==='redstone-carousel') {
          const x = (position(g.world,g.left)[0]+position(g.world,g.right)[0]-3)/2;
          assert.equal(interpolate(clip.travel,time),(back ? 4-x : x)/4);
          assert.deepEqual(labels,[g.east.ext ? 1 : g.west.ext ? 2 : g.docked(0) ? 3 : g.docked(4) ? 4 : 0]);
        } else assert.deepEqual(labels,g.feeds.map(b=>+!!b.lit));
      }
      assert.deepEqual(sorted(sample(clip,time)),sorted(frame().values()),c.data.name+' at game tick '+t);
      count++;
    });
  }
  assert.deepEqual(art,textures.finish(),'Texture atlas differs from the frame source');
  return count;
}
