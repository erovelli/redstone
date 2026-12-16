import {clips} from 'verified:animations';
import {Player,motion} from './player.mjs';
import {view,dirt} from './paint.mjs';
import {interpolate,sample} from './sample.mjs';
import styles from './nav.css';

const launcher = clips['redstone-nav'], shot = launcher.action;
const idle = sample(shot,0), divider = [];
for (let i=0; i<launcher.seam.length; i+=4) divider.push(launcher.seam.slice(i,i+4));
const hint = 'Press a button to launch and teleport.';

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
const template = document.createElement('template');
template.innerHTML = `<style>${styles}</style>
<nav><div class="scroll"><div id="launch-stage"></div></div>
<p class="launch-hint" part="hint" id="launch-hint" aria-live="polite">Press a button to launch and teleport.</p></nav>
<output hidden part="readout"></output>
<canvas id="pearl-sky" aria-hidden="true"></canvas>
<div id="terrain" hidden aria-hidden="true"><p>Downloading terrain</p></div>`;

function drawPearl(ctx, sx, sy, VB, sc){
  const rr = VB*.2*sc;
  ctx.save(); ctx.shadowColor = 'rgba(80,220,190,.7)'; ctx.shadowBlur = VB*.3*sc;
  ctx.fillStyle = '#0d4f47'; ctx.beginPath(); ctx.arc(sx, sy-rr, rr, 0, 7); ctx.fill(); ctx.restore();
  ctx.fillStyle = '#1fa38f'; ctx.beginPath(); ctx.arc(sx, sy-rr, rr*.68, 0, 7); ctx.fill();
  ctx.fillStyle = '#062420'; ctx.beginPath(); ctx.arc(sx, sy-rr, rr*.3, 0, 7); ctx.fill();
  ctx.fillStyle = '#b8fff0'; ctx.fillRect(sx-rr*.55, sy-rr*1.6, rr*.35, rr*.35);
}

// The note particle's color for a pitch 0..24, as the game computes it.
const noteColor = pitch => { const p = pitch/24, c = o => Math.round(255*Math.max(0, Math.sin((p+o)*Math.PI*2)*.65+.35)); return `rgb(${c(0)},${c(1/3)},${c(2/3)})`; };
// A pixel-art eighth note (5x7 pixels), centred on (x,y).
function drawNote(ctx, x, y, size, color, alpha){
  const u = size/7, px = [[3,0],[4,0],[3,1],[4,1],[3,2],[3,3],[3,4],[1,4],[2,4],[0,5],[1,5],[2,5],[3,5],[0,6],[1,6],[2,6]];
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(0,0,0,.45)'; for (const [a,b] of px) ctx.fillRect(Math.round(x+(a-2.5)*u+u*.6), Math.round(y+(b-3.5)*u+u*.6), Math.ceil(u), Math.ceil(u));
  ctx.fillStyle = color; for (const [a,b] of px) ctx.fillRect(Math.round(x+(a-2.5)*u), Math.round(y+(b-3.5)*u), Math.ceil(u), Math.ceil(u));
  ctx.restore();
}
// The bubbles and reflections are decorative. The pearl itself only follows
// sampled coordinates and the button follows the recorded input.
function chamber(v,xc,time,z,visible,on){
  const {ctx,B:VB} = v, tsec = time/20;
  const {x,y} = v.front(xc,1,0);
  for (let k=0;k<6;k++){ const ph = (tsec*.9 + k/6) % 1, bx = x + VB*(.18 + ((k*37)%60)/100), by = y + VB*(1-ph), sz = Math.max(1.5, VB/16*(k%2 ? 1.5 : 1));
    ctx.fillStyle = `rgba(210,235,255,${.8*(1-ph*.6)})`; ctx.fillRect(Math.round(bx), Math.round(by), sz, sz); }
  if (!visible) drawPearl(ctx,x+VB/2,y+VB*(1-z),VB,1.18);
  // water: front and top faces, translucent, with moving light streaks
  ctx.fillStyle = 'rgba(52,104,214,.48)'; ctx.fillRect(x, y, VB, VB);
  ctx.fillStyle = 'rgba(90,140,235,.55)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x+VB, y); ctx.lineTo(x+VB, y-v.T); ctx.lineTo(x, y-v.T); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(180,210,255,.4)';
  for (let k=0;k<3;k++){ const w1 = y + VB*((k/3 + tsec*.15) % 1), w2 = y + VB*((k/3 + .17 + tsec*.15) % 1);
    ctx.fillRect(x+VB*.1, Math.round(w1), VB*.35, Math.max(1, VB/24)); ctx.fillRect(x+VB*.55, Math.round(w2), VB*.3, Math.max(1, VB/24)); }
  // The HTML pad mirrors the stone button behind the wall.
  const bf = v.front(xc, 1, 2), bw = VB*6/16, bh = VB*4/16, d = on ? VB/32 : VB/12;
  const bx = bf.x + (VB-bw)/2, by = bf.y + (VB-bh)/2;
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(bx+d, by+d, bw, bh);
  ctx.fillStyle = on ? '#7f7f7f' : '#9c9c9c'; ctx.fillRect(bx, by, bw, bh);
  ctx.fillStyle = on ? '#6a6a6a' : '#b8b8b8'; ctx.fillRect(bx, by, bw, Math.max(1, VB/32));
}

