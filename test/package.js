// Exercise the archive in a clean consumer with no Python build or network access.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const output = path.resolve('release');
const app = fs.mkdtempSync(path.join(os.tmpdir(), 'redstone-consumer-'));
const npm = (cwd,...args) => execFileSync(process.execPath,[process.env.npm_execpath,...args],{cwd,encoding:'utf8'});
try {
  fs.mkdirSync(output,{recursive:true});
  const filename = npm(process.cwd(),'pack','--ignore-scripts','--silent','--pack-destination',app).trim();
  fs.copyFileSync(path.join(app,filename),path.join(output,'redstone.tgz'));
  fs.writeFileSync(path.join(app,'package.json'),'{"private":true}');
  npm(app,'install','--offline','--ignore-scripts','--no-audit','--no-fund','./'+filename);
  execFileSync(process.execPath,['-e',`
    const assert = require('node:assert/strict');
    assert(require('@erovelli/redstone').entries.length);
    assert.equal(typeof require('@erovelli/redstone/engine').World,'function');
    assert(require.resolve('@erovelli/redstone/ui').endsWith('redstone-ui.js'));
  `],{cwd:app});
  const manifest = require(path.join(app,'node_modules','@erovelli','redstone','package.json'));
  assert.equal(manifest.name,'@erovelli/redstone');
  assert.equal(manifest.version,require('../package.json').version);
  assert.equal(manifest.publishConfig.access,'public');
  assert(!manifest.private);
  const files = ['redstone.tgz','redstone-ui.js','redstone.js'];
  for (const file of files.slice(1)){
    const installed = path.join(app,'node_modules','@erovelli','redstone','dist',file);
    assert.deepEqual(fs.readFileSync(installed),fs.readFileSync(path.join('dist',file)));
    fs.copyFileSync(installed,path.join(output,file));
  }
  const hashes = files.map(file => {
    const hash = createHash('sha256').update(fs.readFileSync(path.join(output,file))).digest('hex');
    return hash+'  '+file+'\n';
  });
  fs.writeFileSync(path.join(output,'SHA256SUMS'),hashes.join(''));
  console.log('Installed the archive and verified all three exports and both browser bundles.');
} finally {
  fs.rmSync(app,{recursive:true,force:true});
}
