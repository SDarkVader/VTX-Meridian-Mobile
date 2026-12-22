import assert from 'node:assert/strict';
globalThis.location={href:'http://127.0.0.1/'};
const {seatUi,seatPayload,placeEngineSlot}=await import('../voice-ui/pocket-voice-seat.mjs');
assert.ok(seatUi({active:false}).hidden);
assert.equal(seatUi({active:true,authority:'manual'}).path,'observe-grant');
assert.equal(seatUi({active:true,authority:'manual',reading:true,linked:false}).label,'Waiting for AI');
assert.deepEqual(seatUi({active:true,authority:'manual',reading:true,linked:false,instrument_delivered:true}),
  {label:'Instruments shared',disabled:true});
assert.deepEqual(seatUi({active:true,authority:'manual',reading:false,linked:false,instrument_delivered:true}),
  {label:'Instruments shared',disabled:true});
assert.deepEqual(seatUi({active:true,authority:'manual',linked:true}),{label:'Give AI control',path:'toggle',authority:'colin',disabled:false});
assert.deepEqual(seatUi({active:true,authority:'colin',ai_armed:true,linked:false}),{label:'Take back control',path:'toggle',authority:'manual',disabled:false});
assert.ok(seatUi({active:true,authority:'colin',ai_armed:false}).disabled);
const next={active:true,authority:'manual',run_id:'second',epoch:2,clock_epoch:0};
assert.deepEqual(seatPayload(seatUi(next),next),{run_id:'second',epoch:2,clock_epoch:0});
assert.deepEqual(seatPayload(seatUi({...next,linked:true}),next),{run_id:'second',epoch:2,authority:'colin'});
assert.deepEqual(seatUi({...next,reading:true,can_reshare:true,instrument_delivered:true}),
  {label:'Share again',path:'observe-grant',disabled:false});
assert.equal(seatUi({...next,reading:true,linked:true,can_reshare:true}).label,'Give AI control');
assert.equal(seatUi({...next,authority:'colin',ai_armed:true,can_reshare:true}).label,'Take back control');
console.log('PASS: seat control labels follow server state; takeback works without the voice link');

const existing=Array.from({length:7},(_,id)=>({id}));
const row={children:[...existing],get lastElementChild(){return this.children.at(-1);},
  append(child){child.parentElement=this;this.children.push(child);}};
const engine={id:'engine'};
assert.equal(placeEngineSlot({children:[]},engine),false);
assert.equal(placeEngineSlot(row,engine),true);
assert.deepEqual(row.children,[...existing,engine]);
assert.equal(placeEngineSlot(row,engine),true);
assert.equal(row.children.length,8);
console.log('PASS: Engine is the fourth lower-row slot; existing seven controls keep their order');
