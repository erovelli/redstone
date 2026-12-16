'use strict';
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const readline = require('node:readline');
const catalogue = require('../src/catalogue');
const machines = require('../src/machines');
const {scenarios} = require('./scenarios');
const {compiler} = require('../compiler');

const reference=path.join(__dirname,'reference.json');
const mode=process.argv[2]||'--live';
assert(['--offline','--live','--record'].includes(mode),'Expected --offline, --live or --record');
const sha256=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');

async function verify(temp){
  const cases=scenarios(), animation=compiler();
  const coverage={};
  for (const [tag,machine] of Object.entries(machines)){
    const e=catalogue.entries.find(e=>e.id===machine.id);
    assert.equal(e?.build,machine.build,tag+' and its Java Edition scenario must use the same factory');
    coverage[tag]=machine.id;
  }
  let results;
  if (mode!=='--offline'){
    const source=path.join(temp,'structures.json'), out=path.join(temp,'observations.jsonl');
    fs.writeFileSync(source,JSON.stringify(cases.map(c=>c.data)));
    console.log('Checking '+cases.length+' builds in a fresh Java Edition 26.3 GameTest world…');
    execFileSync('python3',[path.join(__dirname,'oracle.py'),source,out],{stdio:'inherit'});
    results=readline.createInterface({input:fs.createReadStream(out),crlfDelay:Infinity})[Symbol.asyncIterator]();
  }
  const errors=[], report={edition:'Java Edition 26.3',components:coverage,entries:{}};
  for (const c of cases){
    const entry=report.entries[c.id]??={scenarios:0,hashes:[]};
    const row=results && await results.next();
    if (row?.done) throw Error('No game output for '+c.data.name);
    try {
      const trace=results && JSON.parse(row.value);
      if (results) assert(Array.isArray(trace) && trace.length,'Empty game output for '+c.data.name);
      entry.hashes.push(animation.run(c,trace));
      entry.scenarios++;
    } catch (e){
      errors.push(e.message);
    }
  }
  if (results) assert((await results.next()).done,'Unexpected extra GameTest output');
  if (errors.length) throw Error(errors.join('\n'));
  const {payload,proof}=animation.finish();
  const {replay}=await import('./playback.mjs');
  console.log('Matched '+replay(payload)+' playback samples to the source mechanisms.');
  report.animations=proof;
  // A digest binds each independently verified set of observations to its
  // exact geometry, stimuli and assertions. No Java code or assets are stored.
  for (const item of Object.values(report.entries)){
    item.sha256=sha256(item.hashes);
    delete item.hashes;
  }
  if (mode==='--record'){
    fs.writeFileSync(reference,JSON.stringify(report,null,2)+'\n');
    console.log('Updated validation/reference.json from live comparisons.');
  } else {
    const expected=JSON.parse(fs.readFileSync(reference,'utf8'));
    assert.deepEqual(report.components,expected.components);
    assert.deepEqual(report.animations,expected.animations,
      "Animation data changed. Review the changes and run npm run validate:record.");
    assert.equal(report.edition,expected.edition);
    const ids=new Set([...Object.keys(expected.entries),...Object.keys(report.entries)]);
    const changed=[...ids].filter(id=>sha256(expected.entries[id]||null)!==sha256(report.entries[id]||null));
    if (changed.length) throw Error('Changed reference for '+changed.join(', ')+
      '. Confirm intentional changes with npm run validate:record, then review the resulting diff.');
  }
  const source=results?'Java Edition 26.3':'saved Java Edition 26.3 checksums';
  console.log(`Matched ${source} for ${cases.length} scenarios, ${catalogue.entries.length} circuits and ${Object.keys(coverage).length} Web Components.`);
}
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'redstone-verify-'));
verify(temp).catch(error=>{console.error(error); process.exitCode=1;})
  .finally(()=>fs.rmSync(temp,{recursive:true,force:true}));
