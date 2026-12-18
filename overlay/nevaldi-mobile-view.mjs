import {createMobileThrust} from './nevaldi-mobile-thrust.mjs';
import {createViewAttitude} from './phantom-primary-flight.js?v=3';
import {resolveRig,digestMatch,aimCockpit,bindRig,readings} from './native-vehicle-cockpit.mjs';
const family='nevaldi-nv001';
const fmt=(value,places,unit='')=>Number.isFinite(value)?(Math.abs(value)<.05?0:value).toFixed(places)+unit:'—';
export function createNevaldiMobileView({THREE,GLTFLoader,scene,viewport}){
 const overlay=document.createElement('div');overlay.id='nevaldi-mobile-dock';overlay.hidden=true;
 const strip=document.createElement('section');strip.className='nv-readings';strip.setAttribute('aria-label','Nevaldi instruments');
 const fields=['Speed','Tyre clearance','Wheel power','Lift','Stand'].map(label=>{
  const cell=document.createElement('div'),name=document.createElement('span'),value=document.createElement('strong');
  name.textContent=label;cell.append(name,value);strip.append(cell);return value;
 });
 const attitude=document.createElement('section');attitude.className='nv-attitude';attitude.hidden=true;
 const canvas=document.createElement('canvas');canvas.hidden=true;canvas.setAttribute('role','img');
 const values=document.createElement('output');values.setAttribute('aria-label','Nevaldi pitch and lean');
 attitude.append(canvas,values);overlay.append(strip,attitude);viewport.append(overlay);
 const indicator=createViewAttitude(canvas);
 const thrust=createMobileThrust(THREE,scene,attitude);
 let rig=null,packet=null,generation=null,at=0,chaseAnchor=null,epoch=0;
 async function select(next){
  const info=resolveRig(next);
  if(!info||next.vehicle_family!==family)throw Error('The solver did not supply Nevaldi NV-001');
  const task=++epoch;
  const response=await fetch('/assets/'+info.profile.asset,{cache:'no-store'});
  if(!response.ok)throw Error('NV-001 rider asset unavailable');
  const bytes=await response.arrayBuffer();
  if(!await digestMatch(bytes,info.profile.sha))throw Error('NV-001 visual digest does not match');
  const gltf=await new GLTFLoader().parseAsync(bytes,'/assets/');
  const bound=bindRig(THREE,gltf.scene,next);
  if(!bound)throw Error('Current NV-001 rig nodes did not bind');
  if(task!==epoch)return false;
  if(rig)scene.remove(rig.root);
  rig=bound;scene.add(rig.root);
  generation=next.generation;packet=next;at=performance.now();chaseAnchor=null;
  return true;
 }
 function receive(next){
  if(!rig||next?.vehicle_family!==family||next.generation!==generation||!rig.present(next))return false;
  packet=next;at=performance.now();return true;
 }
 function leave(){thrust.remove();++epoch;if(rig)scene.remove(rig.root);rig=null;packet=null;generation=null;overlay.hidden=true;chaseAnchor=null;}
 function render(camera,mode,yaw=0,pitch=0){
  if(!rig||!packet)return false;
  const cockpit=mode==='cockpit';
  if(cockpit){if(!aimCockpit(THREE,camera,packet,yaw,pitch))return false;chaseAnchor=null;}
  else{
   const body=packet.meridian_vehicle.body.chassis[0];
   const p=new THREE.Vector3(...body);camera.fov=48;camera.updateProjectionMatrix();camera.up.set(0,0,1);
   if(chaseAnchor)camera.position.add(p.clone().sub(chaseAnchor));else camera.position.copy(p).add(new THREE.Vector3(-5,-5,2.3));
   camera.lookAt(p.clone().add(new THREE.Vector3(0,0,.55)));chaseAnchor=p;
  }
  const mobile=document.body.classList.contains('pocket-mobile-watch'),fresh=performance.now()-at<2200;
  thrust.show(packet,{fresh,mobile,cockpit,chase:mode==='chase'||mode==='orbit'});
  overlay.hidden=!(cockpit&&mobile);
  if(overlay.hidden)return true;
  const r=fresh?readings(packet):null;
  const data=packet.meridian_vehicle.telemetry;
  const stand=typeof r?.standContact==='boolean' ? (r.standContact?'Contact':Math.abs(data?.stand_rad-1.57)<.05?'Up':'Clear'):'—';
  const show=[fmt(r?.speed,1,' m/s'),fmt(r?.clearance,2,' m'),fmt(r?.wheelPower,1,' kW'),fmt(r?.lift,0,' N'),stand];
  fields.forEach((node,i)=>{if(node.textContent!==show[i])node.textContent=show[i];});
  const axes=packet.observation?.roll_pitch_heading_deg;
  const bank=fresh&&Number.isFinite(axes?.[0])?axes[0]:null;
  const measuredPitch=fresh&&Number.isFinite(axes?.[1])?axes[1]:null;
  attitude.hidden=false;
  const p=fmt(measuredPitch,1,'°'), b=fmt(bank,1,'°');
  indicator.update({pitch:measuredPitch,bank,pitchDegrees:p,bankDegrees:b});
  const output='Pitch '+p+'  Lean '+b;
  if(values.textContent!==output)values.textContent=output;
  return true;
 }
 return {select,receive,leave,render,get ready(){return !!rig;}};
}
