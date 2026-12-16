'use strict';
const assert = require('node:assert/strict');
const {capture,recorder,position} = require('./tracks');

function clear(g) {
  for (let x=0; x<g.W; x++) for (let y=g.F-2; y<=g.F; y++) {
    for (let z=1; z<=2; z++) if (g.world.get(x,y,z)) return false;
  }
  return true;
}

// The control accepts another input at a 100 ms boundary. The two underlying
// 50 ms observations are both retained, including half-extended pistons.
function pair(c, atlas, clips) {
  const {animation:{tag},scene:g} = c, w = g.world;
  const {camera,frame} = capture(c,atlas);
  const origins = c.data.inputs.filter(a=>a.doWhat==='toggle').map(a=>a.tick-1);
  assert.equal(origins.length,2);
  const data = clips[tag] = {...camera, actions:[]};
  let take, travel, i = 0, previous, initial;
  return tick => {
    if (tick===origins[i]) {
      assert(!take,tag+' reversed before it settled');
      take = recorder();
      travel = [];
    }
    if (!take) return;
    const t = tick-origins[i], on = i===0;
    let labels, settled;
    if (tag==='redstone-switch') {
      const lit = +!!g.io.lamp.lit;
      labels = [lit, ...[1,2,3].map(x=>w.get(x,0,0).lvl)];
      settled = lit===+on;
    } else if (tag==='redstone-carousel') {
      const x = (position(w,g.left)[0]+position(w,g.right)[0]-3)/2;
      travel.push((on ? x : 4-x)/4);
      labels = [g.east.ext ? 1 : g.west.ext ? 2 : g.docked(0) ? 3 : g.docked(4) ? 4 : 0];
      settled = !w.ev.length && g.docked(on ? 4 : 0);
    } else {
      assert.equal(tag,'redstone-panel');
      labels = g.feeds.map(b=>+!!b.lit);
      settled = !w.ev.length && (on ? clear(g) : g.bricks.every(b=>b.y===g.F));
    }
    const poses = frame();
    take.record(t,poses,labels);
    if (t===0 || (t%2 && settled)) {
      const boundary = [labels,[...poses.values()].sort()];
      if (!t) {
        if (i===0) initial = boundary;
        else assert.deepEqual(boundary,previous,tag+' discontinuity before return');
      } else {
        if (i===1) assert.deepEqual(boundary,initial,tag+' discontinuity on repeat');
        previous = boundary;
        const action = {...take.finish(),ticks:(t+1)/2};
        if (travel.length) {
          assert.equal(travel[0],0);
          assert.equal(travel.at(-1),1);
          action.travel = travel;
        }
        data.actions.push(action);
        take = null;
        i++;
      }
    }
  };
}

function launch(c,atlas,clips) {
  const {animation:{tag,bay,start},scene:g} = c, w = g.world;
  const it = g.items[bay], offset = it.xc-2;
  const {camera,frame} = capture(c,atlas);
  const take = recorder(), path = [], stasis = [], cues = [], pitches = [];
  const others = g.items.filter(b=>b!==it);
  let landed = false;
  const data = clips[tag] ??= {...camera,pitches:[]};
  return tick => {
    if (tick<start || landed) return;
    const t = tick-start, phase = g.where(it), pearl = it.pearl;
    assert.notEqual(phase,'missed',c.data.name+' missed its platform');
    assert.equal(pearl.x,it.xc+.5);
    assert.equal(w.get(it.xc,0,0).t,'water');
    assert(w.bubbleColumn(it.xc+.5,.5,.5));
    if (!t && !bay) data.seam = [...frame(true).values()].flat();
    take.record(t,frame(),[phase==='closed'?'arming':phase,+it.shutter.ext,+!!it.side.ext,+!!it.up.ext,+it.button.on]);
    // Preserve the source precision. Rounding here can shift an antialiased
    // edge by a pixel after the host applies its display scale.
    path.push(pearl.y,pearl.z);
    const height = others[0].pearl.z;
    assert(others.every(b=>g.ready(b) && b.pearl.y===.5 && b.pearl.z===height && !b.pearl.gone));
    stasis.push(height);
    for (const n of w.notes.slice(cues.length)) {
      const note = w.get(n.x,n.y,n.z);
      assert(it.chord.includes(note) && note.on && note.pitch===n.pitch,'Unverified note cue');
      cues.push([t,n.x-offset,n.y,n.z]);
      pitches.push(n.pitch);
    }
    if (phase!=='landed') return;
    landed = true;
    assert.equal(cues.length,3);
    assert(g.ready(it) && pearl.gone && t%2===1);
    const action = {...take.finish(),path,stasis,cues,ticks:(t+1)/2};
    // Only the pitch is allowed to vary from one bay to the next.
    if (bay===0) data.action = action;
    else assert.deepEqual(action,data.action,'Different launch motion for bay '+bay);
    data.pitches.push(pitches);
  };
}

// Compress the full 16 x 16 transition table only after demonstrating that
// the sprite frame depends solely on output, and the delay is constant.
function progress(c,atlas,clips) {
  const {animation:{tag},scene:g,data:{inputs, ticks},checks} = c;
  const {camera,frame} = capture(c,atlas);
  const poses = [], items = [], transitions = new Set();
  let index = -1, before, target, delay, changed;
  return t => {
    const signal = g.io.comp.out||0;
    const state = frame();
    if (poses[signal]) assert.deepEqual([...state.values()],[...poses[signal].values()]);
    else poses[signal] = state;
    if (inputs[index+1]?.tick===t) {
      before = index<0 ? 0 : target;
      target = Number(checks[++index].value.split(':')[1]);
      changed = false;
      transitions.add(before*16+target);
      const n = g.io.barrel.stacks.reduce((a,b)=>a+b,0);
      items[target] ??= n;
      assert.equal(items[target],n);
    }
    if (index<0) return;
    if (!changed && signal!==before) {
      changed = true;
      delay ??= t-inputs[index].tick;
      assert.equal(t-inputs[index].tick,delay);
    }
    assert.equal(signal,changed ? target : before);
    if (t===checks[index].tick) assert.equal(signal,target);
    if (t!==ticks) return;
    assert.equal(transitions.size,256);
    assert.equal(index+1,512);
    assert(Number.isInteger(delay));
    const take = recorder();
    for (let i=0;i<16;i++) {
      assert(poses[i] && Number.isInteger(items[i]));
      take.record(i,poses[i],[]);
    }
    const {still,tracks} = take.finish();
    clips[tag] = {...camera,still,tracks,items,delay:1+delay,ticks:1+Math.ceil(delay/2)};
  };
}

function record(c,atlas,clips) {
  const tag = c.animation.tag;
  if (tag==='redstone-nav') return launch(c,atlas,clips);
  assert(!clips[tag], 'Duplicate recording for '+tag);
  if (tag==='redstone-progress') return progress(c,atlas,clips);
  return pair(c,atlas,clips);
}

module.exports = {record};
