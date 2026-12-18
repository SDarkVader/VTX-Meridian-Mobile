// Separate mobile-only layout candidate. Move the original controls rather than cloning handlers.
export function compactMobileHeader(header=document.querySelector('header')){
 const bar=header?.querySelector('#pocket-mobile-bar');
 const view=bar?.querySelector(':scope > details');
 const get=id=>document.getElementById(id);
 const chooser=get('models'),radio=get('game-radio'),status=get('view-sync'),environment=get('environment-switch');
 const mission=header?.querySelector('[aria-controls="mission-drawer"]');
 if(!bar||!view||!chooser||!radio||!status||!environment||!mission||bar.dataset.compactMounted)return false;
 bar.dataset.compactMounted='1';
 const info=document.createElement('div'),groups=document.createElement('div');
 info.id='pocket-compact-info';groups.id='pocket-compact-secondary';
 info.hidden=groups.hidden=true;bar.prepend(info);view.append(groups);
 const slots=[
  [status,info],[environment,info],[chooser,bar],[mission,bar],
  [header.querySelector('.workspace-tabs'),groups],[header.querySelector('.workspace-pages'),groups],
  [get('cockpit'),groups],[get('camera'),groups],[header.querySelector('.status'),groups],
 ].filter(([element])=>element).map(([element,to])=>{
   const marker=document.createComment('compact header · '+(element.id||element.className));
   element.before(marker);return {element,to,marker};
 });
 const media=matchMedia(new URLSearchParams(location.search).get('mobile')==='1'?'all':'(max-width: 800px), (pointer: coarse)');
 function apply(){
  const enabled=media.matches;
  header.classList.toggle('pocket-compact-header',enabled);
  info.hidden=groups.hidden=!enabled;
  for(const {element,to,marker} of slots){
   if(enabled&&element.parentElement!==to)to.append(element);
   if(!enabled&&marker.nextSibling!==element)marker.after(element);
  }
  if(enabled)status.title=status.textContent;
 }
 new MutationObserver(()=>{if(media.matches)status.title=status.textContent;}).observe(status,{subtree:true,characterData:true,childList:true});
 media.addEventListener('change',()=>queueMicrotask(apply));
 apply();return true;
}
const start=()=>{
 const h=document.querySelector('header');if(!h||compactMobileHeader(h))return;
 const watch=new MutationObserver(()=>{if(compactMobileHeader(h))watch.disconnect();});
 watch.observe(h,{childList:true,subtree:true});
};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else queueMicrotask(start);
