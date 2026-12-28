import test from 'node:test';
import assert from 'node:assert/strict';
import {createFlightResolution,createPocketMotion} from '../voice-ui/pocket-motion.mjs';

// The CI checkout excludes the pinned simulator. Verify exact linear motion
// here, then use the staged suite to exercise real R10 SLERP and Three.js.
const motion=()=>createPocketMotion(a=>a);
const pose=x=>({position:[x,0,0],quaternion_wxyz:[1,0,0,0]});
function packet(ms,x=.08*ms) {
  return {phantom:{},t_s:ms/1000,body_poses:{airframe:pose(x),cabin:pose(x+1)}};
}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} differs from ${b}`);

test('the entire 60 second run, including late tails, advances monotonically',()=>{
  const gaps=[230,370,280,310,215,400,250];
  const track=motion(), delays=[];
  let at=0, n=0, prev=0, target, worst=0, held=0;
  for(let i=0;i<=1800;i++){
    const now=i*1000/30;
    while(now>=at) {
      target=packet(at);
      track.receive(target,at);
      at+=gaps[n++%gaps.length];
    }
    const frame=track.present(now)??target;
    const x=frame.body_poses.airframe.position[0];
    close(frame.body_poses.cabin.position[0]-x,1);
    assert.ok(x>=prev-1e-8 && x<=target.body_poses.airframe.position[0]+1e-8);
    if(i>30){
      if(x-prev<.000001) held++;
      worst=Math.max(worst,x-prev);
      delays.push(now-x/.08);
    }
    prev=x;
  }
  const median=delays.sort((a,b)=>a-b)[Math.floor(delays.length/2)];
  assert.equal(held,0);
  assert.ok(worst<3.07 && median<330);
  console.log({intervals:delays.length,held,worst,median});
});

test('a duplicate cannot rewind or refresh a sample and a gap starts clean',()=>{
  const track=motion();
  track.receive(packet(0),0);
  track.receive(packet(300),300);
  const original=packet(300);
  track.receive(original,420);
  close(track.present(450).body_poses.airframe.position[0],12);
  assert.equal(track.present(605),null);
  assert.equal(track.present(951),null);
  track.receive(packet(1000),1000);
  assert.equal(track.present(1050),null);
  assert.deepEqual(original,packet(300));
});

test('speed changes, run resets, pause, teleports, missing frames and reversal',()=>{
  for(const [raw,now,options] of [[packet(600),600,{snap:true}],[packet(600),600,{speed:.1}],
     [packet(600,85),600],[packet(200),500],[undefined,600],[packet(600),250],
     [packet(600),600,{speed:0}],[packet(600),600,{speed:NaN}]]){
    const track=motion();
    track.receive(packet(0),0);track.receive(packet(300),300);
    assert.ok(track.present(366));
    track.receive(raw,now,options);
    assert.equal(track.present(now+25),null);
  }
  const track=motion();
  track.receive(packet(0),0,{speed:.02});
  track.receive(packet(6),300,{speed:.02});
  close(track.present(450).body_poses.airframe.position[0],.24);
  track.clear();
  assert.equal(track.present(459),null);
});

test('render resolution needs sustained cadence and backs off without oscillating',()=>{
  const get=createFlightResolution(.8,2.625);
  let t=0;
  function feed(run,count,dt) {
    let ratio;
    for(let i=0;i<count;i++)ratio=get(run,t+=dt);
    return ratio;
  }
  assert.equal(feed(null,80,33),.8);
  assert.equal(feed('a',90,50),.8);
  assert.equal(feed('b',60,33),.8);
  assert.equal(feed('b',1,33),1);
  assert.equal(feed('b',30,50),.8);
  assert.equal(feed('b',300,33),.8);
  assert.equal(feed('c',61,33),1);
  assert.equal(feed(null,1,33),.8);
});

import {forestPatches,buildPocketForest} from '../voice-ui/pocket-forest.mjs';

test('forest partition retains every instance including repeats and negative coordinates',()=>{
  const row=[1,2,3,4,5,6,'#ffeeff'];
  const data=[row,[-1,1],[-2000,0],[2000,0],[1,2000],row];
  const cells=[...forestPatches(data,2000)];
  assert.deepEqual(cells,[[row,row],[data[1],data[2]],[data[3]],[data[4]]]);
  const original=(...args)=>args;
  for(const environment of ['airport','sandbox']) {
    assert.deepEqual(buildPocketForest({},original,{environment},1,2,3,data),[1,2,3,data]);
  }
});
