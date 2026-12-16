'use strict';
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const machines = require('../src/machines');
const {compare} = require('../validation/compare');
const {atlas} = require('./textures');
const {record} = require('./record');

const sha256 = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

function compiler() {
  const clips = {}, sources = {}, textures = atlas();
  return {
    run(c, trace) {
      const observe = c.animation && record(c,textures,clips);
      const hash = compare(c,trace,observe);
      const fingerprint = sha256([c.data,c.checks,c.cycle,hash]);
      if (c.animation) {
        assert.equal(c.id,machines[c.animation.tag].id);
        sources[c.data.name] = fingerprint;
      }
      return fingerprint;
    },
    finish() {
      assert.deepEqual(Object.keys(clips).sort(),Object.keys(machines).sort(),'Missing Web Component recording');
      for (const [tag,data] of Object.entries(clips)) {
        if (tag==='redstone-nav') assert(data.action && data.pitches.length===6 && data.seam.length>0);
        else if (tag!=='redstone-progress') assert.equal(data.actions.length,2,tag+' did not complete both actions');
      }
      const payload = {clips,atlas:textures.finish()};
      return {payload,proof:{sources,sha256:sha256(payload)}};
    }
  };
}

// Recompile only the recorded subset for ordinary offline builds. The live
// validator is the only command that updates either group of checksums.
function checkProof(reference, proof) {
  assert.deepEqual(reference.components,Object.fromEntries(
    Object.entries(machines).map(([tag,machine])=>[tag,machine.id])
  ),'The verified component list has changed');
  assert.deepEqual(proof,reference.animations,
    'Unverified animation data. Review the change and run npm run validate:record against Java Edition.');
}

function verified(reference) {
  const {scenarios} = require('../validation/scenarios');
  const build = compiler();
  for (const c of scenarios()) if (c.animation) build.run(c);
  const result = build.finish();
  checkProof(reference,result.proof);
  return result.payload;
}

module.exports = {compiler,verified,checkProof};
