// Times in the recordings are 50 ms frames. Public step() counts 100 ms
// redstone ticks, with frame zero reserved for the idle pose.
export const frameAt = ticks => Math.max(0, 2*ticks-1);

export function sample(clip,time) {
  const poses = [];
  for (let i=0; i<clip.still.length; i+=4) poses.push(clip.still.slice(i,i+4));
  for (const [origins,track] of clip.tracks) {
    if (track[0]>time) continue;
    let i=0;
    while (track[i+5]<=time) i+=5;
    if (!track[i+1]) continue;
    const pose = track.slice(i+1,i+5);
    // Delta encoding omits identical poses. Interpolate only across the
    // final 50 ms before a change, never across an intervening wait.
    const fraction = time+1-track[i+5];
    if (fraction>0 && track[i+6]) {
      for (let j=1;j<=3;j++) pose[j] += fraction*(track[i+6+j]-pose[j]);
    }
    for (const x of origins) poses.push([pose[0],x+pose[1],pose[2],pose[3]]);
  }
  return poses.sort((a,b)=>a[2]-b[2] || a[3]-b[3]);
}

export function readout(clip,time) {
  let row = clip.hud[0];
  for (const frame of clip.hud) {
    if (frame[0]>time) break;
    row = frame;
  }
  return row.slice(1);
}

export function interpolate(data,time,stride=1,offset=0) {
  const i = Math.floor(time)*stride+offset, a = data[i];
  return a+((data[i+stride]??a)-a)*(time%1);
}
