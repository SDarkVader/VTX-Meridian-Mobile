import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {pocketExteriorOffset,withPocketExteriorOffset} from '../voice-ui/pocket-exterior-pose.mjs';

import {pocketRpm} from '../voice-ui/pocket-rpm.mjs';

// Manual A10-D climb, sensor frame at t=11.695 s. Do not substitute rotor data.
assert.equal(pocketRpm({fan_rpm:[4180.7,4185.8,4618.5,4624.6],rotor_rpm:[0]},true),
  'FAN RPM 4181/4186/4619/4625');
assert.equal(pocketRpm({fan_rpm:[0,null,NaN,1]},true),'FAN RPM 0/—/—/1');
assert.equal(pocketRpm({fan_rpm:[1,2]},true),'FAN RPM —');
assert.equal(pocketRpm({rotor_rpm:[1240]},true),'FAN RPM —');
assert.equal(pocketRpm({rotor_rpm:[1240.6]},false),'1241 RPM');

const stage=readFileSync(new URL('../scripts/stage-azure-voice-view.mjs',import.meta.url),'utf8');
const start=stage.indexOf('  const anchors=[')+'  const anchors='.length;
const end=stage.indexOf('\n  ];',start)+4;
const anchors=vm.runInNewContext(stage.slice(start,end));
const hold=anchors.find(x=>x[0]==='  const optimisticFields=new Set();')[1];
const reset=anchors.find(x=>x[0].includes('engaged=false;'))[1];
const receipt=anchors.find(x=>x[0].includes('accepted=response;'))[1];
const repaint=anchors.find(x=>x[0].startsWith('if(value!=null&&document.activeElement'));
const label={value:'.42'},range={value:.42,dataset:{liveField:'roll'},parentElement:{querySelector:()=>label}};
const v={run_id:'original',observation:{t_s:10}};
const c=vm.createContext({window:{addEventListener(){}},pocket:true,v,input:range,value:0,document:{activeElement:null},performance:{now:()=>100},engaged:true,engagedRun:'original',accepted:null,rejected:false,setAdvanced(){},response:{accepted:true,apply_t_s:20},ticket:{patch:{roll:.42}}});
const evaluate=src=>vm.runInContext(src,c);
evaluate(hold);
evaluate("pocketRangeDrags.set(3,input);");
evaluate(repaint[1]);assert.equal(range.value,.42);
evaluate('pocketRangeDrags.delete(3);');
evaluate(receipt.slice(0,receipt.lastIndexOf('}')));
evaluate(repaint[1]);assert.equal(range.value,.42);
v.observation.t_s=20;c.value=.2;evaluate(repaint[1]);assert.equal(range.value,.2);
evaluate("pocketRangeDrags.set(3,input);pocketRangeReceipts.set('roll',{run:'original',applyAt:40,until:1000});");
evaluate(reset);v.run_id='next';c.value=0;evaluate(repaint[1]);assert.equal(range.value,0);
assert.equal(evaluate('pocketRangeDrags.size+pocketRangeReceipts.size'),0);
evaluate("pocketRangeReceipts.set('roll',{run:'next',applyAt:40,until:100});");
c.value=.6;evaluate(repaint[1]);assert.equal(range.value,.6);

// The switch can confirm an Engine start while a Roll edit is still queued or in flight.
const loop=anchors.find(([key])=>key.startsWith('if(!dirty&&!pending)for(const input'))[1];
const power={...range,dataset:{liveField:'engine'},value:0};
c.el={querySelectorAll:()=>[range,power]};
const render=()=>evaluate(loop+'const value=1;'+repaint[1]+'}');
for(const pending of [false,true]){
  c.pending=pending;c.dirty=!pending;
  evaluate("optimisticFields.clear();optimisticFields.add('roll');");
  power.value=0;
  render();
  assert.equal(power.value,1);
  assert.equal(range.value,.6);
  evaluate("optimisticFields.add('engine');");
  power.value=.35;
  render();
  assert.equal(power.value,.35);
}

const position={x:0,y:0,z:0,set(x,y,z){Object.assign(this,{x,y,z});}};
const model={visible:true,position};
const pose=(x,y,z)=>({body_poses:{airframe:{position:[x,y,z]}}});
const raw=pose(3,2,3100);
const opts={model,raw,exactPhantom:true,live:true,sampleAgeMs:200,present:()=>pose(2,1.5,3099.25)};
const delta=pocketExteriorOffset({...opts,mode:'chase'});
assert.deepEqual(delta,[-1,-.5,-.75]);
assert.deepEqual(pocketExteriorOffset({...opts,mode:'free'}),delta);
for(const mode of ['cockpit','orbit']) assert.equal(pocketExteriorOffset({...opts,mode}),null);
assert.equal(pocketExteriorOffset({...opts,mode:'chase',sampleAgeMs:700}),null);
assert.equal(pocketExteriorOffset({...opts,mode:'chase',live:false}),null);
const [x,y,z]=[3.5,2.2,3101.54];
const target=[x+delta[0],y+delta[1],z+delta[2]];
withPocketExteriorOffset(model,delta,()=>{
 const aircraft=[3+position.x,2+position.y,3100+position.z];
 assert.ok(Math.abs(target[2]-aircraft[2]-1.54)<1e-9);
});
assert.throws(()=>withPocketExteriorOffset(model,delta,()=>{throw Error('renderer failed');}),/renderer failed/);
assert.deepEqual([model.position.x,model.position.y,model.position.z],[0,0,0]);
assert.deepEqual(raw,pose(3,2,3100));
assert.match(stage,/camera\.position\.add\(aim\.clone\(\)\.sub\(orbit\.target\)\);orbit\.target\.copy\(aim\)/);
console.log('PASS staged Roll readback through pointer release, apply and authority/run reset; coherent exterior offset and transform restoration');
