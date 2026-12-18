// Inspection graphics only; no command or force is issued by this module.
export const stationNames=['FL','FR','RL','RR'];
const valid=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
export function thrustState(frame){
 const s=frame?.qa_hover;
 if(frame?.vehicle_family!=='nevaldi-nv001'||!s||!valid(s.station_cmd_n,4)||!valid(s.station_out_n,4)||
    !Array.isArray(s.station_position_xyz_m)||s.station_position_xyz_m.length!==4||
    !s.station_position_xyz_m.every(v=>valid(v,3))||!(s.station_max_n>0))return null;
 if([...s.station_cmd_n,...s.station_out_n].some(x=>x<0||x>s.station_max_n+.11))return null;
 return stationNames.map((id,i)=>({id,bodyPos:s.station_position_xyz_m[i],commandN:s.station_cmd_n[i],actualN:s.station_out_n[i],fraction:s.station_out_n[i]/s.station_max_n}));
}
export function addThrustGraphics(THREE,scene,frame){
 const group=new THREE.Group(), direction=new THREE.Vector3(0,0,-1);
 const jets=stationNames.map(id=>{
  const plume=new THREE.Mesh(new THREE.ConeGeometry(.11,1,16,1,true),
      new THREE.MeshBasicMaterial({color:0x70b8ff,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));
  plume.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction);
  plume.name='Actual downwash '+id;
  const arrow=new THREE.ArrowHelper(direction,new THREE.Vector3(),1,0x8bcfff,.22,.1);
  group.add(plume,arrow);
  return {plume,arrow,station:null};
 });
 function update(next){
  const info=thrustState(next),pose=next?.meridian_vehicle?.body?.chassis;
  if(!info||!valid(pose?.[0],3)||!valid(pose?.[1],4)){group.visible=false;return null;}
  const [p,[w,x,y,z]]=pose;group.position.set(...p);group.quaternion.set(x,y,z,w).normalize();group.visible=true;
  info.forEach((s,i)=>{
   const {plume,arrow}=jets[i], t=Math.max(0,Math.min(1,s.fraction)), length=.35+t*.85;
   jets[i].station=s;plume.material.color.setHex(t>.78?0x3deafa:0x70b8ff);plume.material.opacity=.25+t*.44;
   plume.position.set(s.bodyPos[0],s.bodyPos[1],s.bodyPos[2]-length/2);plume.scale.y=length;plume.visible=t>.015;
   arrow.position.set(...s.bodyPos);arrow.setLength(length,.22,.1);arrow.visible=t>.015;
  });
  return info;
 }
 const stations=update(frame);
 if(!stations){for(const jet of jets){jet.plume.geometry.dispose();jet.plume.material.dispose();jet.arrow.line.material.dispose();jet.arrow.cone.material.dispose();}return null;}
 scene.add(group);return{group,jets,stations,update};
}
