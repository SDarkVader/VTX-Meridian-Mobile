const mobile=matchMedia(new URLSearchParams(location.search).get('mobile')==='1'?'all':'(max-width: 800px), (pointer: coarse)');
const values={frames:[],rtt:[],packets:[]};
const enabled=new URLSearchParams(location.search).get('timing')==='1';
let lastFrame=null,lastPacket=null,lastSample=null,missed=0,lastRun=null;
function record(list,n){if(!Number.isFinite(n)||n<0)return;if(list.length>=180)list.shift();list.push(n);}
function resetGaps(){lastFrame=lastPacket=lastSample=null;}
if(enabled){
  globalThis.vtxPocketTiming={
    frame(now){if(document.hidden)return;if(lastFrame!==null)record(values.frames,now-lastFrame);lastFrame=now;},
    poll(ms,packet,at){
      if(document.hidden)return;
      if(!packet){missed++;return;}
      record(values.rtt,ms);
      const t=packet.observation?.t_s;
      if(lastRun!==packet.run_id){lastRun=packet.run_id;lastPacket=lastSample=null;}
      if(Number.isFinite(t)&&t!==lastSample&&packet.active&&!packet.paused){
        if(lastPacket!==null)record(values.packets,at-lastPacket);
        lastPacket=at;lastSample=t;
      }
    }
  };
  document.addEventListener('visibilitychange',resetGaps);
}
// The Android file picker can background the page. Abort that old poll and
// fetch a fresh frame on return; never spin a second independent polling loop.
globalThis.vtxPocketFeed=function startPocketFeed(onView,onError){
  let timer, current=null, generation=0;
  function poll(){
    if(document.hidden||current)return;
    const request=new AbortController(), epoch=generation;
    current=request;
    const timeout=setTimeout(()=>request.abort('timeout'),6000);
    const start=performance.now();
    void (async()=>{
      try{
        const response=await fetch('/api/view',{cache:'no-store',signal:request.signal});
        if(!response.ok)throw Error('Preview status '+response.status);
        const packet=await response.json();
        if(epoch!==generation||document.hidden)return;
        const now=performance.now();
        globalThis.vtxPocketTiming?.poll(now-start,packet,now);onView(packet);
      }catch{
        if(epoch!==generation||document.hidden)return;
        globalThis.vtxPocketTiming?.poll(0,null,performance.now());onError();
      }finally{
        clearTimeout(timeout);
        if(current===request)current=null;
        if(epoch===generation&&!document.hidden)timer=setTimeout(poll,mobile.matches ? 200 : 400);
      }
    })();
  }
  function resume(){
    clearTimeout(timer);
    if(document.hidden){
      generation++;current?.abort('backgrounded');current=null;
    }else poll();
  }
  document.addEventListener('visibilitychange',resume);
  addEventListener('pageshow',resume);addEventListener('focus',resume);addEventListener('online',resume);
  document.addEventListener('change',e=>{if(e.target?.type==='file')resume();},true);
  resume();
};
function p95(a){return a.length?Math.round([...a].sort((x,y)=>x-y)[Math.ceil(.95*a.length)-1]):'–';}
function mount(){
  const header=document.querySelector('header'), toolbar=document.getElementById('view-tools'), radio=document.getElementById('game-radio');
  if(!header||!toolbar||!radio)return;
  const dock=document.createElement('div'); dock.id='pocket-mobile-bar';dock.hidden=true;
  const menu=document.createElement('details');const label=document.createElement('summary');
  label.textContent='View';menu.append(label);dock.append(menu);
  const status=document.getElementById('view-sync');
  const radioPanel=document.getElementById('cockpit-radio');
  const look=document.getElementById('cockpit-look'), take=document.getElementById('phantom-cockpit-take');
  const deck=document.getElementById('phantom-cockpit');
  const nodes=[[toolbar,menu],[radio,dock],...(status?[[status,dock]]:[]),...(radioPanel?[[radioPanel,dock]]:[])].map(([node,to])=>{
    const marker=document.createComment('restore '+node.id);node.before(marker);return {node,to,marker};
  });
  header.append(dock);
  const cockpitNodes=[[look,menu],[take,dock]].filter(([node])=>node).map(([node,to])=>{
    const marker=document.createComment('restore '+node.id);node.before(marker);return {node,to,marker};
  });
  function positionCockpitControls(){
    const inMobilePhantom=mobile.matches && deck && !deck.hidden;
    for(const {node,to,marker} of cockpitNodes){
      if(inMobilePhantom && node.parentNode!==to)to.append(node);
      else if(!inMobilePhantom && marker.nextSibling!==node)marker.after(node);
    }
  }
  if(deck)new MutationObserver(positionCockpitControls).observe(deck,{attributes:true,attributeFilter:['hidden']});
  if(enabled){
    const timing=document.createElement('output');timing.id='pocket-timing';timing.setAttribute('aria-label','Browser performance diagnostics');const workspace=document.querySelector('main');(workspace??header).after(timing);
    function update(){timing.value=`p95 · frames ${p95(values.frames)} ms · request ${p95(values.rtt)} ms · fresh samples ${p95(values.packets)} ms · missed ${missed}`;}
    update();setInterval(()=>{if(!document.hidden)update();},1000);
  }
  function change(){
    const narrow=mobile.matches;
    document.body.classList.toggle('pocket-mobile-watch',narrow);
    dock.hidden=!narrow;
    for(const {node,to,marker} of nodes)if(narrow)to.append(node);else marker.after(node);
    positionCockpitControls();
    if(!narrow)menu.open=false;
  }
  mobile.addEventListener('change',change);change();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else queueMicrotask(mount);
