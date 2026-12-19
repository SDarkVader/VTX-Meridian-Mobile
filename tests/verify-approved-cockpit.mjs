import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import vm from 'node:vm';

const root=process.argv[2];
if(!root)throw Error('Usage: node tests/verify-approved-cockpit.mjs <built public>');
const read=name=>readFile(resolve(root,name),'utf8');
const phantom=await read('phantom-controls.js');
const snap=phantom.slice(phantom.indexOf('function pocketSnapNeutral('),phantom.indexOf('const FIELDS='));
const input=(value,min=-1,max=1,step=.02)=>Object.fromEntries(Object.entries({value,min,max,step}).map(([k,v])=>[k,String(v)]));
for(const [range,out] of [[input(-.04),'0'],[input(.04),'0'],[input(-.06),'-0.06'],[input(.06),'0.06'],[input(.5),'0.5'],[input(.01,0,1,.01),'0.01']]){
  vm.runInNewContext(snap+'\npocketSnapNeutral(range);',{range});
  assert.equal(range.value,out);
}
console.log('PASS: exact neutral, visual-only nonzero marks, unchanged unipolar input');

const app=await read('app.js');
const begin=app.indexOf('async function openPocketWorld(){');
const end=app.indexOf('const q=new THREE.Quaternion(),pos=new THREE.Vector3(),cameraTarget=new THREE.Vector3();',begin);
assert.ok(begin>=0 && end>begin);
const start=app.slice(begin,end);
const sync=await read('world-sync.js');
const {worldMatches}=await import('data:text/javascript;base64,'+Buffer.from(sync).toString('base64'));
const env={key:'meridian-test',id:'test',version:1,seed:3,displayed_world_sha256:'a'.repeat(64)};
const world={...env,environment:env.key};
const V='/api/view', W='/api/world';
for(const c of [
 {name:'one matching world',paths:[V,W],renders:1},
 {name:'dropped first scene recovers',paths:[V,W,V,W],renders:1,drop:true},
 {name:'wrong world never draws',paths:[V,W],wrong:true},
 {name:'expired access needs sign-in',paths:[V],signIn:true},
 {name:'persistent failure offers retry',paths:[V,V,V,V],unavailable:true},
]){
  const paths=[], events=[], nodes={};
  const document={documentElement:{dataset:{}},createTextNode:s=>s,createElement:tag=>({tag})};
  const view={environment:env};
  await vm.runInNewContext(start,{
    document, worldMatches, last:null, departure:[], HARPIE_WORLD:'unused',
    AbortSignal, setTimeout:f=>f(), sessionStorage:{getItem:()=>null},
    console:{error(){}},
    $:id=>nodes[id]??={replaceChildren(s){this.textContent=s;},append(b){this.action=b;}},
    fetch:async(path)=>{
      paths.push(path);
      if(c.drop&&path===W&&paths.length===2)throw TypeError('Dropped');
      const status=c.signIn?401:c.unavailable?503:200;
      return {status,ok:status===200,json:async()=>path===V?view:c.wrong?{...world,seed:4}:world};
    },
    buildWorld:w=>{assert.equal(w,world);events.push('world');},
    updateView:v=>{assert.equal(v,view);events.push('view');},
    connect:()=>events.push('live'),
  });
  assert.deepEqual(paths,c.paths,c.name);
  assert.deepEqual(events,c.renders?['world','view','live']:[],c.name);
  assert.equal(document.documentElement.dataset.pocketScene,c.renders?'ready':'unavailable',c.name);
  if(!c.renders){
    assert.equal(nodes['view-sync'].textContent,'NO VERIFIED SCENE',c.name);
    assert.equal(nodes.loading.action.textContent,c.signIn?'Sign in':'Retry scene',c.name);
  }
  console.log('PASS: '+c.name);
}
