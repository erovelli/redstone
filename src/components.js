// Browser adapters for the engine. The host page owns routing and application state.
(() => {
const R = window.RSR;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
// Note block "harp": pitch 0..24 is F#3..F#5, a plucked tone that dies away. Only plays after a click (browser autoplay rules).
let audio = null;
function noteBlock(pitch){
  if (motion.matches) return;
  try {
    audio = audio || new (globalThis.AudioContext || globalThis.webkitAudioContext)();
    const t = audio.currentTime, f = 369.99 * Math.pow(2, (pitch-12)/12), out = audio.createGain();
    out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(.18, t+.005); out.gain.exponentialRampToValueAtTime(.0008, t+.9);
    const tone = audio.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = f*6; tone.connect(out); out.connect(audio.destination);
    for (const [type, mult, level] of [['triangle',1,1],['sine',2,.35],['sine',3,.12]]){
      const o = audio.createOscillator(), g = audio.createGain(); o.type = type; o.frequency.value = f*mult; g.gain.value = level;
      o.connect(g); g.connect(tone); o.start(t); o.stop(t+1);
    }
  } catch(e){}
}
// Dispenser bucket sounds: scooping water up ('fill', a falling glug) and pouring it back ('empty', a rising splash).
function bucketSound(kind){
  if (motion.matches) return;
  try {
    audio = audio || new (globalThis.AudioContext || globalThis.webkitAudioContext)();
    const t = audio.currentTime, len = kind==='fill' ? .38 : .5, fill = kind==='fill';
    const buf = audio.createBuffer(1, Math.ceil(audio.sampleRate*len), audio.sampleRate), d = buf.getChannelData(0);
    for (let i=0;i<d.length;i++) d[i] = Math.random()*2-1;
    const src = audio.createBufferSource(); src.buffer = buf;
    const band = audio.createBiquadFilter(); band.type = 'bandpass'; band.Q.value = fill ? 6 : 2.5;
    band.frequency.setValueAtTime(fill ? 1400 : 500, t); band.frequency.exponentialRampToValueAtTime(fill ? 350 : 1900, t+len);
    const g = audio.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(fill ? .5 : .35, t+.03); g.gain.exponentialRampToValueAtTime(.001, t+len);
    src.connect(band); band.connect(g); g.connect(audio.destination); src.start(t); src.stop(t+len);
    // a couple of bubbly blips on top of the water noise
    for (const [at, f0, f1] of fill ? [[0,700,300],[.12,600,250]] : [[.05,220,520],[.2,260,640]]){
      const o = audio.createOscillator(), og = audio.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(f0, t+at); o.frequency.exponentialRampToValueAtTime(f1, t+at+.09);
      og.gain.setValueAtTime(.0001, t+at); og.gain.linearRampToValueAtTime(.12, t+at+.01); og.gain.exponentialRampToValueAtTime(.0005, t+at+.1);
      o.connect(og); og.connect(audio.destination); o.start(t+at); o.stop(t+at+.12);
    }
  } catch(e){}
}

const template = document.createElement('template');
template.innerHTML = `<style>
:host{ display:block; min-width:0; }
.scroll{ overflow-x:auto; }
/* The wall is drawn at real block scale: one block per barrel, piston or slime block. */
#launch-stage{ position:relative; margin:0 auto; height:var(--closed); overflow:hidden; transition:height .28s ease; }
#launch-stage.open{ height:var(--open); }
#launch-stage canvas{ position:absolute; left:0; top:0; image-rendering:pixelated; pointer-events:none; }
/* Labels are small versions of the hidden plaque's text bands. */
.pad{ position:absolute; z-index:2; display:block; text-decoration:none; }
.pad span{ position:absolute; left:50%; top:16.67%; transform:translate(-50%,-50%); display:block; padding:0 calc(var(--b) * .16); line-height:calc(var(--b) * .62); background:#1d1a22; box-shadow:inset 0 0 0 2px #2c2833; font-family:var(--redstone-label-font,"Arial Narrow",sans-serif); font-weight:400; font-size:clamp(9px, calc(var(--b) * .4), 17px); color:#efe6d4; white-space:nowrap; max-width:100%; box-sizing:border-box; overflow:hidden; text-overflow:ellipsis; }
.pad::after{ content:''; position:absolute; left:33.33%; top:33.33%; width:33.33%; height:66.67%; box-sizing:border-box; }
.pad:hover::after{ background:rgba(255,255,255,.14); }
.pad:hover span, .pad[aria-current="page"] span{ color:#ffd56e; font-weight:600; }
.pad.launching::after, .pad[aria-current="page"]::after{ outline:2px solid var(--redstone-accent,#ffd56e); outline-offset:1px; }
.pad:focus-visible{ outline:none; } .pad:focus-visible::after{ outline:2px dashed var(--redstone-accent,#ffd56e); outline-offset:2px; }
@media(prefers-reduced-motion:reduce){ #launch-stage{ transition:none; } }
.launch-hint{ margin:6px 0 8px; text-align:center; font-size:.7rem; color:inherit; }
#pearl-sky{ position:fixed; left:0; top:0; z-index:90; pointer-events:none; image-rendering:pixelated; }
#terrain{ position:fixed; inset:0; z-index:100; display:flex; align-items:center; justify-content:center; background-color:#211810; background-size:64px 64px; image-rendering:pixelated; box-shadow:inset 0 0 0 100vmax rgba(0,0,0,.62); }
#terrain[hidden]{ display:none; }
#terrain p{ margin:0 0 12vh; font-family:var(--redstone-display,monospace); font-weight:500; font-size:26px; color:#fff; text-shadow:3px 3px 0 #3f3f3f; }
</style>
<nav><div class="scroll"><div id="launch-stage"></div></div>
<p class="launch-hint" part="hint" id="launch-hint" aria-live="polite">Press a button to launch and teleport.</p></nav>
<canvas id="pearl-sky" aria-hidden="true"></canvas>
<div id="terrain" hidden aria-hidden="true"><p>Downloading terrain</p></div>`;

function mountNav(host, links){
  const $ = selector => host.shadowRoot.querySelector(selector);
  const NAV = links.map(link => [link.textContent.trim() || link.getAttribute('aria-label') || link.href, link.getAttribute('href')]);
  let disposed = false;
  let cancelWarp = () => {};
  const launchHint = 'Press a button to launch and teleport.';
  const nav = { L:buildHiddenLauncherNav(NAV.length), view:null, pads:[], busy:null };
  // The wall shows the label, button, chamber and one row below; it grows to the launcher's full depth while one is in use.
  const OPEN_PHASES = ['revealing','receding','opening','releasing','dropping','launching','flying','withdrawing','refilling'];
  function syncNav(){
    const b = nav.busy, it = b && nav.L.items[b.i];
    $('#launch-stage').classList.toggle('open', !!(it && OPEN_PHASES.includes(it.phase)));
  }
  // One block is the same size for the wall, barrels, pistons and slime.
  const navScale = L => Math.max(18, Math.min(48, Math.floor(host.clientWidth / L.cols)));
  function buildNav(){
    const st = $('#launch-stage'); const focused = nav.pads.indexOf(host.shadowRoot.activeElement);
    st.replaceChildren();
    const L = nav.L;
    const B = navScale(L);
    const v = nav.view = R.makeNavView(st, L, { B, register:false, overlayActive:() => !!nav.busy, overlay:$('#pearl-sky'), onNote:n => !host.hasAttribute("muted") && noteBlock(n.pitch), onSound:s => !host.hasAttribute("muted") && bucketSound(s.kind) });

    // Closed, the wall shows its top lip, the labels, the buttons, the chambers with the side launcher's covers, and one row below; open, the launcher rows too.
    const below = v.front(0, 0, -2).y;
    st.style.width = v.W+'px'; st.style.setProperty('--closed', below+'px'); st.style.setProperty('--open', v.H+'px'); st.style.setProperty('--b', B+'px');
    nav.pads = NAV.map(([label,href],i) => {
      const it = L.items[i], c = v.front(it.xc-1, 0, 2);
      const a = document.createElement('a');
      for (const attr of ['target','rel','download','referrerpolicy','hreflang','title']){
        if (links[i].hasAttribute(attr)) a.setAttribute(attr, links[i].getAttribute(attr));
      }
      a.className = 'pad'; a.href = href;
      Object.assign(a.style, { left:c.x+'px', top:c.y+'px', width:3*B+'px', height:3*B+'px' });
      const span = document.createElement('span');
      span.textContent = label;
      a.append(span);
      a.addEventListener('click', event => {
        if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey ||
            a.hasAttribute('download') || (a.target && a.target !== '_self')) return;
        event.preventDefault();
        launch(i);
      });
      st.appendChild(a); return a;
    });
    if (nav.busy){ nav.pads.forEach(p=>p.setAttribute('aria-disabled','true')); nav.pads[nav.busy.i].classList.add('launching'); }
    v.draw(performance.now()); syncNav(); markNav();
    if (focused >= 0) nav.pads[focused].focus({preventScroll:true});
  }
  function markNav(){
    const current = host.getAttribute('current');
    nav.pads.forEach((pad,i) => {
      const active = current === null ? links[i].href === location.href : current === NAV[i][1];
      if (active) pad.setAttribute('aria-current','page');
      else pad.removeAttribute('aria-current');
    });
  }
  function navigate(i){
    const href = NAV[i][1];
    const proceed = host.dispatchEvent(new CustomEvent('redstone-navigate', {
      bubbles:true, composed:true, cancelable:true, detail:{href, index:i, link:links[i]}
    }));
    if (proceed && host.isConnected) links[i].click();
  }
  function launch(i){
    const L = nav.L, it = L.items[i];
    if (nav.busy) return;
    if (motion.matches){ navigate(i); return; }
    if (!L.release(it)) return;
    nav.busy = { i };
    nav.pads.forEach(p => p.setAttribute('aria-disabled','true')); nav.pads[i].classList.add('launching');
    syncNav(); $('#launch-hint').textContent = `Opening the ${NAV[i][0]} launcher…`;
  }
  function watchLaunch(){
    const b = nav.busy; if (!b) return;
    const L = nav.L, it = L.items[b.i], view = nav.view, name = NAV[b.i][0];
    syncNav();
    if (b.cancelled || b.landed){ if (L.ready(it)) finishLaunch(b); return; }
    const phase = L.where(it), p = it.pearl;
    const hint = ['revealing','receding','opening'].includes(phase) ? `Opening the ${name} launcher…` : phase==='releasing' ? `${name}: draining the stasis chamber…` : phase==='launched' ? `${name}: pearl in flight…` : phase==='launching' ? `Launching ${name}…` : `${name}: dropping onto the slime launcher…`;
    if ($('#launch-hint').textContent!==hint) $('#launch-hint').textContent = hint;
    // The pearl lands once its whole sprite has left the viewport.
    const q = view.screenOf(p);
    if (phase === 'launched' && (p.gone || q.x+q.r < 0 || q.y+q.r < 0 || q.x-q.r > innerWidth || q.y-q.r > innerHeight)){
      b.landed = true; p.visible = false;
      $('#launch-hint').textContent = `Teleported to ${name}.`;
      cancelWarp(); cancelWarp = terrainScreen();
      navigate(b.i);
    }
  }
  function finishLaunch(b){
    if (nav.busy !== b) return;
    if (!nav.L.restock(nav.L.items[b.i])){ b.cancelled = true; return; }
    nav.busy = null; syncNav();
    nav.pads.forEach(p => { p.removeAttribute('aria-disabled'); p.classList.remove('launching'); }); $('#launch-hint').textContent = launchHint;
  }
  // The old between-dimensions screen: dark dirt and "Downloading terrain", held for half a second.
  function terrainScreen(){
    const s = $('#terrain'); s.style.backgroundImage = `url("${R.dirtTexture()}")`; s.hidden = false;
    const t = setTimeout(() => { s.hidden = true; }, 500);
    return () => { clearTimeout(t); s.hidden = true; };
  }


  nav.L.world.run(4);
  buildNav();
  const resize = new ResizeObserver(() => {
    if (navScale(nav.L) !== nav.view.B) buildNav();
  });
  resize.observe(host);
  let frame, last = performance.now(), visible = true;
  const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
  visibility.observe(host);
  function draw(now){
    frame = requestAnimationFrame(draw);
    if (!nav.busy && (!visible || motion.matches)) { last = now; return; }
    last = Math.max(last, now - 500);
    while (now - last >= 100){
      last += 100;
      if (nav.busy){
        nav.L.world.tick();
        nav.view.lastTick = last;
        watchLaunch();
        if (disposed) return;
      }
    }
    nav.view.draw(now);
  }
  frame = requestAnimationFrame(draw);
  addEventListener('hashchange', markNav);
  addEventListener('popstate', markNav);
  return {
    markNav,
    cancel(){
      if (nav.busy) nav.busy.cancelled = true;
      cancelWarp();
    },
    destroy(){
      disposed = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      visibility.disconnect();
      removeEventListener('hashchange', markNav);
      removeEventListener('popstate', markNav);
      cancelWarp();
    }
  };
}

class RedstoneNav extends HTMLElement {
  static observedAttributes = ['current','label'];
  constructor(){
    super();
    this.attachShadow({mode:'open'});
    this.observer = new MutationObserver(() => this.mount());
  }
  connectedCallback(){
    this.observer.observe(this, {childList:true, subtree:true, characterData:true, attributes:true,
      attributeFilter:['href','target','rel','download','title','aria-label','referrerpolicy','hreflang']});
    this.mount();
  }
  disconnectedCallback(){
    this.observer.disconnect();
    this.controller?.destroy();
    this.controller = null;
    this.shadowRoot.replaceChildren();
  }
  mount(){
    this.controller?.destroy();
    const links = [...this.querySelectorAll('a[href]')];
    this.shadowRoot.replaceChildren();
    this.controller = null;
    if (!links.length) return;
    this.shadowRoot.append(template.content.cloneNode(true));
    this.controller = mountNav(this, links);
    this.attributeChangedCallback();
  }
  attributeChangedCallback(){
    if (!this.controller) return;
    this.shadowRoot.querySelector('nav').setAttribute('aria-label', this.getAttribute('label') || 'Main');
    this.controller.markNav();
  }
  cancel(){ this.controller?.cancel(); }
}

class RedstoneSwitch extends HTMLElement {
  static observedAttributes = ['checked','disabled','label'];
  constructor(){
    super();
    const root = this.attachShadow({mode:'open'});
    root.innerHTML = `<style>
      :host{ display:inline-block; vertical-align:middle }
      button{ display:block; background:none; border:0; padding:0; cursor:pointer }
      button:disabled{ opacity:.55; cursor:default }
      button:focus-visible, button:enabled:hover{ outline:2px solid var(--redstone-accent,currentColor) }
      canvas{ display:block; image-rendering:pixelated }
    </style><button type="button" role="switch"></button>`;
    this.button = root.querySelector('button');
    this.scene = window.Logic.leverLamp();
    this.view = R.makeView(this.button, this.scene, {B:24,T:17,register:false});
    this.button.addEventListener('click', () => {
      if (this.disabled) return;
      this.checked = !this.checked;
      this.dispatchEvent(new Event('change', {bubbles:true, composed:true}));
    });
    this.render();
  }
  get checked(){ return this.hasAttribute('checked'); }
  set checked(value){ this.toggleAttribute('checked', !!value); }
  get disabled(){ return this.hasAttribute('disabled'); }
  set disabled(value){ this.toggleAttribute('disabled', !!value); }
  attributeChangedCallback(){ this.render(); }
  connectedCallback(){ this.render(); }
  render(){
    this.scene.io.lever.on = this.checked;
    this.scene.world.run(4);
    this.button.disabled = this.disabled;
    this.button.setAttribute('aria-label', this.getAttribute('label') || 'Power');
    this.button.setAttribute('aria-checked', String(this.scene.io.lamp.lit));
    this.view.draw(performance.now());
  }
}

for (const [name, element] of [['redstone-nav',RedstoneNav], ['redstone-switch',RedstoneSwitch]]){
  if (!customElements.get(name)) customElements.define(name, element);
}
})();
