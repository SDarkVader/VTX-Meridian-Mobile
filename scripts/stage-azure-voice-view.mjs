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
  for(const path of ['pocket-voice-seat.css','pocket-voice-seat.mjs','pocket-chase-camera.mjs','pocket-engine-switch.mjs'])
    await cp(join(here,'../voice-ui',path),join(candidate,path),{force:false,errorOnExist:true});
  const cockpit=join(candidate,'phantom-controls.js');
  const controls=await readFile(cockpit,'utf8');
  const anchors=[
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
        const state=engineSwitchModel(v,cockpitAvailable(),dirty||pending||accepted?.apply_t_s>v.observation?.t_s);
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
  const js=await readFile(app,'utf8');
  const old="  if(cameraMode==='chase'){const delta=pos.clone().sub(orbit.target);camera.position.add(delta);orbit.target.copy(pos);camera.up.set(0,0,1);orbit.update();}";
  if(js.split(old).length!==2)throw Error('Expected the pinned physical chase camera path');
  const camera=`  if(cameraMode==='chase'){
    const delta=pos.clone().sub(orbit.target);
    if(exactPhantom&&last?.active&&!last?.paused&&physicalTarget){
      const changed=chaseSample.run!==last.run_id||chaseSample.world!==world;
      delta.multiplyScalar(chaseFollowFraction(now,chaseSample.at,changed,delta.length()));
      chaseSample.at=now;chaseSample.world=world;chaseSample.run=last.run_id;
    }else chaseSample.at=null;
    camera.position.add(delta);orbit.target.add(delta);camera.up.set(0,0,1);orbit.update();
  }`;
  const frame=' if(!drawDue(now))return;';
  if(js.split(frame).length!==2)throw Error('Expected one pinned frame gate');
  const mission="  request.phantom={start_configuration:$('phantom-start').value};";
  if(js.split(mission).length!==2)throw Error('Expected one pinned owner start request');
  const smoothed=js.replace(mission,mission+String.fromCharCode(10)+"  coldManualStart(request);").replace(old,camera).replace(frame,frame+"\n if(cameraMode!=='chase')chaseSample.at=null;");
  await writeFile(app,"import {coldManualStart} from '/pocket-engine-switch.mjs';\nimport {chaseFollowFraction} from '/pocket-chase-camera.mjs';\nconst chaseSample={at:null,run:null,world:null};\n"+smoothed);
  await writeFile(page,html.replace('</head>','<link rel="stylesheet" href="/pocket-voice-seat.css"><script type="module" src="/pocket-voice-seat.mjs"></script></head>'));
  await rename(candidate,output);
}finally{
  await rm(temp,{recursive:true,force:true});
}
