import vm from 'node:vm';
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const source=resolve(process.argv[2]??'pinned-r10/public');
const root=fileURLToPath(new URL('..',import.meta.url));
const stage=read(process.argv[3]??join(root,'scripts/stage-azure-voice-view.mjs'),'utf8');
const fixture=mkdtempSync(join(tmpdir(),'vtx-manual-ci-'));
let panelSource;
try {
 const release=join(root,'releases/mobile-cockpit-r10');
 const manifest=JSON.parse(read(join(release,'manifest.json'),'utf8'));
 const expected=manifest.files['phantom-controls.js'];
 const sha=s=>createHash('sha256').update(s).digest('hex');
 const original=read(join(source,'phantom-controls.js'),'utf8').replaceAll('\r\n','\n');
 assert.equal(sha(original),expected.input_lf,'Pinned stock Phantom panel bytes');
 const patch=read(join(release,'approved.patch'),'utf8').replaceAll('\r\n','\n');
 const sections=patch.split(/(?=^--- a\/)/m);
 const section=sections.find(s=>s.startsWith('--- a/phantom-controls.js\n+++ b/phantom-controls.js\n'));
 assert.ok(section,'Approved Phantom panel patch');
 const target=join(fixture,'phantom-controls.js');
 writeFileSync(target,original);
 execFileSync('patch',['--batch','--fuzz=0','--no-backup-if-mismatch',target],{cwd:fixture,input:section});
 panelSource=read(target,'utf8');
 assert.equal(sha(panelSource),expected.output,'Approved staged Phantom panel bytes');
} finally {rmSync(fixture,{recursive:true,force:true});}
const a=stage.indexOf('  const anchors=[')+'  const anchors='.length;
for(const [from,to] of vm.runInNewContext(stage.slice(a,stage.indexOf('\n  ];',a)+4))){
 assert.equal(panelSource.split(from).length,2,from);panelSource=panelSource.replace(from,()=>to);
}
const app=read(join(source,'app.js'),'utf8');
let smoothed=app;
const from=stage.indexOf("  smoothed=replaceOnce(smoothed,'let dirty=false");
if(from!==-1){
 const to=stage.indexOf("  smoothed=replaceOnce(smoothed,physical,",from);
 smoothed=vm.runInNewContext(stage.slice(from,to)+';smoothed',{smoothed,replaceOnce(s,a,b){assert.equal(s.split(a).length,2,a);return s.replace(a,()=>b)}});
}
const getApp=(mode)=>{
 const lines=smoothed.split('\n');
 if(mode==='declare')return lines.find(x=>x.startsWith('let dirty=false,manualBeat=0'));
 if(mode==='view'){
  const source=smoothed.slice(smoothed.indexOf('phantomPanel.show(true);phantomPanel.update(v);'));
  return source.slice(0,source.indexOf("  document.querySelector('.controls-panel')"));
 }
 const i=lines.findIndex(x=>x.includes(mode==='retry'?"manualRunId=r.run_id;manualOwned=authority==='manual'":"manualRunId=r.run_id;manualOwned=")&& (mode==='retry'||!x.includes("manualOwned=authority==='manual'")));
 assert.ok(i>=0,mode);
 return (lines[i-1].includes('pocketManualStart=')?lines[i-1]+'\n':'')+lines[i];
};
const plain=s=>s.replace(/^import .*$/mg,'').replace(/^export /mg,'');
const nodes=new Map();
const el={style:{},dataset:{pocketAdvanced:'false'},querySelectorAll:()=>[],querySelector(key){if(!nodes.has(key))nodes.set(key,{dataset:{},setAttribute(){}});return nodes.get(key);}};
panelSource=panelSource.replace("  setInterval(async()=>", "  surfaceControls=el;steerInput={};\n  setInterval(async()=>");
const writes=[],ctx=vm.createContext({structuredClone,performance:{now:()=>1},window:{addEventListener(){}},document:{body:{classList:{contains:()=>true}},getElementById:()=>el},setInterval:f=>ctx.tick=f,cockpitTelemetry:()=>({}),flapInterlockMessage:()=>'',wingDeployRequested:()=>null,api:async (route,payload)=>{writes.push({route,...payload});return {accepted:true,apply_t_s:2};},manualChannel:{postMessage(){}},$:()=>({value:'manual'}),el});
vm.runInContext(plain(read(join(source,'phantom-command-queue.js'),'utf8'))+'\n'+plain(read(join(root,'voice-ui/pocket-engine-switch.mjs'),'utf8'))+'\n'+plain(panelSource)+'\n'+getApp('declare')+'\nvar phantomPanel=createPhantomPanel({api,toast:()=>{}})',ctx);
const go=s=>vm.runInContext(s,ctx);
const view=(run_id,active=true,authority='manual')=>{
 ctx.v={run_id,active,authority,paused:false,observation:{observation_id:'obs-'+run_id,t_s:1},rendering_truth:{phantom:{},command:{engine:0}}};go(getApp('view'));
};
ctx.phantom=true;ctx.request={authority:'manual'};ctx.authority='manual';
function begin(kind,run){ctx.r={run_id:run};go(getApp(kind));}
function input(field,value){go(`phantomPanel.axisFromCockpit(${JSON.stringify(field)},${value})`);}
view('idle',false);
begin('start','A');view('idle',false);view('A');
await ctx.tick();
assert.equal(writes.length,0);
input('roll',.2);await ctx.tick();
assert.equal(writes.length,1,'first cockpit axis after Start must reach /api/action');
assert.equal(writes.at(-1).expected_run_id,'A');
for(const [run,axis] of [['B','pitch'],['C','yaw'],['D','roll']]){
 const old=ctx.v.run_id;
 input('collective',.6);
 view(old,false);
 begin('retry',run);view(old,false);
 view(run);const count=writes.length;await ctx.tick();
 assert.equal(writes.length,count,'Retry must send zero automatic inputs');
 assert.equal(el.dataset.pocketAdvanced,'false','drawer stays closed');
 input(axis,.18);await ctx.tick();
 assert.equal(writes.length,count+1,'first cockpit axis after Retry must reach /api/action');
 assert.equal(writes.at(-1)[axis],.18);
 assert.equal(writes.at(-1).expected_run_id,run);
 assert.equal('collective' in writes.at(-1),false,'old partial command must not cross runs');
 assert.equal('engine' in writes.at(-1),false,'no implicit engine command');
 console.log('PASS Retry '+run+': first '+axis+', correct run, no extra tap or replay');
}
go('phantomPanel.disengage()');view('D');input('roll',.2);await ctx.tick();
assert.equal(writes.length,4,'release must not auto-reacquire');
ctx.authority='colin';begin('retry','E');view('E',true,'colin');input('roll',.2);await ctx.tick();
assert.equal(writes.length,4,'external pilot remains untouched');
view('F');input('roll',.2);await ctx.tick();
assert.equal(writes.length,4,'passive Manual view must not grant control');
console.log('PASS release, non-Manual Retry and passive Manual remain unchanged');
