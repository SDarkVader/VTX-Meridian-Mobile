const finite=n=>Number.isFinite(n)?n:null;
const deg=180/Math.PI;
export function ricochetReadings(fleet,selected){
 if(fleet?.available!==true||fleet.selectedId!==selected||!Array.isArray(fleet.boats))return null;
 const boat=fleet.boats.find(b=>b.id===selected);
 if(!boat||!/^ricochet[-_]/.test(boat.id)||!/^rc01-/.test(boat.profile_id??''))return null;
 const a=boat.body_poses?.airframe?.quaternion_wxyz;
 let trim=null,heel=null;
 if(Array.isArray(a)&&a.length===4&&a.every(Number.isFinite)&&Math.abs(Math.hypot(...a)-1)<.002){
   const [w,x,y,z]=a.map(n=>n/Math.hypot(...a));
   trim=Math.asin(Math.max(-1,Math.min(1,2*(x*z-w*y))))*deg;
   heel=Math.atan2(2*(y*z+w*x),1-2*(x*x+y*y))*deg;
 }
 return {speed:finite(boat.speed_mps),heading:Number.isFinite(boat.heading_rad)?(Math.round(90-boat.heading_rad*deg)%360+360)%360:null,
  fuel:finite(boat.fuel_kg),underKeel:finite(boat.water_clearance_m),trim,heel,moored:typeof boat.dockedAt==='string'&&boat.dockedAt.length>0};
}
