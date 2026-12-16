// Redstone catalogue site: hash router, index with previews, per-component test bench, tests dashboard, rules.
(() => {
const R = window.RSR, C = window.Catalogue, RS = window.RS, root = document.documentElement;
const $ = (s, el=document) => el.querySelector(s), main = $('#main'), side = $('#side');
const slug = s => s.toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,'');
const reference=/*REFERENCE*/;
const compared=Object.values(reference.counts).reduce((sum,n)=>sum+n,0);
const byId = Object.fromEntries(C.entries.map(e => [e.id, e]));
const catOf = s => C.CATEGORIES.find(c => slug(c) === s);
const width = () => $('#measure').clientWidth;
const scaleFor = w => Math.max(16, Math.min(26, Math.floor(w/18)));
let results = {};   // id -> test results
R.setScale(scaleFor(width()));

/* theme lever */
let stored = null; try { stored = localStorage.getItem('rs-theme'); } catch(e){}
const lights = $('.rig redstone-switch');
lights.checked = stored ? stored==='light' : !matchMedia('(prefers-color-scheme: dark)').matches;
root.dataset.theme = lights.checked ? 'light' : 'dark';
R.readPal();
lights.render();
lights.addEventListener('change', () => {
  root.dataset.theme = lights.checked ? 'light' : 'dark';
  try { localStorage.setItem('rs-theme', root.dataset.theme); } catch(e){}
  R.readPal();
  lights.render();
  refreshPresentation();
});
/*LIBRARY*/

/* Search the public API first. Circuit internals stay folded until requested. */
function buildSide(){
  const link = (route,key,name,keywords='',dot='') => `<a href="#/${route}" data-r="${key}" data-search="${escapeHTML((name+' '+keywords).toLowerCase())}">${name}${dot}</a>`;
  side.innerHTML = `<label class="search"><svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="m13 13 5 5"/></svg><input aria-label="Search documentation" type="search" id="q" placeholder="Search docs" autocomplete="off"><kbd>/</kbd></label>
    <nav aria-label="Documentation">
      <div><h2>Getting started</h2>${link('start','start','Installation','setup download script import styling')}</div>
      <div><h2>Components</h2>${link('','home','Overview','all gallery')}
      ${components.map(c=>link('components/'+c.id,'ui-'+c.id,c.name,c.terms+' '+c.mechanism+' redstone-'+c.id)).join('')}</div>
      <div><h2>Simulation</h2>${link('circuits','circuits','Circuit catalogue')}${link('rules','rules','Engine rules')}${link('tests','tests','Tests dashboard')}</div>
      <details id="directory"><summary>Browse circuits</summary>
      ${C.CATEGORIES.map(c => `<div><h2>${link('category/'+slug(c),'cat-'+slug(c),c)}</h2>${C.entries.filter(e=>e.category===c).map(e=>link('c/'+e.id,'c-'+e.id,e.name,e.id+' '+e.summary+' '+c,`<i data-dot="${e.id}"></i>`)).join('')}</div>`).join('')}</details>
      <p role="status" hidden>No results. Try another name or mechanism.</p>
    </nav>`;
  const search = $('#q'), directory = $('#directory');
  search.oninput = () => {
    const q = search.value.toLowerCase().trim();
    side.querySelectorAll('a').forEach(a => a.hidden = !a.dataset.search.includes(q));
    side.querySelectorAll('nav div').forEach(group => group.hidden = !group.querySelector('a:not([hidden])'));
    directory.hidden = !directory.querySelector('a:not([hidden])');
    directory.open = !!q || !!directory.querySelector('.active');
    $('[role=status]',side).hidden = !!side.querySelector('a:not([hidden])');
  };
  search.onkeydown = ev => {
    if (ev.key==='Enter') side.querySelector('a:not([hidden])')?.click();
  };
}
function setMenuOpen(open){
  document.body.classList.toggle('nav-open',open);
  $('#menu').setAttribute('aria-expanded',open);
  if (open) $('#q').focus();
}
$('#menu').onclick = () => setMenuOpen(!document.body.classList.contains('nav-open'));
document.addEventListener('keydown',ev=>{
  if (ev.key==='/' && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !ev.target.matches('input,textarea,select')){
    ev.preventDefault();
    if ($('#menu').offsetWidth) setMenuOpen(true);
    $('#q').select();
  }
  if (ev.key==='Escape'){
    if ($('#q').value){ $('#q').value=''; $('#q').oninput(); }
    else if (document.body.classList.contains('nav-open')){ setMenuOpen(false); $('#menu').focus(); }
    else $('#q').blur();
  }
});
document.addEventListener('click',ev=>{
  if (!side.contains(ev.target) && !$('#menu').contains(ev.target)) setMenuOpen(false);
});

const markDots = () => side.querySelectorAll('[data-dot]').forEach(i => { const r = results[i.dataset.dot]; i.className = r ? (r.every(x=>x.pass) ? 'ok' : 'bad') : ''; });
/* helpers */
const clearViews = () => { for (const v of [...R.views]) if (!v.persistent) R.removeView(v); };
const describe = (w) => { const n = {}; let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,z0=1e9,z1=-1e9; for (const b of w.c.values()){ n[b.t]=(n[b.t]||0)+1; if (b.t==='ground') continue; x0=Math.min(x0,b.x); x1=Math.max(x1,b.x); y0=Math.min(y0,b.y); y1=Math.max(y1,b.y); z0=Math.min(z0,b.z); z1=Math.max(z1,b.z); }
  const P = [['bulb','copper bulb','copper bulbs'],['hopper','hopper','hoppers'],['dropper','dropper','droppers'],['noteblock','note block','note blocks'],['piston','piston','pistons'],['observer','observer','observers'],['repeater','repeater','repeaters'],['comparator','comparator','comparators'],['torch','torch','torches'],['dust','dust','dust'],['sculk','sculk sensor','sculk sensors'],['slime','slime','slime'],['honey','honey','honey'],['lamp','lamp','lamps'],['rblock','redstone block','redstone blocks'],['barrel','barrel','barrels'],['trapdoor','trapdoor','trapdoors'],['wool','wool','wool']];
  return { parts: P.filter(([k])=>n[k]).map(([k,s,p])=>`${n[k]} ${n[k]===1?s:p}`).join(', '), foot: `${x1-x0+1} × ${y1-y0+1} × ${z1-z0+1} (w × d × h)`, blocks: w.c.size }; };
const ioState = (w, b) => { if (Array.isArray(b)) return b.map(x => ioState(w,x)).join(' · '); if (!b) return 'n/a';
  switch (b.t){ case 'lever': case 'button': case 'plate': return b.on ? 'on' : 'off'; case 'lamp': return b.lit ? 'lit' : 'dark'; case 'torch': return b.lit ? 'lit' : 'out';
    case 'sculk': return b.state + (b.on ? `, signal ${b.out}` : ''); case 'observer': return b.on ? 'pulse' : 'idle'; case 'comparator': return `signal ${b.out||0}${b.mode==='sub'?' (subtract)':''}`;
    case 'repeater': return `${b.delay}t ${b.on?'on':'off'}`; case 'piston': return b.ext ? 'extended' : 'retracted'; case 'rblock': return `at x=${b.x}`; case 'trapdoor': return b.open ? 'open' : 'shut'; case 'bulb': return (b.lit?'lit':'dark')+(b.on?' · powered':'');
    case 'hopper': case 'dropper': case 'barrel': return b.stacks.reduce((total,n)=>total+n,0)+' items · '+(b.locked?'locked':'signal '+b.fill); default: return b.t; } };
const thumbScale = (box) => { const [x0,x1,y0,y1,z0,z1] = box, cols = x1-x0+1, rows = (z1-z0+1) + (y1-y0+1)*.72; return Math.max(4, Math.min(14, Math.floor(Math.min(240/cols, 140/rows)))); };
function thumb(el, e){ const built = e.build(C.defaults(e)); built.world.run(4); const keep = R.B; R.setScale(thumbScale(built.box)); const v = R.makeView(el, built, e.plaque ? { skip: b => b.plaque } : {}); v.draw(performance.now()); R.removeView(v); R.setScale(keep); }
const card = e => `<a class="card" href="#/c/${e.id}"><div class="thumb" data-thumb="${e.id}"></div><p class="kicker">${e.category}</p><h3>${e.name}</h3><p>${e.summary.split('. ')[0].replace(/\.$/,'')}.</p><p class="io">${e.inputs[0]} → ${e.outputs[0]}</p></a>`;
const fillThumbs = () => main.querySelectorAll('[data-thumb]').forEach(el => { const s = document.createElement('div'); s.className = 'stage'; el.appendChild(s); thumb(s, byId[el.dataset.thumb]); });
function setActive(key){
  const circuit = key==='circuits' || key.startsWith('cat-') || key.startsWith('c-');
  for (const a of document.querySelectorAll('[data-r]')){
    const selected = a.dataset.r===key;
    a.classList.toggle('active',selected);
    if (selected) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  }
  const area = circuit || ['rules','tests'].includes(key) ? 'circuits' : key==='start' ? 'start' : 'components';
  document.querySelectorAll('[data-area]').forEach(a=>a.classList.toggle('selected',a.dataset.area===area));
  $('#q').value='';
  $('#q').oninput();
  $('#directory').open = circuit;
  setMenuOpen(false);
  const active = $('a.active',side);
  if (active && side.offsetWidth){
    const row = active.getBoundingClientRect(), box = side.getBoundingClientRect();
    if (row.top<box.top || row.bottom>box.bottom) side.scrollTop += row.top-box.top-box.height/2;
  }
}

function pageCircuits(){
  setActive('circuits'); document.title = 'Circuits · Redstone';
  const nTests = C.entries.reduce((n,e)=>n+C.testsOf(e).length,0);
  main.innerHTML = `<p class="label">Simulation engine</p><h1>Circuit catalogue</h1>
    <p class="lede">Open a circuit to change its inputs and inspect the machinery one tick at a time.</p>
    <dl class="stats"><div><dt>circuits</dt><dd>${C.entries.length}</dd></div><div><dt>categories</dt><dd>${C.CATEGORIES.length}</dd></div><div><dt>local tests</dt><dd>${nTests}</dd></div><div><dt>Java scenarios</dt><dd>${compared}</dd></div></dl>
    ${C.CATEGORIES.map(c => `<section><div class="sec-head"><h2>${c}</h2><a href="#/category/${slug(c)}">View →</a></div><div class="grid">${C.entries.filter(e=>e.category===c).map(card).join('')}</div></section>`).join('')}`;
  fillThumbs();
}
function pageCategory(c){
  setActive('cat-'+slug(c)); document.title = `${c} · Redstone`;
  main.innerHTML = `<nav class="crumbs" aria-label="Breadcrumb"><a href="#/circuits">Catalogue</a> / ${c}</nav><h1>${c}</h1><div class="grid">${C.entries.filter(e=>e.category===c).map(card).join('')}</div>`;
  fillThumbs();
}
function pageRules(){
  setActive('rules'); document.title = 'Engine rules · Redstone';
  main.innerHTML = `<nav class="crumbs" aria-label="Breadcrumb"><a href="#/circuits">Catalogue</a> / Engine rules</nav><h1>Engine rules</h1>
    <p class="lede">Circuit benches run the simulation. The five Web Components play animations recorded from those circuits. One redstone tick lasts 100 milliseconds and contains two game ticks.</p>
    <h2>Project validation</h2>
    <p>The repository checks ${C.entries.length} circuits in ${compared} scenarios against ${reference.edition}. It places the actual blocks in an isolated GameTest world and applies the same inputs in both engines. <a href="#/tests">See coverage by circuit</a>.</p>
    <h2>Embedded controls</h2>
    <p>The compiler records sprite positions, texture changes and events every 50 milliseconds. It checks playback against the original motion before release. Import <code>@erovelli/redstone/ui</code> for the minified controls and their recordings. Use <code>paused</code>, <code>step()</code> and <code>cutaway</code> to inspect a clip without loading the engine.</p>
    <h2>What to look for</h2>
    <ul class="rules">
      <li>Dust loses one level per block. It powers the support underneath, and can climb a step with enough headroom.</li>
      <li>Repeaters delay a signal by one to four redstone ticks. A powered diode pointing into the side locks the output.</li>
      <li>Torches invert their input. Eight switch-offs in 30 redstone ticks cause burnout. Lamps stay lit for four game ticks after power drops.</li>
      <li>Observers pulse for one redstone tick. A moving observer finishes its piston stroke before it starts the pulse delay.</li>
      <li>Pistons can push up to 12 movable blocks. Slime and honey stick to many neighbours, but slide past one another. In the flush door, the upper piston updates the lower one through Java quasi-connectivity.</li>
      <li>A one-tick pulse can leave a pushed block behind. The T flip-flop uses this to store a bit.</li>
      <li>A comparator measures inventory fullness, or the light state of a copper bulb. A powered hopper locks. A dropper sends one item per rising edge into a container.</li>
      <li>Sculk sensors have an eight-block range. Wool shields the reset button. The sensor stays active for 30 game ticks, then cools down for 10.</li>
      <li>In the navbar a stone button opens a shutter. Two slime pistons send the pearl from the bubble column to the landing pad. The host supplies the next pearl.</li>
    </ul>
    <h2>Scope</h2>
    <p>Comparisons cover the measured inputs, layouts and outputs, sampled every 50 ms of game time. Arbitrary builds, sub-tick update races, fluid spreading, multiplayer timing and unrelated game systems remain outside the checks. The browser handles user input, interpolation, sound, HTML and routing.</p>`;
}
function pageTests(){
  setActive('tests'); document.title = 'Tests · Redstone';
  main.innerHTML = `<nav class="crumbs" aria-label="Breadcrumb"><a href="#/circuits">Catalogue</a> / Tests</nav><h1>Tests dashboard</h1>
    <p class="lede">The project records ${compared} reference scenarios for ${C.entries.length} circuits using ${reference.edition}. Each interface uses a circuit from this list.</p>
    <p>Run <code>npm run validate</code> in the repository to rebuild the machines in a fresh game world and compare signals, piston travel, inventory slots and projectile motion at every game tick. The Java column shows the saved scenario counts. <a href="#/rules">Engine rules and coverage</a></p>
    <p>The same command replays the compiled animations for all five components and checks each sample against the engine. The package build rejects changes to the verified traces, animations or textures.</p>
    <h2>Browser checks</h2>
    <p>The checks below exercise this copy of the JavaScript engine. They run locally without starting Java.</p>
    <div class="toolbar"><button class="btn primary" id="runall" type="button">Run browser tests</button><span id="sum" class="muted"></span></div>
    <div class="table-wrap"><table class="tests-table"><thead><tr><th>Component</th><th>Java scenarios</th><th>Browser tests</th><th>Result</th><th>Time</th></tr></thead><tbody>
    ${C.entries.map(e => `<tr data-id="${e.id}"><td><a href="#/c/${e.id}">${e.name}</a></td><td>${reference.counts[e.id]??0}</td><td>${C.testsOf(e).length}</td><td class="res">${resText(e.id)}</td><td class="ms"></td></tr>`).join('')}</tbody></table></div>`;
  const runall = $('#runall'), table = $('.tests-table'), sum = $('#sum');
  runall.addEventListener('click', async () => { if (runall.disabled) return; runall.disabled = true;
    let p=0, f=0, t0 = performance.now(); sum.textContent = '';
    try {
      for (const e of C.entries){
        if (!table.isConnected) return;
        const row = table.querySelector(`tr[data-id="${e.id}"]`); row.querySelector('.res').textContent = 'running'; await new Promise(r => setTimeout(r, 10));
        if (!table.isConnected) return;
        const r = C.runTests(e); results[e.id] = r; r.forEach(x => x.pass ? p++ : f++); row.querySelector('.res').innerHTML = resText(e.id); row.querySelector('.ms').textContent = r.reduce((n,x)=>n+x.ms,0)+' ms'; markDots();
      }
      sum.textContent = `${p} passed, ${f} failed in ${Math.round(performance.now()-t0)} ms`;
    } finally { runall.disabled = false; }
  });
}
const resText = id => { const r = results[id]; if (!r) return '<span class="muted">not run</span>'; const ok = r.filter(x=>x.pass).length; return `<span class="${ok===r.length?'ok':'bad'}">${ok}/${r.length} pass</span>`; };

/* component bench */
let bench = null;
function pageComponent(e){
  setActive('c-'+e.id); document.title = `${e.name} · Redstone`;
  const i = C.entries.indexOf(e), prev = C.entries[i-1], next = C.entries[i+1];
  const params = C.defaults(e);
  main.innerHTML = `<nav class="crumbs" aria-label="Breadcrumb"><a href="#/circuits">Catalogue</a> / <a href="#/category/${slug(e.category)}">${e.category}</a> / ${e.name}</nav>
    <div class="title-row"><h1>${e.name}</h1><span class="badge" id="badge">${resText(e.id)}</span></div>
    <p class="lede">${e.summary}</p>
    <p class="small muted"><a href="#/tests">${reference.edition} reference</a> · ${reference.counts[e.id]??0} recorded scenario${reference.counts[e.id]===1?'':'s'}</p>
    <div class="bench panel">
      <div class="transport" role="group" aria-label="Simulation">
        <button class="btn small" id="play" type="button" aria-pressed="false">Pause</button>
        <button class="btn small" id="game-step" type="button" disabled>Step 50 ms</button>
        <button class="btn small" id="step" type="button" disabled>Step 100 ms</button>
        <button class="btn small" id="reset" type="button">Reset</button>
        <label class="param">Speed <select id="speed"><option value="0.25">0.25×</option><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="4">4×</option></select></label>
        <span class="tick" id="tick">t = 0</span>
      </div>
      <div class="params" id="params"></div><div class="controls" id="controls"></div>
      <div class="scroller"><div class="stage" id="stage"></div></div>
      <p class="muted small">Space pauses or plays. While paused, comma advances one game tick (50 ms) and period advances one redstone tick (100 ms). R resets the build.</p>
    </div>
    <div class="cols">
      <div class="panel"><h2 class="h3">Inputs and outputs</h2><table class="mon" id="mon"></table></div>
      <div class="panel"><h2 class="h3">Event log</h2><ol class="log" id="log" reversed></ol></div>
    </div>
    <div class="panel"><div class="sec-head"><h2 class="h3">Tests</h2><button class="btn small" id="runtests" type="button">Run tests</button></div><ul class="testlist" id="tests">${C.testsOf(e).map(t=>`<li><span class="st">not run</span> ${t.name}</li>`).join('')}</ul></div>
    <div class="cols">
      <div class="panel"><h2 class="h3">Spec</h2><dl class="spec"><dt>Inputs</dt><dd>${e.inputs.join(', ')}</dd><dt>Outputs</dt><dd>${e.outputs.join(', ')}</dd><dt>Timing</dt><dd>${e.timing}</dd><dt>Footprint</dt><dd id="foot"></dd><dt>Parts</dt><dd id="parts"></dd></dl></div>
      <div class="panel"><h2 class="h3">Notes and constraints</h2>${e.notes ? `<ul class="notes">${e.notes.map(n=>`<li>${n}</li>`).join('')}</ul>` : '<p class="muted">None.</p>'}</div>
    </div>
    <div class="panel"><h2 class="h3">Use the circuit</h2>
      <p>Load <a href="redstone.js" download>redstone.js</a> in a script tag. Run the example in the page body.</p>
      <pre id="use"></pre></div>
    <nav class="pager" aria-label="Components">${prev ? `<a href="#/c/${prev.id}">← ${prev.name}</a>` : '<span></span>'}${next ? `<a href="#/c/${next.id}">${next.name} →</a>` : '<span></span>'}</nav>`;
  if (results[e.id]) showResults(e);
  const st = { e, params, paused:false, speed:1, acc:0, tilt: e.plaque ? 12 : 18, peel:0, walk:12, hold:0, view:null, built:null, prev:{}, log:[] };
  bench = st;
  const stage = $('#stage'), ctr = $('#controls'), pr = $('#params');
  const slider = (label, min, max, val, fn) => { const l = document.createElement('label'); l.className='param'; l.innerHTML = `${label} <input type="range" min="${min}" max="${max}" value="${val}"><output>${val}</output>`; const inp = $('input', l), o = $('output', l); inp.addEventListener('input', () => { o.textContent = inp.value; fn(+inp.value); }); return l; };
  for (const p of (e.params||[])){
    if (p.options){ const l = document.createElement('label'); l.className='param'; l.innerHTML = `${p.label} <select>${p.options.map(o=>`<option${o===p.def?' selected':''}>${o}</option>`).join('')}</select>`; $('select',l).addEventListener('change', ev => { params[p.key] = ev.target.value; mount(); }); pr.appendChild(l); }
    else pr.appendChild(slider(p.label, p.min, p.max, p.def, v => { params[p.key] = v; mount(); }));
  }
  const refresh = () => { st.sync(); st.view.draw(performance.now()); };
  const act = fn => () => { fn(); refresh(); };
  const mk = (text, fn, cls='') => { const b = document.createElement('button'); b.type='button'; b.className='btn small '+cls; b.textContent = text; b.addEventListener('click', act(fn)); ctr.appendChild(b); return b; };
  function drawView(){
    const built = st.built, walker = st.view && st.view.walker;
    if (st.view) R.removeView(st.view);
    stage.innerHTML = '';
    R.setScale(scaleFor(width()));
    const opt = { onTick: elapsed => {
      if (st.hold>0 && (st.hold-=elapsed)<=0 && built.io.plate) built.world.stand(built.io.plate,false);
      st.sync();
    } };
    if (e.depth){ const F = built.F, inWall = b => b.y <= F && b.y >= F-4 && b.t !== 'ground', cut = () => F - st.peel;
      opt.T = Math.max(2, Math.round(R.B * st.tilt/100)); opt.ghost = b => inWall(b) && b.y > cut(); opt.tint = b => inWall(b) && b.y < cut() ? Math.min(.6, (cut()-b.y)*.15) : 0; if (e.plaque) opt.skip = b => b.plaque; }
    const v = st.view = R.makeView(stage, built, opt);
    v.paused=st.paused;
    if (walker) v.walker = walker;
    if (e.plaque) built.bands.forEach((z0,k) => { const r = v.front(0, built.F-3, z0+1); R.layer(stage, r.x, r.y, built.W*R.B, 2*R.B, 'layer plaque', `<div><b>Band ${k+1}</b> your text here</div>`); });
    for (const h of st.hits) R.hitAt(v, h.b.x, h.b.y, h.b.z, h.label, h.fn);
    v.draw(performance.now());
  }
  function mount(){
    if (st.view) st.view.walker = null;
    ctr.innerHTML = ''; st.prev = {}; st.log = []; st.walk = 12; st.hold = 0; st.acc = 0; st.hits = []; $('#log').innerHTML = '';
    const built = st.built = e.build(params); built.world.run(4);
    const d = describe(built.world); $('#foot').textContent = d.foot; $('#parts').textContent = d.parts;
    const hit = (b, label, fn) => st.hits.push({ b, label, fn });
    const fns = [];
    for (const c of e.controls){
      const b = built.io && built.io[c.io]; if (!b && c.kind!=='action') continue;
      if (c.kind==='lever'){ const btn = mk('', () => { b.on = !b.on; built.world.vibrate(b.x,b.y,b.z,'lever'); }); fns.push(() => { btn.textContent = `${c.label}: ${b.on?'on':'off'}`; btn.setAttribute('aria-pressed', b.on); }); hit(b, `${c.label} (click to flip)`, () => btn.click()); }
      if (c.kind==='button'){ const fire = () => built.world.press(b); const btn = mk(c.label, fire); hit(b, c.label, () => btn.click()); }
      if (c.kind==='plate'){ const fire = () => { built.world.stand(b); st.hold=30; }; const btn = mk(c.label, fire); hit(b, c.label, () => btn.click()); }
      if (c.kind==='walk'){ const lab = document.createElement('span'); lab.className='muted small';
        const step = dd => { st.walk = Math.max(1, Math.min(14, st.walk+dd)); const y=b.y+(e.depth?-1:1)*st.walk; built.world.vibrate(b.x,y,b.z,'step'); st.view.walker={x:b.x,y,z:b.z,at:performance.now()}; };
        mk('Step closer', () => step(-1)); mk('Step away', () => step(1)); ctr.appendChild(lab); fns.push(() => { lab.textContent = `visitor ${st.walk} blocks away`; }); }
      if (c.kind==='action') mk(c.label, () => c.fn(built));
      if (c.kind==='repeaters') b.forEach((r,k) => hit(r, `Repeater ${k+1}: tap to change delay`, act(() => { r.delay = r.delay%4+1; })));
    }
    if (e.depth){ ctr.appendChild(slider('Tilt', 10, 72, st.tilt, x => { st.tilt = x; drawView(); })); ctr.appendChild(slider('Peel', 0, 3, st.peel, x => { st.peel = x; st.view.draw(performance.now()); })); }
    if (built.release) built.items.forEach(it=>hit(it.button,'Launch '+(it.i+1),act(()=>built.release(it))));
    const ioKeys = Object.keys(built.io||{}).filter(k => built.io[k]);
    $('#mon').innerHTML = `<tbody>${ioKeys.map(k => `<tr><th>${k}</th><td data-k="${k}"></td></tr>`).join('')}${e.monitor ? Object.keys(e.monitor(built)).map(k => `<tr><th>${k}</th><td data-m="${k}"></td></tr>`).join('') : ''}</tbody>`;
    const sync = () => {
      fns.forEach(f => f()); $('#tick').textContent = `t = ${built.world.t}`;
      for (const k of ioKeys){ const s = ioState(built.world, built.io[k]); $(`[data-k="${k}"]`).textContent = s; if (st.prev[k] !== undefined && st.prev[k] !== s) logLine(`${k} → ${s}`); st.prev[k] = s; }
      if (e.monitor){ const m = e.monitor(built); for (const k in m){ $(`[data-m="${k}"]`).textContent = m[k]; if (st.prev['m:'+k] !== undefined && st.prev['m:'+k] !== m[k]) logLine(`${k} → ${m[k]}`); st.prev['m:'+k] = m[k]; } }
    };
    const logLine = txt => { const li = document.createElement('li'); li.innerHTML = `<span>t${built.world.t}</span> ${txt}`; const log = $('#log'); log.prepend(li); while (log.children.length > 60) log.lastChild.remove(); };
    st.sync = sync; sync();
    const action=e.controls.find(c=>built.io[c.io] && ['lever','button','plate','walk'].includes(c.kind));
    const command=built.release ? 'c.release(c.items[0]);' : !action ? '' : {
      lever:`c.io.${action.io}.on = !c.io.${action.io}.on;`,
      button:`c.world.press(c.io.${action.io});`,
      plate:`c.world.stand(c.io.${action.io});`,
      walk:`const s = c.io.${action.io};\nc.world.vibrate(s.x, s.y ${e.depth?'-':'+'} 4, s.z, 'step');`
    }[action.kind];
    $('#use').textContent = `const entry = Catalogue.entries.find(e => e.id === '${e.id}');
const c = entry.build(${JSON.stringify(params)});
const stage = document.body.appendChild(document.createElement('div'));
const view = RSR.makeView(stage, c, {register: false});
c.world.run(5);
view.draw(performance.now());
${command}
const clock = setInterval(() => {
  if (!stage.isConnected) return clearInterval(clock);
  c.world.tick();
  view.draw(performance.now());
}, 100);`;
    drawView();
  }
  st.mount = mount; st.redraw = drawView; mount();
  const play = $('#play'), stepB = $('#step'), halfB = $('#game-step');
  const setPaused = p => {
    st.paused = st.view.paused = p;
    play.textContent = p ? 'Play' : 'Pause';
    play.setAttribute('aria-pressed', p);
    stepB.disabled = halfB.disabled = !p;
    st.view.draw(performance.now());
  };
  play.addEventListener('click', () => setPaused(!st.paused));
  stepB.addEventListener('click', () => tickView(st.view));
  halfB.addEventListener('click', () => tickView(st.view,true));
  $('#reset').addEventListener('click', () => mount());
  $('#speed').addEventListener('change', ev => { st.speed = +ev.target.value; });
  const runtests = $('#runtests');
  runtests.addEventListener('click', () => { runtests.disabled = true; $('#tests').querySelectorAll('.st').forEach(s => s.textContent = 'running'); setTimeout(() => { if (bench !== st) return; results[e.id] = C.runTests(e); showResults(e); markDots(); runtests.disabled = false; }, 20); });
  st.setPaused = setPaused;
}
function showResults(e){ const r = results[e.id]; $('#tests').innerHTML = r.map(x => `<li class="${x.pass?'ok':'bad'}"><span class="st">${x.pass?'pass':'FAIL'}</span> ${x.name} <span class="muted">${x.ms} ms</span>${x.err?` <code>${x.err}</code>`:''}</li>`).join(''); $('#badge').innerHTML = resText(e.id); }

/* router */
let lastHash = null, current = null;
function refreshPresentation(){
  if (bench) bench.redraw();
  else if (main.querySelector('[data-thumb]')) route(true);
  for (const v of R.views) v.draw(performance.now());
  main.querySelectorAll("redstone-switch,redstone-progress").forEach(el=>el.render());
}
function navigate(h){
  if (h===lastHash) { $('#q').value=''; $('#q').oninput(); setMenuOpen(false); main.focus({preventScroll:true}); window.scrollTo(0,0); return; }
  current = h; try { if (location.hash !== h) history.pushState(null, '', h); } catch(e){} route();
}
function route(force){
  let h = current || location.hash || '#/'; if (!h.startsWith('#/')) h = lastHash || '#/';
  if (h === lastHash && !force) return; lastHash = h;
  clearViews(); bench = null; R.setScale(scaleFor(width()));
  const [kind, id] = h.slice(2).split('/');
  const guide = components.find(c=>c.id===id);
  if (kind==='components' && guide) pageGuide(guide);
  else if (kind==='start') pageStart();
  else if (kind === 'circuits') pageCircuits();
  else if (kind === 'c' && byId[id]) pageComponent(byId[id]);
  else if (kind === 'category' && catOf(id)) pageCategory(catOf(id));
  else if (kind === 'tests') pageTests();
  else if (kind === 'rules') pageRules();
  else pageHome();
  if (!force) { main.focus({ preventScroll:true }); window.scrollTo(0,0); }

}
addEventListener('hashchange', () => { if (location.hash.startsWith('#/')){ navigate(location.hash); } });
addEventListener('popstate', () => { const h = location.hash || '#/'; if (!h.startsWith('#/')) return; navigate(h); });
document.addEventListener('click', ev => { if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return; const a = ev.target.closest && ev.target.closest('a[href^="#/"]'); if (!a) return; ev.preventDefault(); navigate(a.getAttribute('href')); });
addEventListener('keydown', ev => { if (!bench || ev.target === lights || ['INPUT','SELECT','TEXTAREA'].includes(document.activeElement.tagName)) return;
  if (ev.key === ' ' && document.activeElement.tagName !== 'BUTTON'){ ev.preventDefault(); bench.setPaused(!bench.paused); }
  if (ev.key === '.' && bench.paused) tickView(bench.view);
  if (ev.key === ',' && bench.paused) tickView(bench.view,true);
  if (ev.key === 'r' || ev.key === 'R') bench.mount(); });

/* loop: bench honors pause and speed */
function tickView(v,half=false){
  if (half) v.world.gameTick();
  else v.world.tick();
  v.onTick?.(half ? .5 : 1);
  R.markTick();
  v.draw(performance.now());
}
let last = performance.now();
setInterval(() => { const now = performance.now(), dt = now - last; last = now;
  if (bench && bench.view && !bench.paused){ bench.acc += dt * bench.speed; let n = 0; while (bench.acc >= 100 && n++ < 8){ bench.acc -= 100; tickView(bench.view); } }
}, 25);
const frame = now => { for (const v of R.views) if (v.anim) v.draw(now); requestAnimationFrame(frame); };
requestAnimationFrame(frame);
buildSide(); route();
let lw = innerWidth; addEventListener('resize', () => { clearTimeout(window.__rz); window.__rz = setTimeout(() => { if (innerWidth !== lw){ lw = innerWidth; refreshPresentation(); } }, 250); });
})();
