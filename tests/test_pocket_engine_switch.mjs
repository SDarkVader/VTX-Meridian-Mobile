import assert from 'node:assert/strict';
import {coldManualStart,engineSwitchModel,requestEngineSwitch} from '../voice-ui/pocket-engine-switch.mjs';
let writes=[];
const send=p=>{writes.push(p);return true;};
const zero={engine:0,collective:0,pitch:0,roll:0,yaw:0,vertical_speed_m_s:0,booster_throttle:[0,0],wheel_drive:[0,0,0,0]};
const idle={active:false,paused:false,authority:'manual',rendering_truth:{command:zero}};
const manual={...idle,active:true};
const replay={isTrusted:false}, genuine={isTrusted:true};
assert.equal(engineSwitchModel(idle,true,false).label,'Engine off');
for(const view of [idle,{...manual,paused:true},{...manual,authority:'colin'},{}]){
  assert.equal(requestEngineSwitch(genuine,engineSwitchModel(view,true,false),send),false);
}
assert.equal(requestEngineSwitch(replay,engineSwitchModel(manual,true,false),send),false);
assert.equal(requestEngineSwitch(genuine,engineSwitchModel(manual,true,true),send),false);
for(const command of [{...zero,yaw:.01},{...zero,collective:.1},{...zero,wheel_drive:[0,0,0,1]},{...zero,booster_throttle:[0,.01]}]){
  const view={...manual,rendering_truth:{command}};
  assert.equal(requestEngineSwitch(genuine,engineSwitchModel(view,true,false),send),false);
}
const ownerStart=coldManualStart({authority:'manual',airframe_variant:'phantom-a10d',phantom:{start_configuration:'road'}});
assert.deepEqual(ownerStart.phantom,{start_configuration:'road',engines_running:false});
assert.deepEqual(coldManualStart({authority:'colin',airframe_variant:'phantom-a10d',phantom:{}}).phantom,{});
assert.deepEqual(writes,[]);
assert.equal(requestEngineSwitch(genuine,engineSwitchModel(manual,true,false),send),true);
const running={...manual,rendering_truth:{command:{...zero,engine:.7}}};
assert.equal(engineSwitchModel(running,true,false).label,'Engine on');
assert.equal(requestEngineSwitch(genuine,engineSwitchModel(running,true,false),send),true);
assert.deepEqual(writes,[{engine:1},{engine:0}]);
console.log('PASS: Engine is explicit, only one field, no boot, paused, synthetic or AI write');
