// node tests/test_pocket_cockpit_pose.mjs <staged Azure public>
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
const base=resolve(process.argv[2]);
const load=(name)=>import(pathToFileURL(join(base,name)));
const THREE=await load('vendor/three.module.js');
const {createPoseInterpolator}=await load('vtx-env/pose-interpolation.js');
const {createPocketCockpit}=await load('pocket-cockpit-pose.mjs');
const {createPocketMotion}=await load('pocket-motion.mjs');
const {slerp}=await load('vtx-env/pose-interpolation.js');
const view=readFileSync(join(base,'app.js'),'utf8');
assert.match(view,/const cabin=shownCabin\?\?truth.body_poses.cabin/);
assert.match(view,/if\(shownCabin\)cockpitPose.draw\(model,shownCabin,drawFlightView\)/);
assert.match(view,/const snapPose = .*latestTruthReceivedMs>650.*last.run_id !== v.run_id/);
assert.match(readFileSync(join(base,'index.html'),'utf8'),/app.js\?v=20261228-motion-r03b/);
const model=new THREE.Group(), pose=createPocketCockpit(THREE);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const packet=(t,x,angle=0)=>{
  const cabin={position:[x,0,2],quaternion_wxyz:[Math.cos(angle/2),0,0,Math.sin(angle/2)]};
  return {phantom:{},t_s:t,body_poses:{cabin,airframe:cabin}};
};
function sample(raw,present,overrides={}) {
  return pose.sample({mode:'cockpit',exactPhantom:true,live:true,raw,sampleAgeMs:20,present,...overrides});
}
const interp=createPoseInterpolator();
const a=packet(0,100), b=packet(.3,124,Math.PI/2);
const original=JSON.stringify(b);
interp.receive(a,0);
interp.receive(b,300);
const mid=()=>interp.present(300+interp.intervalMs/2);
for (const test of [{live:false},{mode:'chase'},{mode:'free'},{mode:'orbit'},
                    {exactPhantom:false},{sampleAgeMs:651},{sampleAgeMs:-1},
                    {sampleAgeMs:NaN},{raw:null},{raw:{...b,phantom:null}}]) {
  assert.equal(sample(b,()=>assert.fail('read pose out of scope'),test),null);
}
for(const frame of [null,b,{}, {...mid(),t_s:-1}, {...mid(),body_poses:{cabin:{position:[0,0,2],quaternion_wxyz:[1,0,0,0]}}},
                    {...mid(),body_poses:{cabin:{position:[1,0,2],quaternion_wxyz:[0,NaN,0,0]}}}]) {
  assert.equal(sample(b,()=>frame),null);
}
// The displayed cabin frame and cockpit eye stay rigidly aligned through rotation.
const shown=sample(b,mid);
near(shown.position[0],112);
near(shown.quaternion_wxyz[0],Math.cos(Math.PI/8));
const cabinPoint=new THREE.Vector3(124,1,2);
model.position.set(10,2,5);
model.rotation.z=.1;
const originalModel=model.matrix.clone().compose(model.position,model.quaternion,model.scale);
const local=cabinPoint.clone().applyMatrix4(originalModel.clone().invert());
const render=()=>{
  model.updateMatrixWorld(true);
  near(model.localToWorld(local.clone()).distanceTo(new THREE.Vector3(112+Math.SQRT1_2,Math.SQRT1_2,2)),0);
  return 42;
};
assert.equal(pose.draw(model,shown,render),42);
assert.throws(()=>pose.draw(model,shown,()=>{throw Error('draw interrupted')}),/draw interrupted/);
assert.ok(model.matrix.equals(originalModel));
assert.equal(JSON.stringify(b),original);
interp.receive(packet(.6,148),600,{snap:true});
assert.equal(sample(packet(.6,148),()=>interp.present(620)),null);
const jump=packet(.9,260);
interp.receive(jump,900);
assert.equal(sample(jump,()=>interp.present(920)),null);

