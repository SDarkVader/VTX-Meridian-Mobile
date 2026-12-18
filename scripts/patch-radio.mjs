export function patchRadio(radio){
   const visibility="panel.hidden = !inCockpit || prefs.hidden === true;";
   const volume="(inCockpit ? 1 : OUTSIDE_LEVEL)";
   const mounting="const refresh = () => {";
   const trackSelection="tracks = list.sort((a, b) => a.name.localeCompare(b.name));";
   if(![visibility,volume,mounting,trackSelection].every(anchor=>radio.includes(anchor)))throw Error('Unexpected approved radio source');
   const media="const pocketRadioMobile = matchMedia(new URLSearchParams(location.search).get('mobile')==='1'?'all':'(max-width: 800px), (pointer: coarse)');";
   radio=media+"\n"+radio.replace(volume,"(pocketRadioMobile.matches || inCockpit ? 1 : OUTSIDE_LEVEL)")
     .replace(visibility,"panel.hidden = pocketRadioMobile.matches ? prefs.hidden !== false : (!inCockpit || prefs.hidden === true);")
     .replace("String(prefs.hidden !== true)","String(pocketRadioMobile.matches ? !panel.hidden : prefs.hidden !== true)")
     .replace("prefs.hidden = prefs.hidden !== true;", "prefs.hidden = pocketRadioMobile.matches ? !panel.hidden : prefs.hidden !== true;")
     .replace("  show();\n  refresh();", "  pocketRadioMobile.addEventListener('change', () => {refresh(); if(ctx)applyLevel();});\n  show();\n  refresh();")
     .replace(trackSelection,"const playing = tracks[index]?.name;\n    "+trackSelection+"\n    if(pocketRadioMobile.matches && on && url && playing){const current=tracks.findIndex(item=>item.name===playing);if(current>=0){index=current;show();return;}}");
   return radio;
}
