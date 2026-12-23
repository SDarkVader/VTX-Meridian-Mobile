const prefix='/api/voice-seat/';
const requestDeadlineMs=3000;
const idlePollMs=1200;
const waitingPollMs=250;
let status, busy=false, enabled=false, lastError='', refreshId=0, appliedRefreshId=0;
let pollTimer, pollPeriod, polling=false;
let button, feedback;
const head=new URL(location.href);
const canRun=head.protocol==='https:'&&document.body.classList.contains('vtx-pocket');
const send=async(path,body={})=>{
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),requestDeadlineMs);
  try{
    const result=await fetch(prefix+path,{method:'POST',credentials:'same-origin',cache:'no-store',
      signal:controller.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    if(!result.ok)throw Error('Voice seat request refused');
    return await result.json();
  }finally{
    clearTimeout(timeout);
  }
};
export function seatUi(s){
  if(!s?.active)return {hidden:true};
  if(s.ai_armed)return {label:'Take back control',path:'toggle',authority:'manual',disabled:false};
  if(s.authority!=='manual')return {label:'AI seat unavailable',disabled:true};
  if(s.linked)return {label:'Give AI control',path:'toggle',authority:'colin',disabled:false};
  if(s.can_reshare)return {label:'Share again',path:'observe-grant',disabled:false};
  if(s.instrument_delivered)return {label:'Instruments shared',disabled:true};
  return s.reading
    ?{label:'Waiting for AI',disabled:true,pollMs:waitingPollMs}
    :{label:'Share instruments',path:'observe-grant',disabled:false};
}
export function seatPayload(view,s){
  if(view.path==='toggle')return {run_id:s.run_id,epoch:s.epoch,authority:view.authority};
  if(view.path==='observe-grant'&&Number.isInteger(s.clock_epoch))
    return {run_id:s.run_id,epoch:s.epoch,clock_epoch:s.clock_epoch};
  return {};
}
export function placeEngineSlot(row,engine){
  if(!row||!engine)return false;
  if(engine.parentElement===row)return row.children.length===8&&row.lastElementChild===engine;
  if(row.children.length!==7)return false;
  row.append(engine);
  return true;
}
function mount(){
  const row=document.getElementById('pocket-phantom-one-tap');
  if(!row||!enabled)return;
  if(button?.parentElement!==row){
    button=document.createElement('button');button.type='button';button.id='pocket-voice-seat';
    row.dataset.voiceControls='1';row.append(button);
    button.addEventListener('click',async(event)=>{
      if(!event.isTrusted||busy)return;
      const view=seatUi(status);
      if(!view.path||view.disabled)return;
      await act(view.path,seatPayload(view,status));
    });
    feedback=document.createElement('span');feedback.className='pocket-voice-feedback';
    feedback.setAttribute('role','status');feedback.hidden=true;
    row.after(feedback);
  }
  const view=seatUi(status);
  row.dataset.voiceControls=view.hidden?'0':'1';
  row.dataset.voiceEngine=placeEngineSlot(row,document.getElementById('ph-pocket-engine-switch'))?'1':'0';
  button.hidden=!!view.hidden;
  button.disabled=busy||!!view.disabled;
  button.textContent=view.label??'AI pilot';
  button.setAttribute('aria-label',button.textContent);
  feedback.textContent=lastError;
  feedback.hidden=!lastError;
}
function syncStatusPoll(){
  const period=seatUi(status).pollMs??idlePollMs;
  if(period===pollPeriod)return;
  clearInterval(pollTimer);
  pollPeriod=period;
  pollTimer=setInterval(async()=>{
    if(busy||polling||document.hidden)return;
    polling=true;
    try{await refresh();}
    finally{polling=false;}
  },period);
}
async function refresh(){
  const id=++refreshId;
  try{
    const next=await send('ui-status');
    // A reply can be useful while a newer request is still in flight.
    if(id<=appliedRefreshId)return;
    appliedRefreshId=id;
    if(status?.run_id!==next.run_id||lastError==='AI seat unavailable')lastError='';
    status=next;
    enabled=true;
  }catch{
    if(id<=appliedRefreshId)return;
    appliedRefreshId=id;
    if(!enabled)return;
    status=null;lastError='AI seat unavailable';
  }
  mount();
  syncStatusPoll();
}
async function act(path,payload){
  appliedRefreshId=++refreshId;
  busy=true;lastError='';mount();
  try{
    const reply=await send(path,payload);
    if(path==='toggle')status=reply;
    else await refresh();
  }catch(error){
    lastError=error?.name==='AbortError'?'Seat action timed out':'AI seat request refused';
    mount();
    // The server may have applied the request even if the browser saw no reply.
    await refresh();
  }finally{
    busy=false;
    mount();
    syncStatusPoll();
  }
}
if(canRun){
  await refresh();
  document.addEventListener('vtx-aircraft-state',mount);
  syncStatusPoll();
}
