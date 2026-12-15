// Mechanical controls own their worlds. Only tick a world while an input is in flight.
// Canvas and HTML share the same fractional tick, including after a manual step.
(() => {
const R = window.RSR, motion = matchMedia('(prefers-reduced-motion: reduce)');
const styles = `
  :host{ display:block; min-width:0 }
  [hidden]{ display:none!important }
  button{ font:inherit; color:inherit; background:none; cursor:pointer; border:1px solid currentColor; padding:.4em .75em }
  button:disabled{ opacity:.45; cursor:default }
  button:focus-visible{ outline:2px dashed currentColor; outline-offset:3px }
  .stage{ width:100%!important; height:auto!important; margin:auto }
  canvas{ display:block; width:100%!important; height:auto!important; image-rendering:pixelated; pointer-events:none }
  .machine{ background-color:#232125; background-image:linear-gradient(#ffffff09 1px,transparent 1px),linear-gradient(90deg,#ffffff09 1px,transparent 1px); background-size:18px 18px; color:#fff6df; padding:1rem }
  .bar{ display:flex; align-items:center; justify-content:space-between; gap:.6rem; font:13px/1.4 ui-monospace,monospace }
  .bar button{ min-width:44px; min-height:40px; font-size:18px }
  .bar button:enabled:hover{ background:#ffffff20 }
`;
function view(root, scene, box, options={}){
  const stage = root.querySelector('.stage');
  stage.replaceChildren();
  return R.makeView(stage, {world:scene.world,box}, {B:48,T:12,register:false,...options});
}

class Mechanism extends HTMLElement {
  get paused(){ return this.hasAttribute('paused'); }
  set paused(value){ this.toggleAttribute('paused', !!value); }
  get busy(){ return !!this.running; }
  connectedCallback(){ this.schedule(); }
  disconnectedCallback(){ cancelAnimationFrame(this.frame); this.frame = null; }
  attributeChangedCallback(name){
    if (name==='paused'){
      cancelAnimationFrame(this.frame);
      this.frame = null;
      this.schedule();
    }
  }
  start(){
    this.ticks = 0;
    this.running = true;
    this.render(1);
    this.schedule();
  }
  schedule(){
    if (!this.running || this.paused || !this.isConnected || this.frame != null) return;
    if (motion.matches){
      while (this.running && !this.paused && this.isConnected) this.step();
      return;
    }
    let last = performance.now();
    const draw = now => {
      this.frame = null;
      if (!this.done && now-last >= 100){
        last = now;
        this.advance();
      }
      const fraction = Math.min(1, Math.max(0, (now-last)/100));
      this.render(fraction);
      if (this.done && !this.view.anim) this.finish();
      else this.frame = requestAnimationFrame(draw);
    };
    this.frame = requestAnimationFrame(draw);
  }
  advance(){
    if (this.done) return;
    this.scene.world.tick();
    this.ticks++;
    this.done = this.atRest();
    if (!this.done && this.ticks >= 64) throw Error('Redstone mechanism failed to dock');
  }
  step(){
    if (!this.running) return;
    this.advance();
    this.render(1);
    if (this.done) this.finish();
  }
  paint(fraction){
    const now = performance.now();
    this.view.lastTick = now - 100*fraction;
    this.view.draw(now);
  }
  finish(){
    this.running = this.done = false;
    this.commit();
  }
}

class Carousel extends Mechanism {
  static observedAttributes = ['paused','label'];
  constructor(){
    super();
    const root = this.attachShadow({mode:'open',slotAssignment:'manual'});
    root.innerHTML = `<style>${styles}
      .viewport{ display:grid; overflow:hidden }
      .slide{ grid-area:1/1; min-width:0; align-self:center }
      .stage{ max-width:480px; margin:1rem auto }
      .status{ text-align:center; font-size:12px; color:#e6decf }
    </style><div role="region" aria-roledescription="carousel">
      <div class="viewport"><div class="slide"><slot></slot></div><div class="slide" hidden inert><slot></slot></div></div>
      <div class="machine">
        <div class="stage" aria-hidden="true"></div>
        <div class="bar"><button type="button" aria-label="Previous slide">←</button>
          <div class="status"><div aria-live="polite"></div><output aria-live="off"></output></div>
          <button type="button" aria-label="Next slide">→</button>
        </div>
      </div>
    </div>`;
    this.slides = [...root.querySelectorAll('.slide')];
    this.buttons = [...root.querySelectorAll('button')];
    this.buttons[0].onclick = () => this.previous();
    this.buttons[1].onclick = () => this.next();
    this.observer = new MutationObserver(() => this.reset());
    this.ticks = 0;
    this.index = 0;
  }
  connectedCallback(){
    this.observer.observe(this,{childList:true});
    this.reset();
  }
  disconnectedCallback(){ super.disconnectedCallback(); this.observer.disconnect(); }
  attributeChangedCallback(name){
    super.attributeChangedCallback(name);
    this.shadowRoot.querySelector('[role]').setAttribute('aria-label',this.getAttribute('label') || 'Slides');
  }
  reset(){
    cancelAnimationFrame(this.frame);
    this.frame = null;
    this.running = this.done = false;
    this.scene = buildShuttle();
    this.scene.world.run(5);
    this.view = view(this.shadowRoot,this.scene,[-1,8,-1,0,0,1],{T:16});
    this.index = Math.max(0,Math.min(this.index,this.children.length-1));
    this.ticks = 0;
    this.attributeChangedCallback('label');
    this.show();
  }
  show(){
    const [current,incoming] = this.slides;
    incoming.hidden = true;
    incoming.firstChild.assign();
    current.firstChild.assign(...(this.children.length ? [this.children[this.index]] : []));
    current.style.transform = '';
    current.inert = false;
    this.shadowRoot.querySelector('[aria-live=polite]').textContent = this.children.length ? `Slide ${this.index+1} / ${this.children.length}` : 'No slides';
    this.render(1);
  }
  next(){ this.move(1); }
  previous(){ this.move(-1); }
  move(direction){
    const n = this.children.length;
    if (!this.isConnected || this.busy || n < 2) return;
    this.target = (this.index + direction + n) % n;
    this.direction = direction;
    this.slides[0].inert = true;
    this.slides[1].firstChild.assign(this.children[this.target]);
    this.slides[1].hidden = false;
    this.scene.lever.on = !this.scene.lever.on;
    this.start();
  }
  atRest(){ return this.scene.docked(this.scene.lever.on ? 4 : 0) && !this.scene.world.ev.length; }
  render(fraction){
    this.paint(fraction);
    const g = this.scene;
    // The midpoint of the two moving observers drives the HTML track.
    const pos = b => b.x - (b.mv?.t===g.world.t-1 ? window.RS.D[b.mv.d][0]*(1-fraction) : 0);
    const x = (pos(g.left)+pos(g.right)-3)/2;
    if (this.busy){
      const travel = (g.lever.on ? x : 4-x)/4;
      this.slides.forEach((slide,i) => slide.style.transform = `translateX(${100*this.direction*(i-travel)}%)`);
    }
    for (const b of this.buttons){
      b.disabled = this.children.length<2;
      b.setAttribute('aria-disabled',String(b.disabled || this.busy));
    }
    const state = g.east.ext ? 'East piston' : g.west.ext ? 'West piston' : g.docked(0) ? 'West dock' : g.docked(4) ? 'East dock' : 'In transit';
    this.shadowRoot.querySelector('output').textContent = `${state} · ${this.ticks}t`;
  }
  commit(){
    this.index = this.target;
    this.show();
    this.dispatchEvent(new Event('change',{bubbles:true,composed:true}));
  }
}

class Panel extends Mechanism {
  static observedAttributes = ['paused','open','label','cutaway'];
  constructor(){
    super();
    const root = this.attachShadow({mode:'open'});
    root.innerHTML = `<style>${styles}
      button{ width:100%; padding:.8em 1em; text-align:left; border:0; background:#242227; color:#fff6df }
      button::after{ float:right; content:'+' }
      button[aria-expanded=true]::after{ content:'−' }
      .stage{ background:#19171e }
      .wall{ display:grid; background:#19171e; color:#fff6df }
      .stage,.content{ grid-area:1/1; min-width:0 }
      .stage{ align-self:start; margin:0 }
      .content{ position:relative; align-self:center; margin:0 6.25%; padding:.65em; overflow-wrap:anywhere }
      :host([cutaway]) .content{ grid-area:auto; margin:0 }
      :host([cutaway]) .stage{ grid-area:auto }
      .content:not([hidden]){ background:#19171e }
      output{ display:block; padding:.6rem; background:#242227; color:#fbeabf; font:12px/1.5 monospace }
    </style><button type="button" aria-controls="content"></button>
    <div class="wall"><div class="stage" aria-hidden="true"></div>
    <div id="content" class="content" hidden><slot></slot></div></div>
    <output aria-live="off"></output>`;
    this.button = root.querySelector('button');
    this.content = root.querySelector('.content');
    this.button.onclick = () => { if (!this.busy) this.open = !this.open; };
    this.ticks = 0;
    this.scene = buildPlaque(14,1,{trigger:'lever'});
    this.scene.world.run(4);
    this.rebuild();
  }
  get open(){ return this.hasAttribute('open'); }
  set open(value){ this.toggleAttribute('open',!!value); }
  connectedCallback(){
    this.button.textContent = this.getAttribute('label') || 'Details';
    if (!this.busy && this.scene.lever.on !== this.open){
      this.scene.lever.on = this.open;
      this.scene.world.run(16);
    }
    this.render(1);
    super.connectedCallback();
  }
  attributeChangedCallback(name){
    super.attributeChangedCallback(name);
    if (name==='label') this.button.textContent = this.getAttribute('label') || 'Details';
    if (name==='cutaway') this.rebuild();
    if (name==='open' && this.isConnected && !this.busy) this.drive();
  }
  rebuild(){
    const g = this.scene, cut = this.hasAttribute('cutaway');
    this.view = view(this.shadowRoot,g,[-1,g.W,g.F-3,g.F,cut?-1:1,cut?4:2],{
      T:cut?10:5, skip:b=>b.plaque || (cut && b.t==='wallb'),
      tint:b=>Math.max(0,g.F-b.y)*.13
    });
    this.render(1);
  }
  drive(){
    if (this.scene.lever.on===this.open) return;
    if (this.contains(document.activeElement)) this.button.focus();
    this.scene.lever.on = this.open;
    this.start();
  }
  clear(){
    const {world,W,F} = this.scene;
    for (let x=0;x<W;x++) for (let y=F-2;y<=F;y++) for (const z of [1,2])
      if (world.get(x,y,z)) return false;
    return true;
  }
  atRest(){
    const g = this.scene;
    return !g.world.ev.length && (g.lever.on ? this.clear() : g.bricks.every(b=>b.y===g.F));
  }
  render(fraction){
    this.paint(fraction);
    const g = this.scene, expanded = !this.busy && this.clear();
    this.content.hidden = !expanded;
    this.button.setAttribute('aria-expanded',String(expanded));
    this.button.setAttribute('aria-disabled',String(this.busy));
    const output = this.shadowRoot.querySelector('output');
    output.hidden = !this.hasAttribute('cutaway');
    const feeds = g.world.floor.map((link,i) => 'P'+(i+1)+' '+(g.world.strong.get(window.RS.K(...link.feed)) ? 'on' : 'off'));
    output.textContent = [...feeds, (this.ticks||0)+'t'].join(' · ');
  }
  commit(){
    this.render(1);
    if (this.open !== this.scene.lever.on) this.drive();
    else this.dispatchEvent(new Event('toggle',{bubbles:true,composed:true}));
  }
}

class Progress extends HTMLElement {
  static observedAttributes = ['value','max','label'];
  constructor(){
    super();
    const root = this.attachShadow({mode:'open'});
    root.innerHTML = `<style>${styles}</style><div role="progressbar"><div class="stage"></div></div>`;
    this.scene = window.Scenes.status(0);
    this.view = view(root,this.scene,this.scene.box,{T:34});
  }
  connectedCallback(){ this.render(); }
  attributeChangedCallback(){ this.render(); }
  get max(){ const n = Number(this.getAttribute('max')); return Number.isFinite(n) && n>0 ? n : 100; }
  set max(n){ this.setAttribute('max',n); }
  get value(){ return Math.max(0,Math.min(this.max,Number(this.getAttribute('value')) || 0)); }
  set value(n){ this.setAttribute('value',n); }
  get signal(){ return this.scene.comp.out || 0; }
  render(){
    const bar = this.shadowRoot.querySelector('[role]');
    bar.setAttribute('aria-label',this.getAttribute('label') || 'Progress');
    bar.setAttribute('aria-valuemax',this.max);
    bar.setAttribute('aria-valuenow',this.value);
    this.scene.world.get(0,0,0).fill = Math.round(15*this.value/this.max);
    this.scene.world.run(3);
    this.view.draw(performance.now());
  }
}

for (const [name, element] of [['redstone-panel',Panel],['redstone-carousel',Carousel],['redstone-progress',Progress]]){
  if (!customElements.get(name)) customElements.define(name,element);
}
})();
