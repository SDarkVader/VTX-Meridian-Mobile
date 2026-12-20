async function openPocketWorld(){
 const el=document.documentElement;
 el.dataset.pocketScene='loading';
 const attemptDelays=[0,400,1000,2200];
 async function getWorldData(path,attempt) {
   const world=path==='/api/world', label=world?'Meridian scene':'telemetry';
   const controller=new AbortController();
   const suffix=attempt?' (attempt '+(attempt+1)+'/'+attemptDelays.length+')':'';
   let phase='Requesting',seconds=0;
   const report=()=>{$('loading').textContent=phase+' '+label+suffix+'…'+(seconds?' '+seconds+' s':'');};
   const abort=()=>controller.abort();
   let deadline=setTimeout(abort,world?20000:12000);
   const pulse=setInterval(()=>{seconds++;report();},1000);
   try {
     report();
     const response=await fetch(path,{cache:'no-store',signal:controller.signal});
     clearTimeout(deadline);
     if(response.status===401||response.status===403)throw Object.assign(new Error('This preview needs a new sign-in'),{signIn:true});
     if(!response.ok)throw Object.assign(new Error('Preview returned HTTP '+response.status),{retryable:response.status===408||response.status===429||response.status>=500});
     phase='Receiving';seconds=0;report();
     deadline=setTimeout(abort,world?90000:12000);
     return await response.json();
   }catch(error){
     if(error.signIn||error.retryable!==undefined)throw error;
     const timed=controller.signal.aborted||error.name==='TimeoutError'||error.name==='AbortError';
     if(timed||error.name==='TypeError'||error.name==='SyntaxError'){
       const reason=timed?' timed out':error.name==='SyntaxError'?' returned incomplete or invalid JSON':' was interrupted';
       throw Object.assign(new Error(phase+' '+label+reason),{retryable:true});
     }
     throw error;
   }finally{clearTimeout(deadline);clearInterval(pulse);}
 }
 for(let i=0;i<attemptDelays.length;i++){
   if(attemptDelays[i]) {
     $('loading').textContent='Reconnecting to Meridian…';
     await new Promise(resolve=>setTimeout(resolve,attemptDelays[i]));
   }
   try{
     const view=await getWorldData('/api/view',i);
     if(!view?.environment?.displayed_world_sha256)throw Object.assign(new Error('Waiting for the verified Meridian scene'),{retryable:true});
     const w=await getWorldData('/api/world',i);
     if(!worldMatches(w,view.environment))throw Error('The preview and solver report different worlds');
     return {view,w};
   }catch(error){if(!error.retryable||i===attemptDelays.length-1)throw error;}
 }
}
