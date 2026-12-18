import {addThrustGraphics,thrustState} from './nevaldi-thrust-visuals.mjs';
const stationNames=['FL','FR','RL','RR'];
export function liveThrustFrame(frame){
 const s=frame?.nv_hover_details;
 if(!s||s.schema!=='nv001-lift-display-v1'||!['ROAD','HOVER'].includes(s.mode)||
    !Number.isFinite(s.sampled_t_s)||!Number.isFinite(frame?.observation?.t_s)||
    Math.abs(s.sampled_t_s-frame.observation.t_s)>.00011)return null;
 const out={...frame,qa_hover:s};
 return thrustState(out)?out:null;
}
export function createMobileThrust(THREE,scene,section){
 const root=document.createElement('div');root.className='nv-thrust-mini';
 const title=document.createElement('small');title.textContent='LIFT · N';
 const grid=document.createElement('div');grid.className='nv-thrust-grid';
 const rows=stationNames.map(id=>{
  const row=document.createElement('div'), label=document.createElement('span'), bar=document.createElement('div');
  label.textContent=id;bar.className='nv-lift-bar';bar.setAttribute('role','img');
  const fill=document.createElement('i'),tick=document.createElement('b'),number=document.createElement('output');
  bar.append(fill,tick);row.append(label,bar,number);grid.append(row);
  return {bar,fill,tick,number};
 });
 root.append(title,grid);section.prepend(root);
 let effect=null, identity=null;
 function remove(){
  if(effect){
   scene.remove(effect.group);
   // ArrowHelper uses shared geometry; dispose only geometry that this effect owns.
   for(const jet of effect.jets){jet.plume.geometry?.dispose();jet.plume.material?.dispose();jet.arrow.line?.material?.dispose();jet.arrow.cone?.material?.dispose();}
  }
  effect=null;identity=null;
 }
 function show(frame,{fresh,mobile,cockpit,chase}){
  const live=fresh&&mobile?liveThrustFrame(frame):null;
  const thrust=live&&thrustState(live);
  root.hidden=!(mobile&&cockpit);
  rows.forEach(({bar,fill,tick,number},i)=>{
   const s=thrust?.[i], label=stationNames[i], cap=live?.qa_hover.station_max_n;
   const actual=s?String(Math.round(s.actualN)):'—';
   if(number.textContent!==actual)number.textContent=actual;
   fill.style.height=s?100*s.fraction+'%':'0%';
   tick.hidden=!s;
   if(s)tick.style.bottom=100*s.commandN/cap+'%';
   bar.setAttribute('aria-label',label+(s?' actual '+actual+' newtons; command '+Math.round(s.commandN)+' newtons':' lift unavailable'));
  });
  const display=!!(mobile&&chase&&live&&live.qa_hover.mode==='HOVER'&&thrust.some(s=>s.actualN>1));
  if(!display){remove();return;}
  if(live.nv_hover_details!==identity){
   if(effect)effect.update(live);else effect=addThrustGraphics(THREE,scene,live);identity=live.nv_hover_details;
  }
 }
 return {show,remove};
}