// Simulate a constant-speed pass. Compare inter-frame translation and rotation
// of the raw packet, staged cockpit and staged chase at identical times.
function testCadence(interval,frames) {
  const p=createPocketMotion(slerp), views=[[],[],[]];
  let raw, received;
  const lag=[];
  for(let i=0;i<=frames;i++){
    const now=i*1000/30;
    if(i%interval===0){
      raw=packet(now/1000,80*now/1000,.12*now/1000);
      received=now;p.receive(raw,now);
    }
    const present=()=>p.present(now);
    const cabin=sample(raw,present,{sampleAgeMs:now-received})??raw.body_poses.cabin;
    const outside=pose.exterior({mode:'chase',live:true,model,raw,exactPhantom:true,sampleAgeMs:now-received,present});
    const x=raw.body_poses.cabin.position[0];
    const shownX=cabin.position[0];
    if(i>=frames/2){
      const expected=80*now/1000;
      lag.push((expected-shownX)/80*1000);
      views[0].push(x);views[1].push(shownX);views[2].push(outside?.position[0]??x);
      near(views[1].at(-1),views[2].at(-1));
      const yaw=2*Math.atan2(cabin.quaternion_wxyz[3],cabin.quaternion_wxyz[0]);
      assert.ok(Math.abs(yaw-shownX/80*.12)<.00001);
    }
  }
  const stats=views.map(values=>{
    const steps=values.slice(1).map((x,i)=>x-values[i]);
    return {held:steps.filter(x=>Math.abs(x)<1e-6).length,maxMetres:+Math.max(...steps).toFixed(3)};
  });
  assert.ok(stats[0].held>0 && stats[1].held===0 && stats[1].maxMetres<2.68);
  assert.deepEqual(stats[1],stats[2]);
  console.log({gapMs:Math.round(interval*1000/30),frames:frames/2,raw:stats[0],cockpit:stats[1],chase:stats[2],steadyLagMs:Math.round(Math.max(...lag))});
}
for(const n of [6,9,12])testCadence(n,720);
// Irregular delivery must converge to a measured pose, never extrapolate.
const uneven=createPoseInterpolator();
let lastX=0, received=0;
for(const gap of [0,230,370,280,310,215,400,250]){
  received+=gap;
  const target=packet(received/1000,received*.08);
  uneven.receive(target,received);
  for(const dt of [0,33,66,99,132,165,198]){
    const frame=sample(target,()=>uneven.present(received+dt),{sampleAgeMs:dt});
    const x=(frame??target.body_poses.cabin).position[0];
    assert.ok(x>=lastX-1e-8 && x<=target.body_poses.cabin.position[0]+1e-8);
    lastX=x;
  }
  assert.equal(uneven.present(received+500),target);
}

console.log('PASS camera alignment, reset, gaps, rotation, instrumentation isolation and cadence');

// Live chase and free must share both translation and attitude. A yaw in
// place used to return a zero translation, leaving a full packet-sized step.
const exteriorTrack=createPocketMotion(slerp);
const turn=packet(.3,100,Math.PI/2);
exteriorTrack.receive(a,0);
exteriorTrack.receive(turn,300);
for(const mode of ['chase','free']){
  const params={mode,model,raw:turn,exactPhantom:true,live:true,sampleAgeMs:150,
    present:()=>exteriorTrack.present(450)};
  const active=pose.exterior(params);
  near(active.quaternion_wxyz[0],Math.cos(Math.PI/8));
  const target=new THREE.Vector3(100,1,2.94);
  pose.chaseTarget(target,[100,1,2]);
  near(target.distanceTo(new THREE.Vector3(100+Math.SQRT1_2,Math.SQRT1_2,2.94)),0);
  const source=new THREE.Vector3(100,1,2).applyMatrix4(originalModel.clone().invert());
  assert.throws(()=>pose.draw(model,active,()=>{
    const actual=model.localToWorld(source.clone());
    near(actual.distanceTo(target.clone().sub(new THREE.Vector3(0,0,.94))),0);
    throw Error('interrupted');
  }),/interrupted/);
  assert.ok(model.matrix.equals(originalModel));
  for (const change of [{live:false},{exactPhantom:false},{sampleAgeMs:651},
      {mode:'orbit'},{model:{visible:false}},{raw:packet(.2,100)}]) {
    assert.equal(pose.exterior({...params,...change}),null);
  }
}
assert.match(view,/freeCam.update\(exactPhantom\?frameDt:0.08\)/);
assert.match(view,/pocketMotion.receive\(v.rendering_truth/);
assert.match(view,/cockpitPose.draw\(model,shownExterior,drawFlightView\)/);
assert.match(view,/renderer.setPixelRatio\(ratio\)/);
console.log('PASS staged chase and free yaw, CG framing, guarded draw and restore');

const {buildPocketForest}=await load('pocket-forest.mjs');
const forest=new THREE.Group(), geometry=new THREE.BoxGeometry(), material=new THREE.MeshBasicMaterial();
let disposed=0;
function plant(parent,g,m,rows) {
  const trees=new THREE.InstancedMesh(g,m,rows.length);
  rows.forEach(([x,y,z],i)=>trees.setMatrixAt(i,new THREE.Matrix4().makeTranslation(x,y,z)));
  trees.computeBoundingSphere();
  trees.addEventListener('dispose',()=>disposed++);
  parent.add(trees);
  return trees;
}
const positions=[[0,0,-10],[10,5,-3],[0,0,20],[2400,0,0],[-2800,-500,50],[0,2450,0]];
buildPocketForest(THREE,plant,{environment:'vaderland-33-meridian'},forest,geometry,material,positions);
const cells=forest.children[0].children;
assert.equal(cells.length,4);
assert.equal(cells.reduce((a,m)=>a+m.count,0),positions.length);
const cam=new THREE.PerspectiveCamera(72,1.6,.1,8000);
const frustum=new THREE.Frustum();
for(let yaw=0;yaw<360;yaw+=10){
  cam.rotation.y=yaw*Math.PI/180;
  cam.updateMatrixWorld();
  frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  for(const cell of cells){
    if(frustum.intersectsObject(cell))continue;
    const transform=new THREE.Matrix4();
    for(let i=0;i<cell.count;i++){
      cell.getMatrixAt(i,transform);
      assert.equal(frustum.intersectsBox(new THREE.Box3().setFromObject(new THREE.Mesh(geometry,material)).applyMatrix4(transform)),false);
    }
  }
}
geometry.dispose();
assert.equal(disposed,cells.length);
console.log('PASS forest frustum sweep, instance counts and disposal');
