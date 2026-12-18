import {createViewAttitude} from './phantom-primary-flight.js?v=3';
import {ricochetReadings} from './ricochet-readings.mjs';
const cockpit=document.getElementById('cockpit'), viewport=document.getElementById('viewport');
const look=document.getElementById('cockpit-look'),lookMarker=document.createComment('return Ricochet camera buttons');
if(look)look.before(lookMarker);
let lookDocked=false;
const workspace=document.querySelector('.controls-panel');
const strip=document.createElement('section');strip.id='ricochet-mobile-strip';strip.hidden=true;strip.setAttribute('aria-label','Ricochet helm instruments');
const fields=['Boat speed','Heading','Fuel','Under keel','Berth'].map(label=>{
  const cell=document.createElement('div'), title=document.createElement('span'), value=document.createElement('strong');
  title.textContent=label;cell.append(title,value);strip.append(cell);return value;
});
const attitude=document.createElement('div');attitude.id='ricochet-mobile-attitude';attitude.hidden=true;
const ladder=document.createElement('canvas');ladder.hidden=true;ladder.setAttribute('role','img');
const text=document.createElement('output');text.setAttribute('aria-label','Ricochet trim and heel');
attitude.append(ladder,text);viewport?.append(attitude,strip);
const marker=createViewAttitude(ladder);
let fleet=null,expiry;
const show=(value,n,unit)=>Number.isFinite(value)?(Math.abs(value)<.05?0:value).toFixed(n)+unit:'—';
function refresh(){
 const focus=document.documentElement.dataset.boatFocus;
 const active=!!(focus?.startsWith('ricochet-')&&workspace?.dataset.vehicleControls==='boat'&&cockpit?.textContent?.includes('Exit cockpit')&&document.body.classList.contains('pocket-mobile-watch'));
 if(document.body.classList.contains('pocket-mobile-ricochet-helm')!==active)document.body.classList.toggle('pocket-mobile-ricochet-helm',active);
 const menu=document.querySelector('#pocket-mobile-bar details');
 if(active&&menu&&look&&!lookDocked){menu.append(look);lookDocked=true;}
 if(!active&&lookDocked){if(menu?.contains(look))lookMarker.after(look);lookDocked=false;}
 strip.hidden=!active;
 const a=active?ricochetReadings(fleet,focus):null, values=[show(a?.speed,1,' m/s'),a?.heading==null?'—':String(a.heading).padStart(3,'0')+'°',show(a?.fuel,2,' kg'),show(a?.underKeel,2,' m'),a?a.moored?'Moored':'Clear':'—'];
 fields.forEach((node,i)=>{if(node.textContent!==values[i])node.textContent=values[i];});
 attitude.hidden=!(a&&a.trim!==null&&a.heel!==null);
 const trimText=show(a?.trim,1,'°'),heelText=show(a?.heel,1,'°');
 marker.update({pitch:a?.trim??null,bank:a?.heel??null,pitchDegrees:trimText,bankDegrees:heelText});
 ladder.setAttribute('aria-label','Vessel attitude. Trim '+trimText+'. Heel '+heelText+'.');
 const readout='Trim '+trimText+'  Heel '+heelText;if(text.textContent!==readout)text.textContent=readout;
}
document.addEventListener('vtx-pocket:ricochet-view',e=>{fleet=e.detail?.available===true?e.detail:null;clearTimeout(expiry);expiry=setTimeout(()=>{fleet=null;refresh();},2200);refresh();});
document.addEventListener('vtx-vehicle-focus',refresh);
for(const [node,options] of [[cockpit,{childList:true,subtree:true,characterData:true}],[workspace,{attributes:true,attributeFilter:['data-vehicle-controls']}],[document.body,{attributes:true,attributeFilter:['class']}]])
 if(node)new MutationObserver(refresh).observe(node,options);
