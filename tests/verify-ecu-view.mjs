import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import vm from 'node:vm';

const dir=process.argv[2];
if(!dir)throw Error('Usage: node tests/verify-ecu-view.mjs <built public>');
const app=await readFile(resolve(dir,'app.js'),'utf8');
function take(start,end){
  const a=app.indexOf(start),b=app.indexOf(end,a+start.length);
  assert.ok(a>=0&&b>a,'Missing staged code: '+start);
  return app.slice(a,b);
}
const select=take(' function selectAirportView(id,options){',' document.addEventListener(\'vtx-aircraft-selected\'');
const scenery=take(" document.addEventListener('vtx-ride-scenery'"," $('airport-aircraft').onchange");
const run=take(' const viewingHarpie=harpieControls.selected&&!replayFrames;',' harbourControls.setEnabled');
const offset=take('   const offsets=exactPhantom?', '  }if(truth.pitch_deg)');
const readPose={phantom:{wheel_rad_s:[3,-6]},body_poses:{airframe:{position:[1,2,3]}}};
function pose({pocket=true,harpie=false,replay=null,snapshot=readPose,variant}={}){
  let interpolation=0, extrapolation=0, updated;
  const ctx={document:{body:{classList:{contains:()=>pocket}}},harpieControls:{selected:harpie},
    replayFrames:replay,replayFrame:0,last:{active:true,rendering_truth:snapshot,observation:{configuration:{airframe_variant:variant}}},now:42,latestTruthReceivedMs:40,
    poseInterpolator:{present(){interpolation++;return {predicted:true};}},
    rotorVisualOffset(){extrapolation++;return 1;},phantomRig:{},updatePhantom(_rig,visual,_deep,offsets,_require,measured){updated={visual,offsets,measured};}};
  const frame=vm.runInNewContext(run+"if(exactPhantom&&truth){"+offset+"} ({truth,exactPhantom})",ctx);
  return {frame,interpolation,extrapolation,updated};
}
const p=pose();
assert.equal(p.frame.truth,readPose);
assert.equal(p.updated.visual,readPose);
assert.equal(p.updated.measured,readPose);
assert.equal(p.updated.offsets.length,0);
assert.equal(p.interpolation+p.extrapolation,0);
assert.equal(pose({snapshot:{other:true}}).interpolation,1);
const missing=pose({snapshot:null,variant:'phantom-a10d'});
assert.equal(missing.frame.truth,null);
assert.equal(missing.interpolation,0);
assert.equal(pose({harpie:true}).frame.truth,null);
const protectedReplay={saved:true};
assert.equal(pose({replay:[protectedReplay]}).frame.truth,protectedReplay);
let routed=0,showed=0,blocked='';
const doc={body:{classList:{contains:()=>true}},addEventListener(_name,fn){this.event=fn;}};
const nodes=new Map();
const get=id=>{if(!nodes.has(id))nodes.set(id,{});return nodes.get(id);};
const ctx={document:doc,airportViewSelection(id){routed++;return {id,scenery:false,passenger:false};},
  vehicleWorkspace:{show(x){showed++;assert.equal(x,'aircraft');}},leaveBoatView(){},
  selectedVehicleId:'physical-plant',rideEnabled:false,passengerRide:false,
  stopReplay(){throw Error('Scripted ride reached');},setCameraMode(){},toast(){},$:get};
vm.runInNewContext(select+scenery+
 `selectAirportView('physical-plant'); selectAirportView('a10-primary');
 document.event({preventDefault(){}, detail:{reject(e){ report(e.message); }}});
 $('ride-start').onclick();`,{...ctx,report:s=>{blocked=s;}});
assert.equal(routed,1);
assert.equal(showed,1);
assert.match(blocked,/not available in Meridian Mobile/);
console.log('PASS: Mobile refuses scripted vehicle substitution; live Phantom renders raw solver poses and no invented wheel motion.');
