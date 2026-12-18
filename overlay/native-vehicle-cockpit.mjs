// Local mobile review candidate. Release source: native/flight/meridian_vehicle_view.gd at 21a5d683.
export const profiles=Object.freeze({
 'nevaldi-nv001':Object.freeze({root:'chassis',mount:'chassis',bodyCount:6,eye:[.345,0,1.18],fov:74,tilt:-.125,asset:'nevaldi-nv001-visual.glb',skin:'nevaldi/public/assets/nevaldi-nv001-visual.glb',sha:'c9de779c7b319071bb6561f7874cebe194fd6b09914a3f9eff5e06118a783821',xml:'2c69747ac9fee79fe5ce75e7fe2689d718af3900c1629cd6b8075a438d8a6742',commit:'76b89aaa7ad2e091c0e5b073141e60af1467e5b3'}),
 habilis:Object.freeze({root:'hull_outer',mount:'cockpit_cradle',bodyCount:18,eye:[.04,0,.14],fov:57,tilt:0,asset:'js_habilis_r01_finish.glb',skin:'habilis/assets/vtx_habilis/finish/js_habilis_r01_finish.glb',sha:'79cbc508a6991d559a1550399d7327c3cb07b8b901faaa78d9f40b76182948e0',xml:'e857c4696e955ce3544649f61e4daf19dbe73d770b09e2ca63223218b8e93f73',commit:'f4c7ccc873781e54536fb28e87b45aab12fb9441'})
});
const finiteVector=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
const poseOK=p=>Array.isArray(p)&&p.length===2&&finiteVector(p[0],3)&&finiteVector(p[1],4)&&Math.abs(Math.hypot(...p[1])-1)<.002;
export function resolveRig(view){
 const profile=Object.hasOwn(profiles,view?.vehicle_family)?profiles[view.vehicle_family]:null;
 const rig=view?.meridian_vehicle;
 if(!profile || !rig || rig.root!==profile.root || rig.skin!==profile.skin || rig.glb_sha256!==profile.sha || rig.model_xml_sha256!==profile.xml || rig.commit!==profile.commit) return null;
 if(!rig.rest||!rig.body||Object.keys(rig.rest).length!==profile.bodyCount||Object.keys(rig.body).length!==profile.bodyCount) return null;
 if(!Object.keys(rig.rest).every(k=>poseOK(rig.rest[k])&&poseOK(rig.body[k]))||!poseOK(rig.body[profile.mount])) return null;
 return {profile,rig};
}
export async function digestMatch(bytes,expected){
 const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
 return Array.from(hash,n=>n.toString(16).padStart(2,'0')).join('')===expected;
}
export function aimCockpit(THREE,camera,view,yaw=0,pitch=0){
 const selection=resolveRig(view);
 if(!selection||!Number.isFinite(yaw)||!Number.isFinite(pitch))return false;
 const {profile,rig}=selection, [[x,y,z],[w,i,j,k]]=rig.body[profile.mount];
 const rot=new THREE.Quaternion(i,j,k,w).normalize(), tilt=pitch+profile.tilt, cp=Math.cos(tilt);
 camera.position.set(...profile.eye).applyQuaternion(rot).add(new THREE.Vector3(x,y,z));
 camera.up.set(0,0,1).applyQuaternion(rot);
 camera.fov=profile.fov;
 camera.updateProjectionMatrix();
 const sight=new THREE.Vector3(Math.cos(yaw)*cp,Math.sin(yaw)*cp,Math.sin(tilt)).applyQuaternion(rot);
 camera.lookAt(sight.add(camera.position));
 return true;
}
export function bindRig(THREE,rawRoot,view){
 const selection=resolveRig(view);
 if(!selection)return null;
 const root=new THREE.Group();
 // glTF Y-up to physics ENU Z-up. Bind the original mesh in its authored rest pose.
 rawRoot.rotation.x+=Math.PI/2;
 root.add(rawRoot);root.updateMatrixWorld(true);
 const matrix=([[x,y,z],[w,i,j,k]])=>new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion(i,j,k,w).normalize(),new THREE.Vector3(1,1,1));
 const bindings=[];
 const depth=node=>{let n=0;for(;node!==root;node=node.parent)n++;return n;};
 for(const [key,rest] of Object.entries(selection.rig.rest)){
  const node=rawRoot.getObjectByName(key);
  if(!node){root.remove(rawRoot);return null;}
  bindings.push({key,node,offset:matrix(rest).invert().multiply(node.matrixWorld),depth:depth(node)});
 }
 bindings.sort((a,b)=>a.depth-b.depth);
 const present=next=>{
  const validated=resolveRig(next);
  if(!validated||validated.profile!==selection.profile){root.visible=false;return false;}
  root.updateMatrixWorld(true);
  for(const {key,node,offset} of bindings){
   node.parent.updateWorldMatrix(true,false);
   node.parent.matrixWorld.clone().invert().multiply(matrix(validated.rig.body[key])).multiply(offset).decompose(node.position,node.quaternion,node.scale);
   node.updateMatrix();
  }
  root.visible=true;return true;
 };
 present(view);return {root,present};
}
export function readings(view){
 const x=resolveRig(view);
 if(!x)return null;
 const d=x.rig.telemetry??{}, value=n=>Number.isFinite(n)?n:null;
 return view.vehicle_family==='habilis'?
  {speed:value(x.rig.speed), depth:value(d.depth_m), shaftPower:value(d.shaft_power_kw), boostLeft:value(d.boost_remaining_s)}:
  {speed:value(x.rig.speed), clearance:value(d.tyre_clearance_m), wheelPower:value(d.road_wheel_power_kw), lift:value(d.lift_n), standContact:typeof d.stand_contact==='boolean'?d.stand_contact:null};
}
