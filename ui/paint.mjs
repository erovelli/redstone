import {atlas} from 'verified:animations';
import {sample} from './sample.mjs';

const cache = [];
function sprite(id) {
  if (cache[id]) return cache[id];
  const tile = document.createElement('canvas');
  tile.width = tile.height = 16;
  const ctx = tile.getContext('2d'), data = atlas.sprites[id];
  for (let i=0;i<data.length;i+=5) {
    ctx.fillStyle = atlas.colors[data[i+4]];
    ctx.fillRect(data[i],data[i+1],data[i+2],data[i+3]);
  }
  return cache[id] = tile;
}
export const dirt = () => sprite(atlas.dirt).toDataURL();

export function view(stage, data, cut, B, T, cols) {
  const [x0,x1,y0,y1,z0,z1] = cut ? data.cut : data.box;
  const W = (cols || x1-x0+1)*B, H = (z1-z0+1)*B + (y1-y0+1)*T;
  const canvas = document.createElement('canvas'), dpr = Math.min(2,devicePixelRatio||1);
  canvas.width = Math.round(W*dpr);
  canvas.height = Math.round(H*dpr);
  canvas.style.width = W+'px';
  canvas.style.height = H+'px';
  stage.replaceChildren(canvas);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr,dpr);
  ctx.imageSmoothingEnabled = false;
  const front = (x,y,z) => ({x:(x-x0)*B,y:(z1-z)*B+(y+1-y0)*T});
  let dark;
  function image(id) {
    const alternate = atlas.dark[id];
    if (!alternate) return sprite(id);
    dark ??= getComputedStyle(document.documentElement).getPropertyValue('--floor').trim()==='#2a2930';
    return sprite(dark ? alternate : id);
  }
  function rect(color,x,y,w,h) {
    ctx.fillStyle = color;
    ctx.fillRect(x,y,w,h);
  }
  function clear() {
    dark = undefined;
    ctx.clearRect(0,0,W,H);
  }
  function paint(poses,offset=0) {
    for (const [style,X,Y,Z] of poses) {
      const [top,face,effect,normalTint,cutTint] = atlas.styles[style];
      const tint = cut ? cutTint : normalTint;
      if (tint<0) continue;
      const {x,y} = front(X+offset,Y,Z);
      const base = face ? y-T : y+B-T;
      if (effect===2) rect('rgba(255,210,100,.28)',x-B*.25,base-B*.25,B*1.5,B*1.5+T);
      if (face) {
        // Preserve the inspector's pixel alignment at fractional scales.
        ctx.save();
        ctx.transform(B/16,0,0,T/16,x,base);
        ctx.drawImage(image(top),0,0);
        ctx.restore();
        ctx.drawImage(image(face),x,y,B,B);
        if (effect!==4) rect('rgba(255,255,255,.1)',x,base,B,T);
      } else ctx.drawImage(image(top),x,base,B,T);
      if (effect===1 || effect===-1) {
        const bx=x+B/2, by=base+T/2, s=B/16;
        for (let i=0;i<5;i++) rect('#b58b52',bx+effect*i*s*1.1-s,by-i*s*2.4-s*2,s*2,s*2.6);
        rect('#4a3219',bx+effect*5*s*1.1-s*1.5,by-14*s,s*3,s*3);
      } else if (effect===3) rect('rgba(255,90,40,.25)',x,base,B,T);
      if (tint) rect('rgba(8,6,14,'+tint+')',x,base,B,face ? B+T : T);
    }
  }
  function draw(clip,time) {
    clear();
    paint(sample(clip,time));
  }
  return {canvas,ctx,W,H,B,T,front,draw,clear,paint};
}
