// Add Habilis without altering the working pilot interfaces or prior cockpit modules.
function one(s,a,b){if(s.split(a).length!==2)throw Error('Habilis upstream changed: '+a.slice(0,75));return s.replace(a,b);}
export function patchHabilisHTML(s){
 s=one(s,'<option value="nevaldi-nv001">','<option value="habilis">JS-Habilis R0.1</option><option value="nevaldi-nv001">');
 return one(s,'</head>','<link rel="stylesheet" href="/habilis-mobile.css"></head>');
}
export function patchHabilisSelector(s){
 s=one(s,'nativeBike = false;','nativeBike = false, nativeHabilis = false;');
 s=one(s,'harpieSelected || nativeBike;','harpieSelected || nativeBike || nativeHabilis;');
 s=one(s,"main.value = nativeBike ?", "main.value = nativeHabilis ? 'habilis' : nativeBike ?");
 s=one(s,"if (value === 'nevaldi-nv001') {",`if (value !== 'habilis') nativeHabilis=false;
    if (value === 'habilis') {
      await requestVehicle('vtx-pocket:habilis-select',{environment:worldKey});
      nativeHabilis=true;nativeBike=false;boatId=null;harpieSelected=false;
      status.textContent='Habilis selected; parked inspection.';
    } else if (value === 'nevaldi-nv001') {`);
 return s;
}
export function patchHabilisApp(s){
 const body=`
const hbCockpit=createHabilisMobileView({THREE,GLTFLoader,scene,viewport:$('viewport')});
let hbPacket=null,hbBusy=false,hbPolled=0,hbHealth=0;
const hbLook=$('cockpit-look');
const hbHome=document.createComment('return Habilis view controls');
hbLook.before(hbHome);
function hbPosition(){
 const active=hbCockpit.ready&&cameraMode==='cockpit'&&document.body.classList.contains('pocket-mobile-watch');
 const menu=document.querySelector('#pocket-mobile-bar details');
 const had=document.body.classList.contains('pocket-habilis-focus');
 document.body.classList.toggle('pocket-habilis-focus',!!active);
 if(active&&menu&&hbLook.parentElement!==menu)menu.append(hbLook);
 if(!active&&had&&menu?.contains(hbLook))hbHome.after(hbLook);
}
document.addEventListener('vtx-pocket:habilis-select',async e=>{
 e.preventDefault();
 try{
  if(hbBusy||last?.active||boatViewId||harpieControls.selected||!world||e.detail.environment!==world.environment||worldUnavailable)
    throw Error('Stop the current vehicle and load Meridian before switching.');
  hbBusy=true;
  const next=await api('/api/native/meridian-vehicle',{action:'select',family:'habilis'});
  if(next.active||!nvWorldMatches(next)||!await hbCockpit.select(next))throw Error('Habilis response did not match parked Meridian inspection.');
  hbPacket=next;hbPolled=hbHealth=performance.now();clearAircraftInput();setCameraMode('cockpit');
  $('state').textContent='JS-Habilis R0.1';e.detail.resolve(next);
 }catch(err){e.detail.reject(err);}finally{hbBusy=false;}
});
document.addEventListener('vtx:before-vehicle-change',e=>{
 if(!hbCockpit.ready||e.detail.value==='habilis')return;
 e.preventDefault();hbCockpit.leave();hbPacket=null;hbPosition();setCameraMode('chase');e.detail.resolve(true);
});
function renderHabilis(now){
 if(!hbCockpit.ready||!hbPacket)return false;
 if(now-hbPolled>=400&&!hbBusy){
  hbBusy=true;hbPolled=now;const current=hbPacket;
  api('/api/native/meridian-vehicle',{action:'poll',family:'habilis',generation:current.generation,run_id:current.run_id}).then(next=>{
   if(hbPacket===current&&nvWorldMatches(next)&&hbCockpit.receive(next)){hbPacket=next;hbHealth=performance.now();}
  }).catch(()=>{}).finally(()=>{hbBusy=false;});
 }
 if(!hbCockpit.render(camera,cameraMode,cockpitYaw,cockpitPitch))return false;
 hbPosition();
 if(model)model.visible=false;
 $('view-mode').textContent=cameraMode==='cockpit'?'HABILIS · CRADLE VIEW':'HABILIS · EXTERIOR';
 $('view-sync').textContent=now-hbHealth>2200?'HABILIS DISPLAY STALE':'HABILIS · INSPECTION';
 if(post)post.render();else renderer.render(scene,camera);
 renderer.domElement.style.visibility='visible';return true;
}
`;
 s="import {createHabilisMobileView} from '/habilis-mobile-view.mjs';\n"+s;
 s=one(s,'function animate(){',body+'\nfunction animate(){');
 return one(s,'if(renderNevaldi(now))return;', 'if(renderHabilis(now)||renderNevaldi(now))return;');
}
