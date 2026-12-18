// Disposable Pocket browser patch. Keep the Meridian helm on the selected world.
// The existing Vercel owner gate must still front the harbour endpoints.
export function patchRicochetPocketApp(source){
 const pairs=[
  [
   "  harbourControls.panel.scrollIntoView({block:'nearest'});",
   `  if (document.body.classList.contains('pocket-mobile-watch')) {
    // Let the vehicle picker close and restore focus first. The top of the
    // page contains the helm and its compact Vehicle / Mission / View / Radio bar.
    requestAnimationFrame(()=>{if(boatViewId===boat.id)window.scrollTo({top:0,behavior:'instant'});});
   } else harbourControls.panel.scrollIntoView({block:'nearest'});`
  ],
  [
   "if(cockpit){const state=harbourControls.state,boat=state?.boats?.find(b=>b.id===id);if(boat)updateBoatAvionics(rig,boat,state,now);}",
   `if(cockpit){
    const state=harbourControls.state,boat=state?.boats?.find(b=>b.id===id);
    const mobileHelm=document.body.classList.contains('pocket-mobile-watch')&&id.startsWith('ricochet-');
    if(boat&&(!mobileHelm||state.available===true))updateBoatAvionics(rig,boat,state,now);
    else if(mobileHelm&&rig.avionics)rig.avionics.root.visible=false;
   }`
  ],
  ["const revealReady=harpieFrameReady||startupFrameReady(",
   "const verifiedBoat=boatViewId&&!replayFrames&&!worldUnavailable&&worldMatches(world,harbourEnvironment)&&harbourControls.state?.selectedId===boatViewId&&harbourLayer?.boats.get(boatViewId)?.bodies.get('airframe')?.visible&&harbourLayer?.boats.get(boatViewId)?.root.visible; if(verifiedBoat&&model)model.visible=false; const revealReady=verifiedBoat||harpieFrameReady||startupFrameReady("],
  ["boat.variant+' · '+boat.speed_mps.toFixed(2)", "(boat.model_revision||boat.variant)+' · '+boat.speed_mps.toFixed(2)"],
  ["api:(path,body)=>api(path+'?airport=true',body)","api:(path,body)=>api(path+'?airport='+(world?.environment!=='vaderland-33-meridian'),body)"],
  ["onState:(state,options)=>{if(boatViewId","onState:(state,options)=>{document.dispatchEvent(new CustomEvent('vtx-pocket:ricochet-view',{detail:state}));if(boatViewId"],
  ["if(profile&&airport.environment!==HARPIE_WORLD)","if(profile&&airport.environment!==HARPIE_WORLD&&airport.environment!=='vaderland-33-meridian')"],
  ["api('/api/harbour/model?airport=true&boatId='+encodeURIComponent(boatId))","api('/api/harbour/model?airport='+(w.environment!=='vaderland-33-meridian')+'&boatId='+encodeURIComponent(boatId))",2],
 ];
 for(const [before,after,count=1] of pairs){
  if(source.split(before).length!==count+1)throw Error('Ricochet upstream changed; refusing to patch');
  source=source.replaceAll(before,after);
 }
 return source;
}
