'use strict';
const assert = require('node:assert/strict');
const {K} = require('../src/engine');
const textures = require('../src/textures');

// Intern the drawing commands, not the live texture functions. This retains
// sub-pixel rectangles and the original nearest-neighbour 16 px artwork.
function table(values = []) {
  const index = new Map();
  return {values, add(value) {
    const key = JSON.stringify(value);
    if (!index.has(key)) index.set(key, values.push(value) - 1);
    return index.get(key);
  }};
}

function atlas() {
  const palette = table(), sprites = table([[]]), styles = table([[]]);
  const cache = new Map(), dark = {};
  function art(key, draw) {
    if (cache.has(key)) return cache.get(key);
    const commands = [];
    let turns = 0;
    draw((x, y, width, height, color) => {
      // All rotations in the art library are quarter turns about (8,8).
      for (let i = 0; i < turns; i++) [x,y,width,height] = [8-y-height,x,height,width];
      commands.push(2*x, 2*y, 2*width, 2*height, palette.add(color));
    }, {
      translate(x,y) { assert(x === y && Math.abs(x) === 8); },
      rotate(radians) {
        const n = radians / (Math.PI/2);
        assert(Number.isInteger(n));
        turns = (turns + n + 4) % 4;
      }
    });
    const id = sprites.add(commands);
    cache.set(key, id);
    return id;
  }
  const {cubeArt,flatArt,FLAT,dirtTexture} = textures(art,
    {floor:'#e2dccd',line:'#d6cfbe'}, block => block.powered);
  const night = textures(art, {floor:'#2a2930',line:'#313038'});
  function material(w, b, frontTint, cutTint) {
    if (b.t === 'obsidian') b = {...b, powered:w.strong.get(K(b.x,b.y,b.z)) > 0};
    const flat = FLAT.has(b.t);
    const top = flat ? flatArt(b) : cubeArt(b,'top');
    const face = flat ? 0 : cubeArt(b,'front');
    assert(top && (flat || face), 'Missing sprite for '+b.t);
    if (b.t === 'ground' && !dark[top]) {
      dark[top] = night.cubeArt(b,'top');
      dark[face] = night.cubeArt(b,'front');
    }
    const effect = b.t === 'lever' ? (b.on ? 1 : -1)
      : b.t === 'lamp' && b.lit ? 2 : b.t === 'torch' && b.lit ? 3
      : b.t === 'head' ? 4 : 0;
    return styles.add([top,face,effect,frontTint,cutTint]);
  }
  return {material, finish() {
    return {dirt:dirtTexture(), colors:palette.values, sprites:sprites.values, styles:styles.values, dark};
  }};
}

module.exports = {atlas};
