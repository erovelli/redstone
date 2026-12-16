import {clips} from 'verified:animations';
import {Player} from './player.mjs';
import {view} from './paint.mjs';
import {interpolate} from './sample.mjs';
import styles from './controls.css';
import carouselStyles from './carousel.css';
import panelStyles from './panel.css';

const shuttle = clips['redstone-carousel'], wall = clips['redstone-panel'];

export class Carousel extends Player {
  static observedAttributes = ['paused','label','cutaway'];
  constructor(){
    super();
    const root = this.attachShadow({mode:'open',slotAssignment:'manual'});
    root.innerHTML = `<style>${styles}${carouselStyles}</style><div role="region" aria-roledescription="carousel">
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
    this.index = 0;
  }
  connectedCallback(){
    this.observer.observe(this,{childList:true});
    this.reset();
  }
  disconnectedCallback(){ super.disconnectedCallback(); this.observer.disconnect(); }
  attributeChangedCallback(name){
    super.attributeChangedCallback(name);
    if (name==='cutaway' && this.clip) { this.rebuild(); this.render(); }
    this.shadowRoot.querySelector('[role]').setAttribute('aria-label',this.getAttribute('label') || 'Slides');
  }
  rebuild(){
    this.view = view(this.shadowRoot.querySelector('.stage'),shuttle,this.cutaway,48,this.cutaway ? 32 : 16);
  }
  reset(){
    this.east = false;
    this.resetClock(shuttle.actions[0]);
    this.rebuild();
    this.index = Math.max(0,Math.min(this.index,this.children.length-1));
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
    this.render();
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
    // The two physical strokes alternate, independently of slide direction.
    this.play(shuttle.actions[+this.east]);
  }
  render(){
    this.view.draw(this.clip,this.frame);
    if (this.busy) {
      const travel = interpolate(this.clip.travel,this.frame);
      this.slides.forEach((slide,i) => slide.style.transform = `translateX(${100*this.direction*(i-travel)}%)`);
    }
    for (const b of this.buttons) {
      b.disabled = this.children.length<2;
      b.setAttribute('aria-disabled',String(b.disabled || this.busy));
    }
    const state = ['In transit','East piston','West piston','West dock','East dock'][this.labels[0]];
    this.shadowRoot.querySelector('output').textContent = `${state} · ${this.ticks}t`;
  }
  commit(){
    this.east = !this.east;
    this.index = this.target;
    this.show();
    this.emit('change');
  }
}

export class Panel extends Player {
  static observedAttributes = ['paused','open','label','cutaway'];
  constructor(){
    super();
    const root = this.attachShadow({mode:'open'});
    root.innerHTML = `<style>${styles}${panelStyles}</style><button type="button" aria-controls="content"></button>
    <div class="wall"><div class="stage" aria-hidden="true"></div>
    <div id="content" class="content" hidden><slot></slot></div></div>
    <output aria-live="off"></output>`;
    this.button = root.querySelector('button');
    this.content = root.querySelector('.content');
    this.button.onclick = () => { if (!this.busy) this.open = !this.open; };
  }
  get open(){ return this.hasAttribute('open'); }
  set open(value){ this.toggleAttribute('open',!!value); }
  connectedCallback(){
    this.button.textContent = this.getAttribute('label') || 'Details';
    if (!this.busy) {
      this.expanded = this.open;
      this.resetClock(wall.actions[+this.open]);
    }
    this.rebuild();
    super.connectedCallback();
  }
  attributeChangedCallback(name){
    super.attributeChangedCallback(name);
    if (name==='label') this.button.textContent = this.getAttribute('label') || 'Details';
    if (!this.clip || !this.isConnected) return;
    if (name==='cutaway') this.rebuild();
    if (name==='open' && !this.busy) this.drive();
  }
  rebuild(){
    this.view = view(this.shadowRoot.querySelector('.stage'),wall,this.cutaway,48,this.cutaway ? 25 : 5);
    this.render();
  }
  drive(){
    if (this.expanded===this.open) return;
    if (this.contains(document.activeElement)) this.button.focus();
    this.play(wall.actions[+this.expanded]);
  }
  render(){
    this.view.draw(this.clip,this.frame);
    const visible = !this.busy && this.expanded;
    this.content.hidden = !visible;
    this.button.setAttribute('aria-expanded',String(visible));
    this.button.setAttribute('aria-disabled',String(this.busy));
    const feeds = this.labels.map((lit,i)=>['Face','Lower','Upper'][i]+' '+(lit?'on':'off'));
    this.inspect(feeds.join(' · '));
  }
  commit(){
    this.expanded = !this.expanded;
    // An opposite request during a stroke starts at the verified boundary.
    if (this.open !== this.expanded) this.drive();
    else { this.render(); this.emit('toggle'); }
  }
}
