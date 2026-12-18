import {createViewAttitude} from './phantom-primary-flight.js?v=3';
(() => {
// Harpie-only presentation candidate. Source values are the game's Harpie packet.
const cockpit=document.getElementById('cockpit'), look=document.getElementById('cockpit-look');
const workspace=document.querySelector('.controls-panel'), viewport=document.getElementById('viewport');
const units=[['Clearance','m'],['Airspeed','m/s'],['Vertical speed','m/s'],['Heading','°'],['Fuel','kg']];
const strip=document.createElement('section');strip.id='harpie-mobile-flight-strip';strip.setAttribute('aria-label','Harpie flight instruments');strip.hidden=true;
const fields=units.map(([label,unit])=>{
 const cell=document.createElement('div'), title=document.createElement('span'), value=document.createElement('strong'), suffix=document.createElement('small');
 title.textContent=label;value.textContent='—';suffix.textContent=unit;cell.append(title,value,suffix);strip.append(cell);return value;
});
let marker=null, docked=false, last=null, timer=null;
if(look){marker=document.createComment('return Harpie View controls');look.before(marker);}
const attitude=document.createElement('div');attitude.id='harpie-mobile-attitude';attitude.hidden=true;
const ladder=document.createElement('canvas');ladder.hidden=true;ladder.setAttribute('role','img');
const angles=document.createElement('output');angles.setAttribute('aria-label','Harpie pitch and bank');
attitude.append(ladder,angles);
viewport?.append(attitude,strip);
const instrument=createViewAttitude(ladder);
function update(){
 const menu=document.querySelector('#pocket-mobile-bar details'), focused=workspace?.dataset.vehicleControls==='harpie';
 const on=!!(focused&&look&&menu&&document.body.classList.contains('pocket-mobile-watch')&&cockpit?.textContent?.includes('Exit cockpit'));
 if(document.body.classList.contains('pocket-mobile-harpie-cockpit')!==on)document.body.classList.toggle('pocket-mobile-harpie-cockpit',on);
 strip.hidden=!on;
 if(on&&!docked){menu.append(look);docked=true;}
 if(!on&&docked){if(menu?.contains(look))marker.after(look);docked=false;}
 if(!focused)last=null;
 const o=last?.observation, n=(v,k)=>Number.isFinite(v)?v.toFixed(k):'—';
 const heading=o?.roll_pitch_heading_deg?.[2];
 const values=[n(last?.harpie?.clearance_m,2),n(o?.airspeed_mps,1),n(o?.gnss_velocity_mps?.[2],2),Number.isFinite(heading)?String((Math.round(heading)%360+360)%360).padStart(3,'0'):'—',n(o?.fuel_kg,2)];
 fields.forEach((f,i)=>{if(f.textContent!==values[i])f.textContent=values[i];});
 const raw=o?.roll_pitch_heading_deg, pitch=raw?.[1], bank=raw?.[0];
 const usable=on&&Number.isFinite(pitch)&&Math.abs(pitch)<=90&&Number.isFinite(bank)&&Math.abs(bank)<=180;
 attitude.hidden=!usable;
 const clean=x=>Math.abs(x)<.05?0:x;
 const pitchText=usable?clean(pitch).toFixed(1)+'°':'—';
 const bankText=usable?clean(bank).toFixed(1)+'°':'—';
 instrument.update({pitch:usable?pitch:null,bank:usable?bank:null,pitchDegrees:pitchText,bankDegrees:bankText});
 const caption='P '+pitchText+'  B '+bankText;
 if(angles.textContent!==caption)angles.textContent=caption;
}
document.addEventListener('vtx:harpie-focus',e=>{if(!e.detail)last=null;update();});
document.addEventListener('vtx-pocket:harpie-view',e=>{
 const view=e.detail;
 if(view?.observation?.configuration?.airframe_variant!=='harpie-zipline-concept')return;
 last=view;
 clearTimeout(timer);timer=setTimeout(()=>{last=null;update();},2200);
 update();
});
if(cockpit)new MutationObserver(update).observe(cockpit,{childList:true,subtree:true,characterData:true});
if(workspace)new MutationObserver(update).observe(workspace,{attributes:true,attributeFilter:['data-vehicle-controls']});
new MutationObserver(update).observe(document.body,{attributes:true,attributeFilter:['class']});

})();
