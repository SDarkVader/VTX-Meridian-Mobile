import {patchSceneLoader} from './patch-scene-loader.mjs';
import { spawnSync } from 'node:child_process';
import { cp, lstat, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const [source,destination,...extra]=process.argv.slice(2);
if(!source||!destination||extra.length)throw Error('Usage: stage-azure-voice-view.mjs <pinned R10 public> <new output>');
const output=resolve(destination), here=dirname(fileURLToPath(import.meta.url));
await lstat(output).then(()=>{throw Error('Output already exists');},e=>{if(e.code!=='ENOENT')throw e;});
const temp=await mkdtemp(join(dirname(output),'.meridian-voice-view-'));
const candidate=join(temp,'public');
try{
  const built=spawnSync(process.execPath,[join(here,'stage-ecu-view.mjs'),resolve(source),candidate],{stdio:'inherit'});
  if(built.status!==0)throw Error('Pinned ECU view staging failed');
  const page=join(candidate,'index.html');
  const html=await readFile(page,'utf8');
  if(html.split('</head>').length!==2)throw Error('Expected one pinned head tag');
  for(const path of ['pocket-voice-seat.css','pocket-voice-seat.mjs','pocket-chase-camera.mjs','pocket-engine-switch.mjs','pocket-motion.mjs','pocket-forest.mjs','pocket-rpm.mjs','pocket-cockpit-pose.mjs','pocket-flight-layout.css'])
    await cp(join(here,'../voice-ui',path),join(candidate,path),{force:false,errorOnExist:true});
  const cockpit=join(candidate,'phantom-controls.js');
  const controls=await readFile(cockpit,'utf8');
  const anchors=[
    ['    disengage,', `    disengage,
    acceptPocketManualRun(runId){
      if(!pocket||!runId||lastView?.run_id!==runId||!cockpitAvailable())return false;
      engage();
      if(el.dataset.pocketAdvanced!=='true')el.querySelector('#ph-take').textContent='More manual controls';
      return true;
    },`],
    ["  const optimisticFields=new Set();","  const optimisticFields=new Set();\n  const pocketRangeDrags=new Map(),pocketRangeReceipts=new Map();\n  if(pocket){\n    const release=event=>pocketRangeDrags.delete(event.pointerId);\n    window.addEventListener('pointerup',release,true);\n    window.addEventListener('pointercancel',release,true);\n    window.addEventListener('blur',()=>pocketRangeDrags.clear());\n  }\n  function holdPocketRangeReadback(input,v,now=performance.now()){\n    if(!pocket)return false;\n    if([...pocketRangeDrags.values()].includes(input))return true;\n    const field=input.dataset.liveField,receipt=pocketRangeReceipts.get(field);\n    if(!receipt)return false;\n    const sample=v.observation?.t_s;\n    if(receipt.run!==v.run_id||now>=receipt.until||(Number.isFinite(sample)&&sample>=receipt.applyAt)){pocketRangeReceipts.delete(field);return false;}\n    return true;\n  }"],
    ["if(pocket)setAdvanced(false);engaged=false;","if(pocket){setAdvanced(false);pocketRangeDrags.clear();pocketRangeReceipts.clear();}engaged=false;"],
    ["        input.addEventListener('input',()=>pocketSnapNeutral(input),{capture:true});","        input.addEventListener('pointerdown',event=>pocketRangeDrags.set(event.pointerId,input));\n        input.addEventListener('lostpointercapture',event=>pocketRangeDrags.delete(event.pointerId));\n        input.addEventListener('input',()=>pocketSnapNeutral(input),{capture:true});"],
    ["      if(engaged&&engagedRun===v.run_id){accepted=response;rejected=false;}}","      if(engaged&&engagedRun===v.run_id){\n        accepted=response;rejected=false;\n        if(pocket&&response?.accepted===true&&Number.isFinite(response.apply_t_s)){\n          const receipt={run:v.run_id,applyAt:response.apply_t_s,until:performance.now()+1500};\n          for(const field of Object.keys(ticket.patch))pocketRangeReceipts.set(field,receipt);\n        }\n      }}"],
    ["if(!dirty&&!pending)for(const input of el.querySelectorAll('[data-live-field]')){",
     "for(const input of el.querySelectorAll('[data-live-field]')){\n          // A Roll edit must not hide confirmed power after a switch start.\n          if((dirty||pending)&&(!pocket||input.dataset.liveField!=='engine'||optimisticFields.has('engine')))continue;\n          "],
    ["if(value!=null&&document.activeElement!==input){input.value=value;input.parentElement.querySelector('output').value=Number(value).toFixed(2);}","if(value!=null&&document.activeElement!==input&&!holdPocketRangeReadback(input,v)){input.value=value;input.parentElement.querySelector('output').value=Number(value).toFixed(2);}"],
    ["const cmd={schema:'phantom-fbw-1',engine:1,collective:0", "const cmd={schema:'phantom-fbw-1',engine:pocket?0:1,collective:0"],
    ["['engine',0,1,0.05,1]", "['engine',0,1,0.05,0]"],
    ['    const s=el.querySelector(\'#ph-sliders\');', `    const s=el.querySelector('#ph-sliders');
    if(pocket){
      const switchButton=document.createElement('button');
      switchButton.type='button';switchButton.id='ph-pocket-engine-switch';
      switchButton.setAttribute('role','switch');
      switchButton.textContent='Engine unavailable';switchButton.disabled=true;
      switchButton.addEventListener('click', event=>{
        const state=engineSwitchModel(lastView,cockpitAvailable(),dirty||pending||accepted?.apply_t_s>lastView?.observation?.t_s);
        if(requestEngineSwitch(event,state,queuePatch))switchButton.disabled=true;
      });
      s.before(switchButton);
    }`],
    ["      if(t.command){", `      const engineSwitch=el.querySelector('#ph-pocket-engine-switch');
      if(engineSwitch){
        const available=cockpitAvailable();
        const waiting=dirty||pending||accepted?.apply_t_s>v.observation?.t_s;
        const state=engineSwitchModel(v,available,waiting);
        const enginePending=optimisticFields.has('engine')&&cmd.engine!==t.command?.engine;
        engineSwitch.setAttribute('aria-busy',String(available&&waiting&&!enginePending));
        engineSwitch.textContent=state.label;
        engineSwitch.setAttribute('aria-checked',String(state.on));
        engineSwitch.disabled=!state.enabled;
      }
      if(t.command){`],
  ];
  let switched=controls;
  for(const [anchor,replacement] of anchors){
    if(switched.split(anchor).length!==2)throw Error('Pinned Engine UI anchor changed');
    switched=switched.replace(anchor,replacement);
  }
  await writeFile(cockpit,["import {engineSwitchModel,requestEngineSwitch} from '/pocket-engine-switch.mjs';",switched].join(String.fromCharCode(10)));
  const app=join(candidate,'app.js');
  const verified=await readFile(app,'utf8');
  const js=await patchSceneLoader(verified);
  function replaceOnce(source,anchor,replacement) {
    if (source.split(anchor).length !== 2) throw Error('Expected one pinned exterior view anchor');
    return source.replace(anchor,()=>replacement);
  }
  // Stage only the pinned tree-layer call sites. Other structures, assets,
  // terrain, collision geometry and airfield markings keep their R10 paths.
  const landscape=join(candidate,'vtx-env/vaderland/landscape.js');
  let trees=await readFile(landscape,'utf8');
  for(const anchor of [
    'instanced(group,new THREE.CylinderGeometry(.5,.5,1,5).rotateX(Math.PI/2),new THREE.MeshStandardMaterial(),trunks);',
    'instanced(group,w.vaderland.neighbourhoods?coniferCrown():detailed?pineCrown():'
  ]) trees=replaceOnce(trees,anchor,anchor.replace('instanced(group,','buildPocketForest(THREE,instanced,w,group,'));
  await writeFile(landscape,"import {buildPocketForest} from '/pocket-forest.mjs?v=20261228';\n"+trees);
  // Reuse the opt-in local timing readout. Measure the distance from the
  // displayed pose to the latest packet, independently of network RTT.
  const pocket=join(candidate,'pocket-mobile.js');
  let timing=replaceOnce(await readFile(pocket,'utf8'),'globalThis.vtxPocketTiming={',
    `const behind=[];
  let scale=null,activeRun=null;
  globalThis.vtxPocketTiming={
    presentation(run,delay,ratio){
      if(run!==activeRun){behind.length=0;activeRun=run;}
      scale=run?ratio:null;
      if(run)record(behind,delay);
    },
    motion(){return scale===null?'':' · pose behind latest '+p95(behind)+' ms · scale '+scale+'×';},`);
  timing=replaceOnce(timing,'ms · missed ${missed}', 'ms · missed ${missed}${globalThis.vtxPocketTiming.motion()}');
  await writeFile(pocket,timing);
  const mission="  request.phantom={start_configuration:$('phantom-start').value};";
  const physical=' if(truth&&!rideEnabled&&!boatViewId){';
  const chase="  if(cameraMode==='chase'){const delta=pos.clone().sub(orbit.target);camera.position.add(delta);orbit.target.copy(pos);camera.up.set(0,0,1);orbit.update();}";
  const gpu='  if(post)post.render();else renderer.render(scene,camera); globalThis.vtxPocketTiming?.frame(now);';
  let smoothed=replaceOnce(js,mission,mission+'\n  coldManualStart(request);');
  smoothed=replaceOnce(smoothed,
    '${Math.round(last?.observation?.rotor_rpm?.[0]||0)} RPM',
    '${pocketRpm(last?.observation,exactPhantom)}');
  smoothed=replaceOnce(smoothed,'let dirty=false,manualBeat=0,manualOwned=false,manualRunId=null;',
    'let dirty=false,manualBeat=0,manualOwned=false,manualRunId=null,pocketManualStart=null;');
  smoothed=replaceOnce(smoothed," manualRunId=r.run_id;manualOwned=$('pilot').value==='manual';",
    " pocketManualStart=request.authority==='manual'&&phantom?r.run_id:null;\n manualRunId=r.run_id;manualOwned=$('pilot').value==='manual';");
  smoothed=replaceOnce(smoothed," manualRunId=r.run_id;manualOwned=authority==='manual';if(manualOwned)manualChannel.postMessage('takeover');",
    " pocketManualStart=authority==='manual'?r.run_id:null;\n manualRunId=r.run_id;manualOwned=authority==='manual';if(manualOwned)manualChannel.postMessage('takeover');");
  smoothed=replaceOnce(smoothed,'phantomPanel.show(true);phantomPanel.update(v);',
    `phantomPanel.show(true);phantomPanel.update(v);
  if(pocketManualStart&&v.run_id===pocketManualStart){
   const requestedRun=pocketManualStart;
   pocketManualStart=null;
   phantomPanel.acceptPocketManualRun(requestedRun);
  }`);
  smoothed=replaceOnce(smoothed,"time_scale:+$('scale').value,airframe_variant:variant,label:'Map-selected live ground-to-ground attempt'",
    "time_scale:phantom&&$('pilot').value==='manual'?1:+$('scale').value,airframe_variant:variant,label:'Map-selected live ground-to-ground attempt'");
  smoothed=replaceOnce(smoothed," const r=await api('/api/retry',{expected_previous_run_id:last?.end_summary?.run_id,authority,time_scale:authority==='colin'?.02:.1,",
    ` const retryVariant=last?.end_summary?.position?.variant??last?.end_summary?.mission?.airframe_variant??
    (last?.end_summary?.run_id===last?.run_id?last?.observation?.configuration?.airframe_variant:undefined);
 const r=await api('/api/retry',{expected_previous_run_id:last?.end_summary?.run_id,authority,time_scale:authority==='colin'?.02:String(retryVariant??'').startsWith('phantom')?1:.1,`);
  smoothed=replaceOnce(smoothed,'./vtx-env/vaderland/landscape.js?v=20261124-city-r6',
    './vtx-env/vaderland/landscape.js?v=20261228-forest-r03');
  smoothed=replaceOnce(smoothed,"import '/pocket-mobile.js';","import '/pocket-mobile.js?v=20261228';");
  smoothed=replaceOnce(smoothed,'const poseInterpolator=createPoseInterpolator();',
    'const poseInterpolator=createPoseInterpolator();\nconst cockpitPose=createPocketCockpit(THREE);const pocketMotion=createPocketMotion(slerp);');
  smoothed=replaceOnce(smoothed,'poseInterpolator.receive(v.rendering_truth,latestTruthReceivedMs,{snap:snapPose});',
    `pocketMotion.receive(v.rendering_truth,latestTruthReceivedMs,{snap:snapPose,speed:v.time_scale??1});
 poseInterpolator.receive(v.rendering_truth?.phantom?null:v.rendering_truth,latestTruthReceivedMs,{snap:snapPose});`);
  smoothed=replaceOnce(smoothed,'if(replayFrames){last=v;', 'if(replayFrames){pocketMotion.clear();last=v;');
  smoothed=replaceOnce(smoothed,'freeCam.update(0.08);','freeCam.update(exactPhantom?frameDt:0.08);');
  smoothed=replaceOnce(smoothed,'const snapPose = !last?.active',
    "const snapPose = (v.rendering_truth?.phantom&&performance.now()-latestTruthReceivedMs>650) || !last?.active");
  smoothed=replaceOnce(smoothed,'const post=createPost(renderer,scene,camera,quality);',
    `const post=createPost(renderer,scene,camera,quality);
const flightResolution=createFlightResolution(quality.pixelRatio,devicePixelRatio);`);
  smoothed=replaceOnce(smoothed,physical,` let displayed=null;
 const viewSample={
   mode:cameraMode,model,raw:truth,exactPhantom:exactPhantom&&!rideEnabled&&!boatViewId,
   live:last?.active&&!last?.paused&&!replayFrames,sampleAgeMs:now-latestTruthReceivedMs,
   present:()=>displayed=pocketMotion.present(now)
 };
 const shownExterior=cockpitPose.exterior(viewSample);
 const shownCabin=cockpitPose.sample(viewSample);
`+physical);
  smoothed=replaceOnce(smoothed,'const cabin=truth.body_poses.cabin,[qw,qx,qy,qz]=cabin.quaternion_wxyz;',
    'const cabin=shownCabin??truth.body_poses.cabin,[qw,qx,qy,qz]=cabin.quaternion_wxyz;');
  smoothed=replaceOnce(smoothed,chase,`  if(cameraMode==='chase'){
   const aim=pos.clone();
   if(shownExterior&&physicalTarget)cockpitPose.chaseTarget(aim,truth.mass?.cg_world_m);
   camera.position.add(aim.clone().sub(orbit.target));orbit.target.copy(aim);
   camera.up.set(0,0,1);orbit.update();
  }`);
  smoothed=replaceOnce(smoothed,gpu,`  const flightId=viewSample.exactPhantom&&viewSample.live&&last.run_id;
  const ratio=flightResolution(flightId,now);
  if(!post&&renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
  const drawFlightView=()=>{if(post)post.render();else renderer.render(scene,camera);};
  if(shownCabin)cockpitPose.draw(model,shownCabin,drawFlightView);
  else cockpitPose.draw(model,shownExterior,drawFlightView);
  globalThis.vtxPocketTiming?.presentation(flightId,
    shownCabin||shownExterior?displayed.presentation.behindLatestMs:0,renderer.getPixelRatio());
  globalThis.vtxPocketTiming?.frame(now);`);
  await writeFile(app,"import {createPocketCockpit} from '/pocket-cockpit-pose.mjs?v=20261228';\nimport {pocketRpm} from '/pocket-rpm.mjs';\nimport {coldManualStart} from '/pocket-engine-switch.mjs';\nimport {createPocketMotion,createFlightResolution} from '/pocket-motion.mjs?v=20261228';\nimport {slerp} from '/vtx-env/pose-interpolation.js?v=2';\n"+smoothed);
  const mobilePage=replaceOnce(html,'/app.js?v=20261129-checkpoint-recovery','/app.js?v=20261228-motion-r03b');
  await writeFile(page,mobilePage.replace('</head>','<link rel="stylesheet" href="/pocket-voice-seat.css"><link rel="stylesheet" href="/pocket-flight-layout.css"><script type="module" src="/pocket-voice-seat.mjs"></script></head>'));
  await rename(candidate,output);
}finally{
  await rm(temp,{recursive:true,force:true});
}
