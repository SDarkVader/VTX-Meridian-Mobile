// Candidate: only raw Argon R6 in cockpit on the existing mobile layout.
// Reparent the five original instrument cells; preserve their game bindings and IDs.
// Radio, camera handler and the approved Phantom package stay untouched.
const deck=document.getElementById('phantom-cockpit');
const cockpit=document.getElementById('cockpit');
const look=document.getElementById('cockpit-look');
const viewport=document.getElementById('viewport');
const controlsWorkspace=document.querySelector('.controls-panel');
const instrumentIds=['alt','vs','speed','power','fuel'];
const cells=instrumentIds.map(id=>document.getElementById(id)?.closest('footer > div'));
const strip=document.createElement('section');
strip.id='argon-mobile-flight-strip';
strip.setAttribute('aria-label','Argon flight instruments');
strip.hidden=true;
let instruments=[];
if(viewport&&cells.every(Boolean)&&new Set(cells).size===cells.length){
 instruments=cells.map(node=>{
  const marker=document.createComment('return Argon flight instrument');node.before(marker);return {node,marker};
 });
 viewport.append(strip);
}
let family=null, marker=null, docked=false;
if(look){marker=document.createComment('return Argon view controls');look.before(marker);}
function update(){
 const menu=document.querySelector('#pocket-mobile-bar details');
 const argon=family==='r6'||family==='r6-argon-20261103';
 const visible=cockpit?.textContent?.includes('Exit cockpit');
 const aircraftFocus=(!controlsWorkspace?.dataset.vehicleControls||controlsWorkspace.dataset.vehicleControls==='aircraft')&&!document.documentElement.dataset.boatFocus;
 const enabled=!!(argon&&aircraftFocus&&visible&&deck?.hidden&&look&&menu&&document.body.classList.contains('pocket-mobile-watch'));
 if(document.body.classList.contains('pocket-mobile-argon-cockpit')!==enabled)document.body.classList.toggle('pocket-mobile-argon-cockpit',enabled);
 if(enabled&&!docked){menu.append(look);docked=true;}
 if(!enabled&&docked){marker.after(look);docked=false;}
 if(instruments.length){
  const present=enabled;
  if(strip.hidden===present){
   for(const {node,marker} of instruments)if(present)strip.append(node);else marker.after(node);
   strip.hidden=!present;
  }
 }
}
document.addEventListener('vtx-aircraft-state',({detail})=>{family=detail?.observation?.configuration?.airframe_variant;update();});
if(cockpit)new MutationObserver(update).observe(cockpit,{childList:true,characterData:true,subtree:true});
new MutationObserver(update).observe(document.body,{attributes:true,attributeFilter:['class']});
if(controlsWorkspace)new MutationObserver(update).observe(controlsWorkspace,{attributes:true,attributeFilter:['data-vehicle-controls']});
document.addEventListener('vtx-vehicle-focus',update);
