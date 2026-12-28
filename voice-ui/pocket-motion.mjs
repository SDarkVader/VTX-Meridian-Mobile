// Short history of measured Phantom poses. The playout clock runs in simulation
// time (converted to ms at the selected speed), independently of render FPS.
const valid = p => Array.isArray(p?.position) && p.position.length===3 &&
  p.position.every(Number.isFinite) && Array.isArray(p.quaternion_wxyz) &&
  p.quaternion_wxyz.length===4 && p.quaternion_wxyz.every(Number.isFinite) &&
  Math.abs(Math.hypot(...p.quaternion_wxyz)-1)<.001;
const jumped = (a,b) => a && b && Math.hypot(...a.position.map((v,i)=>v-b.position[i]))>60;

export function createPocketMotion(slerp) {
  const keys=['airframe','cabin'];
  let samples=[], offsets=[], cursor, clock, offset, rate, tail=0;
  function clear() { samples=[]; offsets=[]; cursor=clock=offset=rate=undefined; tail=0; }

  // Follow the average delivery boundary with a bounded rate correction.
  // Spend at most 1.5 nominal frames of remaining motion easing into a late
  // packet. A 600 ms outage ends the ease before the 650 ms stale cutoff.
  function advance(now) {
    if (now<=clock) return;
    const elapsed=now-clock;
    const latest=samples.at(-1).time;
    const delta=now-offset-cursor-elapsed;
    const correction=Math.max(-elapsed*.15,Math.min(elapsed*.15,delta));
    const step=elapsed+correction, left=latest-cursor;
    if(tail>0 && left-step<tail && now-samples.at(-1).at<600) {
      const coast=step-Math.max(0,left-tail);
      cursor=latest-Math.min(left,tail)*Math.exp(-coast/tail);
    } else cursor=Math.min(latest,cursor+step);
    clock=now;
    while(samples.length>1 && samples[1].time<=cursor) samples.shift();
  }

  function receive(raw,now,{snap=false,speed=1}={}) {
    if (!raw?.phantom || !Number.isFinite(raw.t_s) || !Number.isFinite(now) ||
        !Number.isFinite(speed) || speed<=0) return clear();
    const bodies=raw.body_poses;
    const next={stamp:raw.t_s,time:raw.t_s*1000/speed,at:now};
    for (const key of keys) if(valid(bodies?.[key])) next[key]=bodies[key];
    if (!next.airframe && !next.cabin) return clear();
    const prev=samples.at(-1);
    if (!prev || snap || rate!==speed || now<prev.at || now-prev.at>650 ||
        next.time<prev.time || next.time-prev.time>650 ||
        keys.some(k=>jumped(prev[k],next[k]) || !!prev[k]!==!!next[k])) {
      clear();
      samples.push(next);
      rate=speed;
      clock=now;
      cursor=next.time;
      offset=now-cursor;
      return;
    }
    if (next.time===prev.time) return;
    advance(now);
    offsets.push(now-prev.time);
    if (offsets.length>8) offsets.shift();
    // Wall clock minus the PREVIOUS sample's time includes one measured
    // interval and transport jitter. Keep R10's 400 ms target delay limit.
    const mean=offsets.reduce((a,b)=>a+b,0)/offsets.length;
    offset=Math.min(now-next.time+400,mean);
    tail=Math.min(50,Math.max(0,Math.max(...offsets)-mean));
    samples.push(next);
    if(samples.length>32) samples.shift();
    cursor=Math.max(samples[0].time,cursor);
  }

  function present(now) {
    const last=samples.at(-1);
    if(!last || !Number.isFinite(now) || now<last.at || now-last.at>650) return null;
    advance(now);
    if(samples.length<2) return null; // measured pose reached, never extrapolate
    const [a,b]=samples, alpha=(cursor-a.time)/(b.time-a.time);
    const body_poses={};
    for(const key of keys) if(a[key] && b[key]) {
      const p=a[key],q=b[key];
      body_poses[key]={
        position:p.position.map((v,i)=>v+(q.position[i]-v)*alpha),
        quaternion_wxyz:slerp(p.quaternion_wxyz,q.quaternion_wxyz,alpha)
      };
    }
    return {t_s:last.stamp,body_poses,presentation:{interpolated:true,alpha,
      behindLatestMs:last.time-cursor,ageMs:now-last.at+last.time-cursor}};
  }
  return {receive,present,clear};
}

// The approved low tier renders below CSS resolution. Try 1:1 only after
// two seconds on budget. A struggling device falls back for this flight.
// Observe drawn frames, never RAF callbacks skipped by the 30 Hz gate.
export function createFlightResolution(low,deviceRatio) {
  const base=Math.min(low,deviceRatio), full=Math.min(1,deviceRatio);
  let id, last, frames=0, slow=0, ratio=base, backedOff=false;
  function resetWindow() { frames=slow=0; }
  return (run,now)=>{
    if(!run || run!==id) {
      id=run; last=now; ratio=base; backedOff=false; resetWindow();
      return ratio;
    }
    const dt=now-last;
    last=now;
    if(backedOff || full<=base) return ratio;
    if(dt<=0 || dt>650) { resetWindow(); return ratio; }
    if(dt>1000/24) slow++; // halfway between two and three 60 Hz refreshes
    if(++frames >= (ratio===base ? 60 : 30)) {
      if(ratio===base && slow<=3) ratio=full;
      else if(ratio===full && slow>=6) { ratio=base; backedOff=true; }
      resetWindow();
    }
    return ratio;
  };
}
