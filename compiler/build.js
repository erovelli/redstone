'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {gzipSync} = require('node:zlib');
const esbuild = require('esbuild');
const {verified} = require('./index');

const root = path.resolve(__dirname,'..');
const allowed = new Set([
  'ui/index.mjs','ui/player.mjs','ui/sample.mjs','ui/paint.mjs',
  'ui/mechanical.mjs','ui/nav.mjs','ui/signals.mjs',
  'ui/carousel.css','ui/controls.css','ui/nav.css','ui/panel.css','ui/switch.css',
  'verified:animations'
]);

function audit(metafile) {
  for (const name of Object.keys(metafile.inputs))
    assert(allowed.has(name),'Unexpected UI dependency '+name);
  assert(metafile.inputs['verified:animations'],'Missing verified recordings');
  const outputs = Object.values(metafile.outputs);
  assert.equal(outputs.length,1,'The UI must be self-contained');
  assert.deepEqual(outputs[0].imports,[],'External dependency in the UI');
}

async function bundle() {
  const payload = verified(require('../validation/reference.json'));
  // A changed sampler can break playback even when the data is unchanged.
  // Exercise it before writing any standalone or packaged script.
  const {replay} = await import('../validation/playback.mjs');
  replay(payload);
  const {metafile,outputFiles} = await esbuild.build({
    absWorkingDir:root, entryPoints:['ui/index.mjs'], outfile:'dist/redstone-ui.js',
    bundle:true, minify:true, target:'es2020', format:'iife', platform:'browser',
    write:false, metafile:true, legalComments:'none',
    plugins:[{
      name:'recorded-assets',
      setup(build) {
        build.onResolve({filter:/^verified:animations$/},()=>({path:'animations',namespace:'verified'}));
        build.onLoad({filter:/.*/,namespace:'verified'},()=>({
          contents:JSON.stringify(payload),loader:'json'
        }));
        build.onLoad({filter:/\.css$/},async ({path})=>{
          const {code} = await esbuild.transform(fs.readFileSync(path,'utf8'),{loader:'css',minify:true});
          return {contents:code.trim(),loader:'text'};
        });
      }
    }]
  });
  audit(metafile);
  return Buffer.from(outputFiles[0].contents);
}

if (require.main===module) bundle().then(code=>{
  if (process.argv[2]==='--stdout') return process.stdout.write(code);
  fs.mkdirSync(path.join(root,'dist'),{recursive:true});
  fs.writeFileSync(path.join(root,'dist/redstone-ui.js'),code);
  console.log('Built dist/redstone-ui.js from verified clips ('+code.length+' bytes, '+gzipSync(code).length+' gzip).');
}).catch(e=>{ console.error(e); process.exitCode=1; });

module.exports = {bundle,audit};
