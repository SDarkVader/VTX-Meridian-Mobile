// Staged, inspection-only bridge. Does not bind the aircraft controls to the bike.
function one(source,before,after){
 if(source.split(before).length!==2)throw Error('Nevaldi upstream changed: '+before.slice(0,80));
 return source.replace(before,after);
}
export function patchNevaldiHTML(source){
 let s=one(source,'<option value="r6">Argon R6 · development</option><option value="ricochet">','<option value="r6">Argon R6 · development</option><option value="nevaldi-nv001">JS-Nevaldi NV-001</option><option value="ricochet">');
 return one(s,'</head>','<link rel="stylesheet" href="/nevaldi-mobile-view.css"></head>');
}
export function patchNevaldiSelector(source){
 source=source.replace(/\r\n/g,"\n");
 let s=one(source,'let view, pending = false, boatId = null, harpieSelected = false;','let view, pending = false, boatId = null, harpieSelected = false, nativeBike = false;');
 s=one(s,'const specialVehicle = boatId || harpieSelected;','const specialVehicle = boatId || harpieSelected || nativeBike;');
 s=one(s,"main.value = harpieSelected ? 'harpie'", "main.value = nativeBike ? 'nevaldi-nv001' : harpieSelected ? 'harpie'");
 s=one(s,"if (value === 'ricochet') {\n      const selected", "if (value === 'nevaldi-nv001') {\n      await requestVehicle('vtx-pocket:nevaldi-select',{environment:worldKey});\n      nativeBike=true;boatId=null;harpieSelected=false;\n      status.textContent='Nevaldi selected; parked inspection.';\n    } else if (value === 'ricochet') {\n      nativeBike=false;\n      const selected");
 s=one(s,"pending = true;\n  let failure;","pending = true;\n  let failure;\n  const previousBike=nativeBike;");
 s=one(s,"if (release) await release;","if (release) await release;\n      if(previousBike&&value!=='nevaldi-nv001')nativeBike=false;");
 return s;
}
export function patchNevaldiPocketApp(source){
 const start=`
const nvCockpit=createNevaldiMobileView({THREE,GLTFLoader,scene,viewport:$('viewport')});
let nvPacket=null,nvBusy=false,nvPolled=0,nvHealth=NaN;
function nvWorldMatches(packet){
 const env=packet?.environment;
 return world?.environment==='vaderland-33-meridian'&&env?.id===world.id&&env?.version===world.version&&
    /^[a-f0-9]{64}$/.test(env?.displayed_world_sha256||'')&&env.displayed_world_sha256===world.displayed_world_sha256;
}
const nvLook=$('cockpit-look'),nvHome=document.createComment('return Nevaldi view controls');
nvLook.before(nvHome);
function nvPositionViews(){
 const move=nvCockpit.ready&&cameraMode==='cockpit'&&document.body.classList.contains('pocket-mobile-watch');
 const menu=document.querySelector('#pocket-mobile-bar details');
 document.body.classList.toggle('pocket-nevaldi-focus',!!move);
 if(move&&menu){if(nvLook.parentElement!==menu)menu.append(nvLook);}
 else if(nvHome.nextSibling!==nvLook&&menu?.contains(nvLook))nvHome.after(nvLook);
}
document.addEventListener('vtx-pocket:nevaldi-select',async e=>{
 e.preventDefault();
 try{
  if(nvBusy||last?.active||boatViewId||harpieControls.selected||!world||e.detail.environment!==world.environment||worldUnavailable)
   throw Error('Stop the current vehicle and load Meridian before switching.');
  nvBusy=true;
  const packet=await api('/api/native/meridian-vehicle',{action:'select',family:'nevaldi-nv001'});
  if(packet.active||!nvWorldMatches(packet))throw Error('Nevaldi response did not match the parked Meridian inspection.');
  if(!await nvCockpit.select(packet))throw Error('Nevaldi selection changed.');
  nvPacket=packet;nvPolled=performance.now();nvHealth=nvPolled;
  clearAircraftInput();setCameraMode('cockpit');
  $('view-mode').textContent='NEVALDI NV-001 · RIDER';
  $('state').textContent='Nevaldi NV-001';
  $('view-sync').textContent='NEVALDI NV-001 · PARKED';
  e.detail.resolve(packet);
 }catch(error){e.detail.reject(error);}finally{nvBusy=false;}
});
document.addEventListener('vtx:before-vehicle-change',e=>{
 if(!nvCockpit.ready||e.detail.value==='nevaldi-nv001')return;
 e.preventDefault(); nvCockpit.leave();nvPacket=null;nvPositionViews();setCameraMode('chase');e.detail.resolve(true);
});
function renderNevaldi(now){
 if(!nvCockpit.ready||!nvPacket)return false;
 if(now-nvPolled>=400&&!nvBusy){
  nvPolled=now;nvBusy=true;
  const current=nvPacket;
  api('/api/native/meridian-vehicle',{action:'poll',family:'nevaldi-nv001',generation:current.generation,run_id:current.run_id,hover_display:document.body.classList.contains('pocket-mobile-watch')}).then(packet=>{
   if(nvPacket===current&&nvWorldMatches(packet)&&nvCockpit.receive(packet)){nvPacket=packet;nvHealth=performance.now();}
  }).catch(()=>{}).finally(()=>{nvBusy=false;});
 }
 if(!nvCockpit.render(camera,cameraMode,cockpitYaw,cockpitPitch))return false;
 nvPositionViews();
 if(model)model.visible=false;
 $('view-sync').textContent=now-nvHealth>2200?'NEVALDI DISPLAY STALE':'NEVALDI NV-001 · PARKED';
 $('view-mode').textContent=cameraMode==='cockpit'?'NEVALDI NV-001 · RIDER':'NEVALDI NV-001 · CHASE';
 if(post)post.render();else renderer.render(scene,camera);
 renderer.domElement.style.visibility='visible';
 return true;
}
`;
 let s="import {createNevaldiMobileView} from '/nevaldi-mobile-view.mjs';\n"+source;
 s=one(s,'function animate(){',start+'\nfunction animate(){');
 s=one(s,'if(!drawDue(now))return;', 'if(!drawDue(now))return; if(renderNevaldi(now))return;');
 return s;
}