export class RedstoneNav extends Player {
  static observedAttributes = ['current','label','paused','cutaway'];
  constructor(){
    super();
    this.attachShadow({mode:'open'});
    this.observer = new MutationObserver(()=>this.mount());
    this.mark = this.mark.bind(this);
    this.resize = new ResizeObserver(()=>{
      if (this.pads?.length && this.scale!==this.view.B) this.rebuild();
    });
  }
  connectedCallback(){
    this.observer.observe(this, {childList:true,subtree:true,characterData:true,attributes:true,
      attributeFilter:['href','target','rel','download','title','aria-label','referrerpolicy','hreflang']});
    this.resize.observe(this);
    addEventListener('hashchange',this.mark);
    addEventListener('popstate',this.mark);
    this.mount();
  }
  disconnectedCallback(){
    this.observer.disconnect();
    this.resize.disconnect();
    removeEventListener('hashchange',this.mark);
    removeEventListener('popstate',this.mark);
    this.cancel();
    this.shadowRoot.replaceChildren();
    this.pads = [];
  }
  mount(){
    this.cancel();
    this.links = [...this.querySelectorAll('a[href]')];
    const root = this.shadowRoot;
    root.replaceChildren();
    this.pads = [];
    if (!this.links.length) return;
    root.append(template.content.cloneNode(true));
    this.stage = root.querySelector('#launch-stage');
    this.hint = root.querySelector('#launch-hint');
    this.sky = root.querySelector('#pearl-sky');
    this.terrain = root.querySelector('#terrain');
    this.rebuild();
    this.attributeChangedCallback('label');
  }
  attributeChangedCallback(name){
    if (!this.pads?.length) return;
    super.attributeChangedCallback(name);
    if (name==='cutaway') this.rebuild();
    if (name==='current') this.mark();
    if (name==='label') this.shadowRoot.querySelector('nav').setAttribute('aria-label',this.getAttribute('label') || 'Main');
  }
  get cols(){ return this.links.length*6-1; }
  get scale(){ return Math.max(11,Math.min(48,Math.floor(this.clientWidth/this.cols))); }
  rebuild(){
    const focused = this.pads.indexOf(this.shadowRoot.activeElement);
    const stage = this.stage, B = this.scale, T = Math.max(2,Math.round(B*(this.cutaway ? .46 : .14)));
    const v = this.view = view(stage,launcher,this.cutaway,B,T,this.cols);
    stage.style.width = v.W+'px';
    stage.style.setProperty('--closed',v.front(0,1,-1).y+'px');
    stage.style.setProperty('--open',v.H+'px');
    stage.style.setProperty('--b',B+'px');
    this.pads = this.links.map((link,i)=>{
      const c = v.front(i*6,1,3), a = document.createElement('a');
      for (const attr of ['href','target','rel','download','referrerpolicy','hreflang','title']) {
        if (link.hasAttribute(attr)) a.setAttribute(attr,link.getAttribute(attr));
      }
      a.className = 'pad';
      Object.assign(a.style,{left:c.x+'px',top:c.y+'px',width:5*B+'px',height:4*B+'px'});
      const span = document.createElement('span');
      span.textContent = link.textContent.trim() || link.getAttribute('aria-label') || link.href;
      a.append(span);
      a.addEventListener('click',event=>{
        if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey ||
            a.hasAttribute('download') || a.target && a.target!=='_self') return;
        event.preventDefault();
        if (this.busy) return;
        this.active = i;
        this.sounded = 0;
        this.play(shot);
      });
      stage.appendChild(a);
      return a;
    });
    this.render();
    this.mark();
    if (focused>=0) this.pads[focused]?.focus({preventScroll:true});
  }
  mark(){
    const current = this.getAttribute('current');
    this.pads.forEach((pad,i)=>{
      const selected = current===null ? this.links[i].href===location.href : current===pad.getAttribute('href');
      if (selected) pad.setAttribute('aria-current','page');
      else pad.removeAttribute('aria-current');
    });
  }
  cancel(){
    this.resetClock(shot);
    clearTimeout(this.timer);
    if (this.terrain) this.terrain.hidden = true;
    if (this.pads?.length) this.render();
  }
  commit(){
    const index = this.active, link = this.links[index];
    this.render();
    if (!motion.matches) {
      const terrain = this.terrain;
      terrain.style.backgroundImage = 'url("'+dirt()+'")';
      terrain.hidden = false;
      clearTimeout(this.timer);
      this.timer = setTimeout(()=>{ terrain.hidden = true; },500);
    }
    // The clip ends at the observed collision, regardless of camera size.
    const proceed = this.dispatchEvent(new CustomEvent('redstone-navigate',{
      bubbles:true,composed:true,cancelable:true,detail:{href:link.getAttribute('href'),index,link}
    }));
    if (proceed && this.isConnected && this.contains(link)) link.click();
  }
  render(){
    const v = this.view, t = this.busy ? this.frame : 0;
    const [phase,down,out,up,pressed] = this.labels;
    const y = interpolate(shot.path,t,2), z = interpolate(shot.path,t,2,1);
    const stasis = interpolate(shot.stasis,t);
    const visible = y>.5, sky = this.sky;
    this.stage.classList.toggle('open',this.busy);
    v.clear();
    for (const [i,pad] of this.pads.entries()) {
      const active = this.busy && this.active===i;
      if (this.busy) pad.setAttribute('aria-disabled','true');
      else pad.removeAttribute('aria-disabled');
      pad.classList.toggle('launching',active);
      v.paint(active ? sample(shot,t) : idle,6*i);
      if (i<this.pads.length-1) v.paint(divider,6*i);
      chamber(v,i*6+2,t,active ? z : stasis,active && visible,active && pressed);
    }
    this.inspect([this.busy?phase:'In stasis',down?'Shutter down':'Shutter up',
      out?'Striker out':'Striker home',up?'Pad up':'Pad down'].join(' · '));
    if (!this.busy) {
      this.hint.textContent = hint;
      if (sky.width) sky.width = sky.height = 0;
      return;
    }
    const name = this.pads[this.active].textContent;
    const message = {
      arming:'Waiting for the pearl to clear the water…',
      opening:'Opening the '+name+' launcher…',
      launching:'Launching '+name+'…',
      launched:name+' pearl in flight…'
    }[phase];
    if (message!==this.hint.textContent) this.hint.textContent = message;
    this.overlay(t,visible,y,z);
  }
  overlay(time,visible,y,z){
    const {sky,view:v,active} = this, {B,T} = v, dpr = Math.min(2,devicePixelRatio||1);
    const pitches = launcher.pitches[active%launcher.pitches.length];
    // No viewport buffer is needed while the launch is arming.
    if (!visible && time<shot.cues[0][0]) return;
    const width = Math.round(innerWidth*dpr), height = Math.round(innerHeight*dpr);
    if (sky.width!==width || sky.height!==height) {
      sky.width = width;
      sky.height = height;
      sky.style.width = innerWidth+'px';
      sky.style.height = innerHeight+'px';
    }
    const ctx = sky.getContext('2d');
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,innerWidth,innerHeight);
    const r = v.canvas.getBoundingClientRect(), origin = v.front(active*6,-1,-1);
    const sx = r.left+origin.x, sy = r.top+origin.y;
    for (const [i,[at,x,depth,height]] of shot.cues.entries()) {
      if (time<at) break;
      if (this.sounded<=i) {
        if (!this.hasAttribute('muted')) noteBlock(pitches[i]);
        this.sounded = i+1;
      }
      const age = (time-at)/14;
      if (age<1) drawNote(ctx,sx+(x+.5)*B,sy+depth*T-(height+1+age*.8)*B,B*.42,noteColor(pitches[i]),1-age);
    }
    if (visible) drawPearl(ctx,sx+2.5*B,sy+y*T-z*B,B,1);
  }
}
