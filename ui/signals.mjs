import {clips} from 'verified:animations';
import {Player} from './player.mjs';
import {view} from './paint.mjs';
import styles from './controls.css';
import switchStyles from './switch.css';

const power = clips['redstone-switch'], meter = clips['redstone-progress'];

// Form controls commit synchronously unless an author requests manual steps.
class Signal extends Player {
  instant = true;
  connectedCallback(){
    this.request = this.current = this.target;
    this.resetClock(this.rest());
    this.render();
  }
  attributeChangedCallback(name){
    if (!this.isConnected || !this.clip) return;
    super.attributeChangedCallback(name);
    if (this.target!==this.request) {
      this.request = this.target;
      if (this.current!==this.target) return this.play(this.transition());
      this.resetClock(this.rest());
    }
    this.render();
  }
  commit(){
    this.current = this.request;
    this.render();
  }
}

export class RedstoneSwitch extends Signal {
  static observedAttributes = ['checked','disabled','label','cutaway','paused'];
  constructor(){
    super();
    const root = this.attachShadow({mode:'open'});
    root.innerHTML = `<style>${switchStyles}</style><button type="button" role="switch"></button><output hidden part="readout"></output>`;
    this.button = root.querySelector('button');
    this.view = view(this.button,power,false,24,17);
    this.button.addEventListener('click', () => {
      if (this.disabled || this.busy) return;
      this.userRequest = !this.checked;
      this.checked = this.userRequest;
    });
  }
  get checked(){ return this.hasAttribute('checked'); }
  set checked(value){ this.toggleAttribute('checked', !!value); }
  get disabled(){ return this.hasAttribute('disabled'); }
  set disabled(value){ this.toggleAttribute('disabled', !!value); }
  get target(){ return this.checked; }
  rest(){ return power.actions[+this.checked]; }
  transition(){ return power.actions[+!this.checked]; }
  render(){
    const [lit,...dust] = this.labels;
    this.inspect('Dust '+dust.join(' → ')+' · Lamp '+(lit?'on':'off'));
    this.button.disabled = this.disabled;
    this.button.setAttribute('aria-disabled',String(this.disabled || this.busy));
    this.button.setAttribute('aria-label',this.getAttribute('label') || 'Power');
    this.button.setAttribute('aria-checked',String(!!lit));
    this.view.draw(this.clip,this.frame);
    if (this.userRequest!==this.checked) this.userRequest = undefined;
    else if (!this.busy) {
      this.userRequest = undefined;
      this.emit('change');
    }
  }
}

export class Progress extends Signal {
  static observedAttributes = ['value','max','label','cutaway','paused'];
  constructor(){
    super();
    const root = this.attachShadow({mode:'open'});
    root.innerHTML = `<style>${styles}</style><div role="progressbar"><div class="stage"></div></div><output hidden part="readout"></output>`;
    this.view = view(root.querySelector('.stage'),meter,false,48,34);
  }
  get target(){ return Math.round(this.value/this.max*15); }
  rest(){ return meter; }
  transition(){ return meter; }
  get max(){ const n = Number(this.getAttribute('max')); return Number.isFinite(n) && n>0 ? n : 100; }
  set max(n){ this.setAttribute('max',n); }
  get value(){ return Math.max(0,Math.min(this.max,Number(this.getAttribute('value')) || 0)); }
  set value(n){ this.setAttribute('value',n); }
  get signal(){ return this.busy && this.frame>=meter.delay ? this.request : this.current??0; }
  render(){
    const bar = this.shadowRoot.querySelector('[role]');
    bar.setAttribute('aria-label',this.getAttribute('label') || 'Progress');
    bar.setAttribute('aria-valuemax',this.max);
    bar.setAttribute('aria-valuenow',this.value);
    const level = this.busy && !this.frame ? this.current : this.request;
    this.inspect('Barrel '+meter.items[level]+' / 1728 · Signal '+this.signal+' / 15');
    this.view.draw(meter,this.signal);
  }
}
