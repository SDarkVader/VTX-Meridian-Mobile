const prefix='/api/voice-seat/';
let status, busy=false, enabled=false, lastError='';
let button, approval, proposalText, approve, feedback;
const head=new URL(location.href);
const canRun=head.protocol==='https:'&&document.body.classList.contains('vtx-pocket');
const send=async(path,body={})=>{
  const result=await fetch(prefix+path,{method:'POST',credentials:'same-origin',cache:'no-store',
    headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(!result.ok)throw Error('Voice seat request refused');
  return result.json();
};
export function seatUi(s){
  if(!s?.active)return {hidden:true};
  if(s.ai_armed)return {label:'Take back control',path:'toggle',authority:'manual',disabled:false};
  if(s.authority!=='manual')return {label:'AI seat unavailable',disabled:true};
  if(s.linked)return {label:'Give AI control',path:'toggle',authority:'colin',disabled:false};
  return s.reading
    ?{label:'Waiting for AI',disabled:true}
    :{label:'Share instruments',path:'observe-grant',disabled:false};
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
      const payload=view.path==='toggle'?{run_id:status.run_id,epoch:status.epoch,authority:view.authority}:{};
      await act(view.path,payload);
    });
    approval=document.createElement('div');approval.id='pocket-voice-approval';approval.hidden=true;
    proposalText=document.createElement('span');
    approve=document.createElement('button');approve.type='button';approve.textContent='Approve input';
    approve.addEventListener('click',async(event)=>{
      const p=status?.proposal;
      if(event.isTrusted&&!busy&&p&&status.ai_armed)await act('approve',{approval_ticket:p.approval_ticket,controls:p.controls});
    });
    approval.append(proposalText,approve);
    feedback=document.createElement('span');feedback.className='pocket-voice-feedback';
    feedback.setAttribute('role','status');feedback.hidden=true;
    row.after(approval,feedback);
  }
  const view=seatUi(status);
  row.dataset.voiceControls=view.hidden?'0':'1';
  button.hidden=!!view.hidden;
  button.disabled=busy||!!view.disabled;
  button.textContent=view.label??'AI pilot';
  button.setAttribute('aria-label',button.textContent);
  approval.hidden=!status?.ai_armed||!status?.proposal;
  approve.disabled=busy;
  if(!approval.hidden)proposalText.textContent=Object.entries(status.proposal.controls).map(([name,value])=>name+' '+value).join(', ');
  feedback.textContent=lastError;
  feedback.hidden=!lastError;
}
async function refresh(){
  try{
    status=await send('ui-status');
    enabled=true;
  }catch{
    if(!enabled)return;
    status=null;lastError='AI seat unavailable';
  }
  mount();
}
async function act(path,payload){
  busy=true;lastError='';mount();
  try{await send(path,payload);}catch{lastError='AI seat request refused';}
  finally{await refresh();busy=false;mount();}
}
if(canRun){
  await refresh();
  if(enabled){
    document.addEventListener('vtx-aircraft-state',mount);
    setInterval(()=>{if(!busy&&!document.hidden)void refresh();},1200);
  }
}
