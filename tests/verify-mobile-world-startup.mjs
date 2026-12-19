// Run against the actual staged output, not an independently copied bootstrap.
import assert from 'node:assert/strict';
import {readFile, access} from 'node:fs/promises';
import {resolve} from 'node:path';
import vm from 'node:vm';

const root = process.argv[2];
if (!root) throw Error('Usage: node tests/verify-mobile-world-startup.mjs <staged mobile public>');
const app = await readFile(resolve(root, 'app.js'), 'utf8');
const from = app.indexOf('async function openPocketWorld(){');
const to = app.indexOf('const q=new THREE.Quaternion(),pos=new THREE.Vector3(),cameraTarget=new THREE.Vector3();',from);
assert(from >= 0 && to > from,'Staged app did not contain the verified world startup');
await assert.rejects(access(resolve(root,'vtx-env/ride-world.json')), {code:'ENOENT'});
const sync = await readFile(resolve(root,'world-sync.js'),'utf8');
const {worldMatches} = await import('data:text/javascript;base64,'+Buffer.from(sync).toString('base64'));
const start = app.slice(from,to);
const env = {key:'meridian-test', id:'test', version:1, seed:3, displayed_world_sha256:'a'.repeat(64)};
const world = {...env, environment:env.key};
const cases = [
  {name:'matching', scene:world, live:{environment:env}, paths:['/api/view','/api/world'], draw:true},
  {name:'identical name, wrong world hash', scene:{...world, displayed_world_sha256:'b'.repeat(64)}, live:{environment:env}, paths:['/api/view','/api/world']},
  {name:'identical hash, wrong world seed', scene:{...world, seed:4}, live:{environment:env}, paths:['/api/view','/api/world']},
  {name:'scene request fails', worldError:true, live:{environment:env}, paths:['/api/view','/api/world']},
  {name:'live identity unavailable', live:{}, paths:['/api/view']},
  {name:'live request fails', liveError:true, paths:['/api/view']},
];
for (const c of cases) {
  const calls=[], draw=[], events=[], ui=Object.create(null);
  await vm.runInNewContext(start,{
    api:async route=>{
      calls.push(route);
      if(route==='/api/view'&&!c.liveError)return c.live;
      if(route==='/api/world'&&!c.worldError)return c.scene;
      throw Error('offline');
    },
    fetch:async route=>{calls.push(route);throw Error('Unexpected browser request');},
    worldMatches, last:null, departure:[], HARPIE_WORLD:'unused',
    sessionStorage:{getItem:()=>null},
    buildWorld:w=>{draw.push(w);events.push('draw');},
    updateView:v=>{assert.equal(v,c.live);events.push('view');},
    connect:()=>events.push('connect'),
    $:id=>ui[id]??=(Object.create(null)),
  });
  assert.deepEqual(calls,c.paths,c.name);
  assert.deepEqual(draw,c.draw?[world]:[],c.name);
  assert.deepEqual(events,c.draw?['draw','view','connect']:[],c.name);
  if(!c.draw)assert.equal(ui['view-sync'].textContent,'NO VERIFIED SCENE',c.name);
  console.log('PASS:',c.name);
}
