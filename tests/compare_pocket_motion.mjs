// Usage: node tests/compare_pocket_motion.mjs <staged R02> <staged R03> [5 ms pose JSON]
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
const [oldDir,newDir,trace]=process.argv.slice(2);
const load=(base,name)=>import(pathToFileURL(resolve(base,name)));
const T=await load(newDir,'vendor/three.module.js');
const {createPoseInterpolator}=await load(oldDir,'vtx-env/pose-interpolation.js');
const {slerp}=await load(newDir,'vtx-env/pose-interpolation.js');
const {createPocketMotion}=await load(newDir,'pocket-motion.mjs');
const {pocketExteriorOffset,withPocketExteriorOffset}=await load(oldDir,'pocket-exterior-pose.mjs');
const {createPocketCockpit:before}=await load(oldDir,'pocket-cockpit-pose.mjs');
const {createPocketCockpit:after}=await load(newDir,'pocket-cockpit-pose.mjs');

function pass(ms) {
  const body={position:[.08*ms,0,0],quaternion_wxyz:[Math.cos(ms*.0001),0,0,Math.sin(ms*.0001)]};
  return {t_s:ms/1000,phantom:{},body_poses:{airframe:body,cabin:body}};
}

function measure(version,mode,gaps,samples) {
  const track=version===2?createPoseInterpolator():createPocketMotion(slerp);
  const pose=(version===2?before:after)(T), model=new T.Group();
  let next=0,index=0,raw,at,prev,maxM=0,maxDeg=0,held=0,angleHeld=0;
  const delays=[];
  for(let i=0;i<=(samples?1260:1800);i++){
    const now=i*1000/30;
    while(now>=next) {
      at=next;
      raw=samples?samples[at/5]:pass(at);
      track.receive(raw,at);
      next+=gaps[index++%gaps.length];
    }
    const args={mode,model,raw,live:true,exactPhantom:true,sampleAgeMs:now-at,present:()=>track.present(now)};
    const read=()=>{
      const body=raw.body_poses[mode==='cockpit'?'cabin':'airframe'];
      const p=model.localToWorld(new T.Vector3().fromArray(body.position));
      const [w,x,y,z]=body.quaternion_wxyz;
      const q=model.quaternion.clone().multiply(new T.Quaternion(x,y,z,w)).normalize();
      return {p,q};
    };
    const state=mode==='cockpit'?pose.draw(model,pose.sample(args),read):
      version===2?withPocketExteriorOffset(model,pocketExteriorOffset(args),read):
      pose.draw(model,pose.exterior(args),read);
    if(i>(samples?900:30)){
      const metres=state.p.distanceTo(prev.p),deg=state.q.angleTo(prev.q)*180/Math.PI;
      maxM=Math.max(maxM,metres);
      maxDeg=Math.max(maxDeg,deg);
      if(metres<1e-6) held++;
      if(deg<1e-5) angleHeld++;
      if(!samples) delays.push(now-state.p.x/.08);
    }
    prev=state;
  }
  delays.sort((a,b)=>a-b);
  const round=x=>+x.toFixed(3);
  return {held,angleHeld,maxM:round(maxM),maxDeg:round(maxDeg),
    ...(samples?{}:{medianMs:round(delays[885]),p95Ms:round(delays[1681])})};
}

const road=trace?JSON.parse(readFileSync(trace,'utf8')):null;
if(road) assert.equal(road.length,8401);
for(const [label,gaps] of [['variable',[230,370,280,310,215,400,250]],['steady',[300]]]){
  for(const samples of (road?[null,road]:[null])){
    for (const version of [2,3]){
      const result={};
      for (const mode of ['cockpit','chase','free']) result[mode]=measure(version,mode,gaps,samples);
      assert.deepEqual(result.free,result.chase);
      if(!samples&&version===3) {
        assert.equal(result.chase.held,0);
        assert.equal(result.chase.angleHeld,0);
        assert.ok(result.chase.maxDeg<.45 && result.chase.maxM<3.07);
      }
      console.log(JSON.stringify({label,fixture:samples?'road':'pass',version,...result}));
    }
  }
}
