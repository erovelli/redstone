# Build the self-contained catalogue, full engine and standalone Web Components.
import json
import os
import subprocess
here = os.path.dirname(os.path.abspath(__file__))
src = lambda *p: open(os.path.join(here, *p)).read()
parts = {'ENGINE':'src/engine.js','DOOR':'src/contraptions/door.js','SCENES':'src/contraptions/scenes.js','PLAQUE':'src/contraptions/plaque.js',
         'HIDDEN':'src/contraptions/hidden.js','LAUNCHER':'src/contraptions/launcher.js','PISTONDOOR':'src/contraptions/pistondoor.js','LOGIC':'src/contraptions/logic.js',
         'SHUTTLE':'src/contraptions/shuttle.js','MACHINES':'src/machines.js','CATALOGUE':'src/catalogue.js','TEXTURES':'src/textures.js','RENDER':'src/render.js','UI':'dist/redstone-ui.js','TESTS':'test/catalogue.js','CATAPP':'pages/catalogue-app.js'}
# The library guide shares the catalogue router, but is excluded from both downloads.
def content(key, path):
    data = src(path)
    if key == 'CATAPP':
        record = json.loads(src('validation/reference.json'))
        counts = {k: item['scenarios'] for k, item in record['entries'].items()}
        reference = json.dumps({'edition':record['edition'], 'counts':counts})
        return data.replace('/*LIBRARY*/', src('pages/library.js')).replace('/*REFERENCE*/', reference)
    return data

os.makedirs(os.path.join(here,'dist'), exist_ok=True)
subprocess.run(['node', 'compiler/build.js'], cwd=here, check=True)
for name, tpl in [('catalogue.html','pages/catalogue.html')]:
    t = src(tpl)
    for k, f in parts.items(): t = t.replace('/*%s*/' % k, content(k, f))
    open(os.path.join(here,'dist',name),'w').write(t); print('built dist/' + name, len(t)//1024, 'KB')
# Library bundle for other pages: the same files the catalogue inlines, minus the site code, concatenated in load order.
# Exposes RS (engine), Logic, Scenes, the build* functions, Catalogue and RSR (renderer) on window.
js = '// redstone: engine, contraptions, catalogue and renderer. <script src="redstone.js"></script>\n' + '\n'.join(src(f) for k, f in parts.items() if k not in ('CATAPP','TESTS'))
open(os.path.join(here,'dist','redstone.js'),'w').write(js); print('built dist/redstone.js', len(js)//1024, 'KB')
