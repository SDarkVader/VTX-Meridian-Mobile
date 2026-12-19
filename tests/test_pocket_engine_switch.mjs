import assert from 'node:assert/strict';
import {engineSwitchModel,requestEngineSwitch} from '../voice-ui/pocket-engine-switch.mjs';
let writes=[];
const send=p=>{writes.push(p);return true;};
const idle={active:false,paused:false,authority:'manual',rendering_truth:{command:{engine:0}}};
const manual={...idle,active:true};
const replay={isTrusted:false}, genuine={isTrusted:true};
assert.equal(engineSwitchModel(idle,true,false).label,'Engine off');
for(const view of [idle,{...manual,paused:true},{...manual,authority:'colin'},{}]){
  assert.equal(requestEngineSwitch(genuine,engineSwitchModel(view,true,false),send),false);
}
assert.equal(requestEngineSwitch(replay,engineSwitchModel(manual,true,false),send),false);
assert.equal(requestEngineSwitch(genuine,engineSwitchModel(manual,true,true),send),false);
assert.deepEqual(writes,[]);
assert.equal(requestEngineSwitch(genuine,engineSwitchModel(manual,true,false),send),true);
const running={...manual,rendering_truth:{command:{engine:.7}}};
assert.equal(engineSwitchModel(running,true,false).label,'Engine on');
assert.equal(requestEngineSwitch(genuine,engineSwitchModel(running,true,false),send),true);
assert.deepEqual(writes,[{engine:1},{engine:0}]);
console.log('PASS: Engine is explicit, only one field, no boot, paused, synthetic or AI write');
