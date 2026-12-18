// Applies only to a disposable Pocket browser build; not part of either approved layout.
const patches=[
 ["if(vehicleWorkspace.mode!=='harpie')return;",
  "if(vehicleWorkspace.mode!=='harpie')return; document.dispatchEvent(new CustomEvent('vtx-pocket:harpie-view',{detail:view}));"],
 ['const harpieFrameReady=viewingHarpie&&world?.environment===HARPIE_WORLD&&!worldUnavailable;',
  'const harpieFrameReady=viewingHarpie&&worldMatches(world,harpieControls.view?.environment)&&!worldUnavailable;']
];
export function patchHarpiePocketApp(source){
 for(const [before,after] of patches){
  if(source.split(before).length!==2)throw Error('Harpie upstream changed; refusing to patch');
  source=source.replace(before,after);
 }
 return source;
}
