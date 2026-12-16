// Exercise the archive in a clean consumer with no Python build or network access.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {buildSync} = require('esbuild');
const {gzipSync} = require('node:zlib');
const {audit} = require('../compiler/build');

const graph = {inputs:{'verified:animations':{},'ui/index.mjs':{}},outputs:{ui:{imports:[]}}};
audit(graph);
for (const path of ['src/engine.js','src/machines.js','validation/compare.js','compiler/index.js']){
  assert.throws(()=>audit({...graph,inputs:{...graph.inputs,[path]:{}}}),/Unexpected UI dependency/);
}
assert.throws(()=>audit({...graph,outputs:{ui:{imports:[{external:true}]}}}),/External dependency/);
assert.throws(()=>audit({...graph,inputs:{'ui/index.mjs':{}}}),/Missing verified/);

const output = path.resolve('release');
const app = fs.mkdtempSync(path.join(os.tmpdir(), 'redstone-consumer-'));
// Keep the consumer independent of the maintainer's cache, including older
// archives that may have the same development version.
const npm = (cwd,...args) => execFileSync(process.execPath,[
  process.env.npm_execpath,'--cache',path.join(app,'.npm-cache'),'--offline','--loglevel=error',...args
],{cwd,encoding:'utf8'});
try {
  fs.mkdirSync(output,{recursive:true});
  const filename = npm(process.cwd(),'pack','--ignore-scripts','--pack-destination',app).trim();
  fs.writeFileSync(path.join(app,'package.json'),'{"private":true}');
  for (const hook of ['preinstall','install','postinstall']){
    assert(!require('../package.json').scripts[hook],'Embedding must not need an install hook');
  }
  npm(app,'install','--no-audit','--no-fund','./'+filename);
  execFileSync(process.execPath,['-e',`
    const assert = require('node:assert/strict');
    const library=require('@erovelli/redstone');
    assert(library.entries.length);
    assert(!library.runTests && !library.testsOf);
    for (const entry of library.entries){
      const scene=entry.build(library.defaults(entry));
      scene.world.tick();
      assert.equal(scene.world.t,1);
    }
    assert.equal(typeof require('@erovelli/redstone/engine').World,'function');
    assert(require.resolve('@erovelli/redstone/ui').endsWith('redstone-ui.js'));
  `],{cwd:app});
  const installedRoot=path.join(app,'node_modules','@erovelli','redstone');
  const manifest = require(path.join(installedRoot,'package.json'));
  for (const file of fs.readdirSync(installedRoot)){
    assert(['src','dist','package.json','README.md','LICENSE'].includes(file),'Unexpected package file '+file);
  }
  assert.deepEqual(fs.readdirSync(path.join(installedRoot,'dist')).sort(),['redstone-ui.js','redstone.js']);
  function checkSource(directory){
    for (const file of fs.readdirSync(directory,{withFileTypes:true})){
      const absolute=path.join(directory,file.name);
      if (file.isDirectory()) checkSource(absolute);
      else {
        assert(file.isFile() && file.name.endsWith('.js'),'Unexpected runtime asset '+absolute);
        assert.doesNotMatch(fs.readFileSync(absolute,'utf8'),/GameTestServer|validation\/|function runTests|reference\.json/);
      }
    }
  }
  checkSource(path.join(installedRoot,'src'));
  assert.deepEqual(fs.readdirSync(path.join(installedRoot,'src')).sort(),
    ['catalogue.js','contraptions','engine.js','machines.js']);
  // Rebuild independently so even a stale dist directory cannot pass.
  const expected = execFileSync(process.execPath,['compiler/build.js','--stdout']);
  for (const file of ['redstone.js','catalogue.html']) {
    assert(fs.readFileSync(path.join('dist',file)).includes(expected),
      file+' must embed the same compiled controls as the npm UI entry');
  }
  for (const name of ['redstone-ui.js','redstone.js']){
    const code=fs.readFileSync(path.join(installedRoot,'dist',name),'utf8');
    assert.doesNotMatch(code,/GameTestServer|validation\/|function runTests|function wellFormed|reference\.json|require\(['"]node:/);
    if (name==='redstone-ui.js') {
      assert.doesNotMatch(code,/\b(?:World|RSR|RSControls|RSMachines|Catalogue|gameTick|stepProjectile|bubbleColumn|buildHiddenLauncherNav)\b|\brequire\(|\bimport\(|\bfetch\(|sourceMappingURL/);
      assert.equal(code,expected.toString(),'Packed UI differs from the verified minified build');
    }
  }
  // Exercise the consumer's package resolution through an actual bundler.
  const consumer = buildSync({
    absWorkingDir:app, stdin:{contents:"import '@erovelli/redstone/ui';",resolveDir:app},
    bundle:true, platform:'browser', format:'esm', minify:true, write:false, metafile:true
  });
  assert.deepEqual(Object.keys(consumer.metafile.inputs).filter(file=>file!=='<stdin>'),
    ['node_modules/@erovelli/redstone/dist/redstone-ui.js']);
  assert.equal(consumer.outputFiles.length,1);
  assert.deepEqual(Object.values(consumer.metafile.outputs)[0].imports,[]);
  assert.match(consumer.outputFiles[0].text,/customElements\.define/);
  assert.deepEqual(Object.keys(manifest.dependencies||{}),[]);
  assert.equal(manifest.name,'@erovelli/redstone');
  assert.equal(manifest.version,require('../package.json').version);
  assert.equal(manifest.publishConfig.access,'public');
  assert(!manifest.private);
  const files = ['redstone.tgz','redstone-ui.js','redstone.js'];
  fs.copyFileSync(path.join(app,filename),path.join(output,'redstone.tgz'));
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
  console.log('Verified offline install and all exports. The UI import resolves only to the compiled script ('+
    expected.length+' bytes, '+gzipSync(expected).length+' gzip).');
} finally {
  fs.rmSync(app,{recursive:true,force:true});
}
