import {cp,readFile,writeFile,readdir,stat} from 'node:fs/promises';
import {dirname,join,resolve,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {patchNevaldiHTML,patchNevaldiPocketApp,patchNevaldiSelector} from './patch-nevaldi-pocket.mjs';
import {patchHabilisHTML,patchHabilisSelector,patchHabilisApp} from './patch-habilis-pocket.mjs';
import {patchHarpiePocketApp} from './patch-harpie-mobile.mjs';
import {patchRicochetPocketApp} from './patch-ricochet-mobile.mjs';
import {patchRadio} from './patch-radio.mjs';

const [src,dst]=process.argv.slice(2);
const here=dirname(fileURLToPath(import.meta.url)),overlays=resolve(here,'../overlay');
if(!src||!dst||!relative(resolve(src),resolve(dst)).startsWith('../'))throw Error('Usage: node scripts/stage-mobile.mjs <staged upstream public> <new sibling or external output>');
try{await stat(dst);throw Error('Output already exists');}catch(e){if(e.code!=='ENOENT')throw e;}
const read=p=>readFile(join(src,p),'utf8');
const [index,app,selector,radio]=await Promise.all(['index.html','app.js','model-selector.js','vtx-env/cockpit-radio.js'].map(read));
const locked={
 'index.html':'d1c1105e9c3733ecb87aa7e312f32d76c447d94f529ef07cde28c7f1a09a8ef3',
 'app.js':'27b75585c557312e1934dc00e8a4b2261a8fe3ec42860b137f0576bd01e84f93',
 'model-selector.js':'42d2234b92ec7546cf772c89690c0e8f471753f48b69ea05ba7419048582acfd'
};
for(const [name,bytes] of Object.entries({'index.html':index,'app.js':app,'model-selector.js':selector}))
 if(createHash('sha256').update(bytes).digest('hex')!==locked[name])throw Error('Source does not match tested bytes: '+name);
const meridian=s=>s.replaceAll('vaderland-33-playgrounds','vaderland-33-meridian');
const js=patchHabilisApp(patchNevaldiPocketApp(patchRicochetPocketApp(patchHarpiePocketApp(app))));
const styles=['pocket-mobile','argon-mobile-dock','harpie-mobile-dock','ricochet-mobile-dock','pocket-compact-header'];
const scripts=['argon-mobile-dock','harpie-mobile-dock','ricochet-mobile-dock'];
const html=meridian(patchHabilisHTML(patchNevaldiHTML(index))).replace('</head>',
 styles.map(n=>'<link rel="stylesheet" href="/'+n+'.css">').join('')+
 scripts.map(n=>'<script '+(n==='argon-mobile-dock'?'defer':'type="module"')+' src="/'+n+'.js"></script>').join('')+
 '<script type="module" src="/pocket-compact-header.mjs"></script></head>');
let injected=js.replace('function connect(){',`function connect(){globalThis.vtxPocketFeed(updateView,()=>{
 const node=document.getElementById('view-sync');if(node)node.textContent='Waiting for live preview';
});} function connectDirectOnly(){`);
if(injected===js)throw Error('Upstream observer entrypoint missing');
injected=injected.replaceAll('if(post)post.render();else renderer.render(scene,camera);',
 'if(post)post.render();else renderer.render(scene,camera); globalThis.vtxPocketTiming?.frame(now);');
// Keep the shared scene renderer, but never paint the bundled desktop/offline world
// while the protected Meridian world is still loading or cannot be verified.
const worldStart=injected.indexOf("api('/api/world').then(w=>{");
const worldFail=injected.indexOf("}).catch(error=>{\n if(document.documentElement.hasAttribute('data-vtx-local-road-display'))",worldStart);
const worldEnd=injected.indexOf("const q=new THREE.Quaternion(),pos=new THREE.Vector3(),cameraTarget=new THREE.Vector3();",worldFail);
if(worldStart<0||worldFail<worldStart||worldEnd<worldFail)throw Error('Upstream world boot path changed');
const oldWorld=injected.slice(worldStart,worldFail);
const worldBoot=oldWorld.replace("api('/api/world').then(w=>{","openPocketWorld().then(({view,w})=>{")
  .replace("}buildWorld(w);connect();","}buildWorld(w);updateView(view);connect();");
if(worldBoot===oldWorld||!worldBoot.includes('updateView(view);connect();'))throw Error('World boot patch did not apply');
injected=injected.slice(0,worldStart)+`async function openPocketWorld(){
 const view=await api('/api/view');
 if(!view?.environment?.displayed_world_sha256)throw Error('Waiting for the live Meridian scene. Reload when the solver is ready.');
 const w=await api('/api/world');
 if(!worldMatches(w,view.environment))throw Error('The viewer and live solver are on different worlds. Reload the matching preview.');
 return {view,w};
}
`+worldBoot+`}).catch(error=>{
 $('loading').textContent='Mobile scene not loaded: '+error.message;
 $('view-sync').textContent='NO VERIFIED SCENE';
});
`+injected.slice(worldEnd);
const outRadio=patchRadio(radio);
await cp(src,dst,{recursive:true,errorOnExist:true,force:false,
  filter:name=>relative(resolve(src),resolve(name)).split('\\').join('/')!=='vtx-env/ride-world.json'});
for(const file of await readdir(overlays))await cp(join(overlays,file),join(dst,file),{errorOnExist:true,force:false});
await Promise.all([
 writeFile(join(dst,'index.html'),html),
 writeFile(join(dst,'app.js'),"import '/pocket-mobile.js';\n"+injected),
 writeFile(join(dst,'model-selector.js'),meridian(patchHabilisSelector(patchNevaldiSelector(selector)))),
 writeFile(join(dst,'vtx-env/cockpit-radio.js'),outRadio),
]);
console.log('Staged VTX Meridian Mobile UI in '+dst);
