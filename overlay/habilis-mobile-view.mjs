import {createViewAttitude} from './phantom-primary-flight.js?v=3';
import {resolveRig,digestMatch,aimCockpit,bindRig,readings} from './native-vehicle-cockpit.mjs';
import {cabin,canopy} from './habilis-native-interior.mjs';
const family='habilis';
const fmt=(n,k,u='')=>Number.isFinite(n)?(Math.abs(n)<.5*10**(-k)?0:n).toFixed(k)+u:'—';
export function createHabilisMobileView({THREE:T,GLTFLoader,scene,viewport}){
 const d=document.createElement('div');d.id='habilis-mobile-dock';d.hidden=true;
 const main=document.createElement('section');main.className='hb-readings';main.setAttribute('aria-label','Habilis instruments');
 const outputs=['Speed','Depth','Shaft power','Boost left'].map(name=>{
  const cell=document.createElement('div'),key=document.createElement('span'),v=document.createElement('strong');
  key.textContent=name;cell.append(key,v);main.append(cell);return v;
 });
 const a=document.createElement('section'), label=document.createElement('small'), canvas=document.createElement('canvas'), metrics=document.createElement('output');
 label.textContent='Cradle / hull pitch';a.append(label,canvas,metrics);d.append(main,a);viewport.append(d);
 const attitude=createViewAttitude(canvas);
 let bound=null,shell=null,cabinRoot=null,packet=null,at=0,epoch=0;
 async function select(next){
  const info=resolveRig(next);
  if(!info||next.vehicle_family!==family)throw Error('The solver did not supply JS-Habilis');
  const task=++epoch;
  const response=await fetch('/assets/'+info.profile.asset,{cache:'no-store'});
  if(!response.ok)throw Error('Original Habilis asset unavailable');
  const bytes=await response.arrayBuffer();
  if(!await digestMatch(bytes,info.profile.sha))throw Error('Habilis visual digest does not match');
  const gltf=await new GLTFLoader().parseAsync(bytes,'/assets/');
  const r=bindRig(T,gltf.scene,next);
  const hull=gltf.scene.getObjectByName('hull_outer'),cradle=gltf.scene.getObjectByName('cockpit_cradle');
  if(!r||!hull||!cradle)throw Error('Current Habilis rig nodes did not bind');
  hull.add(canopy(T,hull));
  const room=cabin(T);
  if(task!==epoch)return false;
  if(bound)scene.remove(bound.root,cabinRoot);
  bound=r;shell=cradle;cabinRoot=room;scene.add(r.root,room);
  packet=next;at=performance.now();return true;
 }
 function receive(next){
  if(!bound||next?.vehicle_family!==family||next.generation!==packet.generation||next.run_id!==packet.run_id||
     next.meridian_vehicle?.ticks<packet.meridian_vehicle.ticks||!resolveRig(next)||!bound.present(next))return false;
  packet=next;at=performance.now();return true;
 }
 function leave(){++epoch;if(bound)scene.remove(bound.root,cabinRoot);bound=shell=cabinRoot=packet=null;d.hidden=true;}
 function render(camera,mode,yaw=0,pitch=0){
  if(!bound||!packet)return false;
  const cockpit=mode==='cockpit';
  bound.root.visible=!cockpit;cabinRoot.visible=cockpit;
  if(cockpit){
   if(!aimCockpit(T,camera,packet,yaw,pitch))return false;
   shell.updateWorldMatrix(true,false);
   shell.matrixWorld.decompose(cabinRoot.position,cabinRoot.quaternion,cabinRoot.scale);
  }else{
   const [body,q]=packet.meridian_vehicle.body.hull_outer, origin=new T.Vector3(...body);
   camera.fov=48;camera.updateProjectionMatrix();camera.up.set(0,0,1);
   camera.position.copy(origin).add(new T.Vector3(-4.8,-4.8,2.3).applyQuaternion(new T.Quaternion(q[1],q[2],q[3],q[0])));
   camera.lookAt(origin);
  }
  d.hidden=!(cockpit&&document.body.classList.contains('pocket-mobile-watch'));
  if(d.hidden)return true;
  const fresh=performance.now()-at<2200,r=fresh?readings(packet):null;
  const values=[fmt(r?.speed,1,' m/s'),fmt(r?.depth,1,' m'),fmt(r?.shaftPower,1,' kW'),fmt(r?.boostLeft,1,' s')];
  outputs.forEach((e,i)=>{if(e.textContent!==values[i])e.textContent=values[i];});
  const t=packet.meridian_vehicle.telemetry;
  const roll=fresh&&Number.isFinite(t?.cradle_world_roll_deg)?t.cradle_world_roll_deg:null;
  const p=fresh&&Number.isFinite(t?.pitch_deg)?t.pitch_deg:null;
  attitude.update({pitch:p,bank:roll,pitchDegrees:fmt(p,1,'°'),bankDegrees:fmt(roll,1,'°')});
  metrics.textContent=fmt(roll,1,'°')+' / '+fmt(p,1,'°');
  return true;
 }
 return {select,receive,leave,render,get ready(){return !!bound;}};
}
