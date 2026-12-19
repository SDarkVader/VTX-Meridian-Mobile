import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {lstat, mkdtemp, readFile, readdir, rename, rm, writeFile} from 'node:fs/promises';
import {dirname, isAbsolute, join, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const [source, destination, extra] = process.argv.slice(2);
if (!source || !destination || extra) throw Error('Usage: node scripts/stage-ecu-view.mjs <pinned R10 public> <new output>');
const here = dirname(fileURLToPath(import.meta.url));
const expected=(await readFile(join(here,'../docs/mobile-ecu-app.sha256'),'utf8')).trim();
if (!/^[a-f0-9]{64}$/.test(expected)) throw Error('Missing reviewed app.js digest');
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
async function verify(root) {
  const manifest=JSON.parse(await readFile(join(here,'../releases/mobile-cockpit-r10/manifest.json'),'utf8'));
  const files={...manifest.output_tree,'app.js':expected};
  const seen=new Set();
  async function walk(dir) {
    for (const e of await readdir(dir,{withFileTypes:true})) {
      const full=join(dir,e.name), key=relative(root,full).replaceAll('\\','/');
      if (e.isDirectory()) { await walk(full); continue; }
      if (!e.isFile() || !Object.hasOwn(files,key)) throw Error('Unexpected viewer entry: '+key);
      if (sha(await readFile(full))!==files[key]) throw Error('Viewer bytes differ: '+key);
      seen.add(key);
    }
  }
  await walk(root);
  for (const path of Object.keys(files)) if (!seen.has(path)) throw Error('Missing viewer file: '+path);
  console.log('Verified Mobile ECU-only presentation: '+seen.size+' files');
}
if(source==='--verify'){
  await verify(resolve(destination));
  process.exit(0);
}
const input = resolve(source), output = resolve(destination), rel = relative(input, output);
if (!rel || (!isAbsolute(rel) && rel !== '..' && !rel.startsWith('../') && !rel.startsWith('..\\')))
  throw Error('Output must be outside the source tree');
await lstat(output).then(() => { throw Error('Output already exists'); }, e => { if (e.code !== 'ENOENT') throw e; });
const temp = await mkdtemp(join(dirname(output), '.meridian-ecu-'));
const candidate = join(temp, 'public');
function run(file, args) {
  const r = spawnSync(process.execPath, [file, ...args], {stdio:'inherit'});
  if (r.error) throw r.error;
  if (r.status !== 0) throw Error('Viewer build or test failed');
}
try {
  run(join(here, 'stage-approved-cockpit.mjs'), [input, candidate]);
  const target = join(candidate, 'app.js');
  let app = await readFile(target, 'utf8');
  function one(from, to) {
    if (app.split(from).length !== 2) throw Error('Expected one approved viewer anchor: '+from);
    app = app.replace(from, () => to);
  }
  // Keep active flight attached to the physical vehicle. No passenger/ride
  // event may substitute an independently animated actor in Meridian Mobile.
  one(' function selectAirportView(id,options){',
      " function selectAirportView(id,options){\n  if(document.body.classList.contains('vtx-pocket')&&id!=='physical-plant')return false;");
  one(" document.addEventListener('vtx-ride-scenery',event=>{\n  event.preventDefault();\n  try{",
      " document.addEventListener('vtx-ride-scenery',event=>{\n  event.preventDefault();\n  try{\n   if(document.body.classList.contains('vtx-pocket'))throw Error('Scripted passenger views are not available in Meridian Mobile');");
  one(" $('ride-start').onclick=()=>{changeJourney();",
      " $('ride-start').onclick=()=>{if(document.body.classList.contains('vtx-pocket'))return;changeJourney();");
  // The live Phantom's body and effectors use the same raw ECU/solver sample.
  // We do not interpolate poses, extrapolate wheels or write commands here.
  one(' const truth=viewingHarpie?null:replayFrames?measuredTruth:(poseInterpolator.present(now,{frozen:!last?.active||!!last?.paused})??measuredTruth);',
      ` const exactPhantom=!replayFrames&&!viewingHarpie&&document.body.classList.contains('vtx-pocket')&&(!!measuredTruth?.phantom||String(last?.observation?.configuration?.airframe_variant??'').startsWith('phantom'));
 const truth=viewingHarpie?null:replayFrames?measuredTruth:exactPhantom?(measuredTruth?.phantom?measuredTruth:null):(poseInterpolator.present(now,{frozen:!last?.active||!!last?.paused})??measuredTruth);`);
  one("   const offsets=(truth.phantom?.wheel_rad_s||[]).map(omega=>rotorVisualOffset(omega,now-latestTruthReceivedMs,last?.time_scale,!!last?.active&&!replayFrames,last?.paused));",
      "   const offsets=exactPhantom?[]:(truth.phantom?.wheel_rad_s||[]).map(omega=>rotorVisualOffset(omega,now-latestTruthReceivedMs,last?.time_scale,!!last?.active&&!replayFrames,last?.paused));");
  const digest=sha(app);
  if(digest!==expected)throw Error('ECU viewer output does not match reviewed app.js: '+digest);
  await writeFile(target, app);
  run(join(here, '../tests/verify-approved-cockpit.mjs'), [candidate]);
  run(join(here, '../tests/verify-ecu-view.mjs'), [candidate]);
  await verify(candidate);
  await rename(candidate, output);
} finally {
  await rm(temp, {recursive:true,force:true});
}
