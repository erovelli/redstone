import {RedstoneNav} from './nav.mjs';
import {RedstoneSwitch,Progress} from './signals.mjs';
import {Panel,Carousel} from './mechanical.mjs';

for (const [tag,component] of Object.entries({
  'redstone-nav':RedstoneNav,
  'redstone-switch':RedstoneSwitch,
  'redstone-progress':Progress,
  'redstone-panel':Panel,
  'redstone-carousel':Carousel
})) {
  if (!customElements.get(tag)) customElements.define(tag,component);
}
