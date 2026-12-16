import {frameAt,readout} from './sample.mjs';

export const motion = matchMedia('(prefers-reduced-motion: reduce)');

// One clock drives the canvas, slotted HTML, readouts and completion events.
// Only active controls request frames. A paused player retains its exact time.
export class Player extends HTMLElement {
  time = 0;
  running = false;
  get paused(){ return this.hasAttribute('paused'); }
  set paused(value){ this.toggleAttribute('paused',!!value); }
  get cutaway(){ return this.hasAttribute('cutaway'); }
  set cutaway(value){ this.toggleAttribute('cutaway',!!value); }
  get busy(){ return this.running; }
  get ticks(){ return Math.floor(this.time); }
  get frame(){ return frameAt(this.time); }
  get labels(){ return readout(this.clip,this.frame); }
  connectedCallback(){ this.schedule(); }
  disconnectedCallback(){ this.unschedule(); }
  attributeChangedCallback(name){
    if (name==='paused') {
      this.unschedule();
      this.schedule();
    }
  }
  unschedule(){
    if (this.requestId!=null) cancelAnimationFrame(this.requestId);
    this.requestId = null;
  }
  resetClock(clip){
    this.unschedule();
    this.clip = clip;
    this.time = 0;
    this.running = false;
  }
  play(clip){
    this.resetClock(clip);
    this.running = true;
    if (this.paused || !(motion.matches || this.instant)) this.render();
    this.schedule();
  }
  schedule(){
    if (!this.running || this.paused || !this.isConnected || this.requestId!=null) return;
    if (motion.matches || this.instant) {
      this.seek(this.clip.ticks);
      return;
    }
    let last = performance.now();
    const draw = now => {
      this.requestId = null;
      if (!this.running || this.paused || !this.isConnected) return;
      const dt = Math.max(0,Math.min(500,now-last));
      last = now;
      this.seek(motion.matches ? this.clip.ticks : this.time+dt/100);
      if (this.running && !this.paused && this.isConnected && this.requestId==null)
        this.requestId = requestAnimationFrame(draw);
    };
    this.requestId = requestAnimationFrame(draw);
  }
  step(){
    if (!this.running) return;
    this.unschedule();
    this.seek(this.ticks+1);
    this.schedule();
  }
  seek(time){
    this.time = Math.min(this.clip.ticks,time);
    if (this.time<this.clip.ticks) {
      this.render();
      return;
    }
    this.running = false;
    this.commit();
  }
  inspect(detail){
    const out = this.shadowRoot.querySelector('output');
    out.hidden = !this.cutaway;
    if (this.cutaway) out.textContent = detail+' · '+this.ticks+'t';
  }
  emit(type){
    this.dispatchEvent(new Event(type,{bubbles:true,composed:true}));
  }
}
