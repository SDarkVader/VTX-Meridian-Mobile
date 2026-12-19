// Build or verify the approved Mobile viewer. No network or deployment actions.
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {lstat, mkdtemp, readFile, readdir, rename, rm, writeFile} from 'node:fs/promises';
import {dirname, isAbsolute, join, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const here=dirname(fileURLToPath(import.meta.url));
const release=resolve(here,'../releases/mobile-cockpit-r10');
const manifest=JSON.parse(await readFile(join(release,'manifest.json'),'utf8'));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const normalize=bytes=>Buffer.from(bytes.toString('utf8').replaceAll('\r\n','\n'));
async function verify(root){
  const seen=new Set();
  async function walk(path){
    for(const e of await readdir(path,{withFileTypes:true})){
      const full=join(path,e.name);
      const name=relative(root,full).replaceAll('\\','/');
      if(e.isDirectory()){await walk(full);continue;}
      if(!e.isFile() || !Object.hasOwn(manifest.output_tree,name))
        throw Error('Unexpected viewer entry: '+name);
      if(hash(await readFile(full))!==manifest.output_tree[name])
        throw Error('Viewer bytes differ: '+name);
      seen.add(name);
    }
  }
  await walk(root);
  for(const name of Object.keys(manifest.output_tree))
    if(!seen.has(name))throw Error('Missing viewer file: '+name);
  console.log('Verified approved Mobile viewer: '+seen.size+' files');
}
function run(program,args,options={}){
  const result=spawnSync(program,args,{stdio:'inherit',...options});
  if(result.error)throw result.error;
  if(result.status!==0)throw Error(program+' failed: '+(result.status??result.signal));
}
const [src,dst,extra]=process.argv.slice(2);
if(!src||!dst||extra)throw Error('Usage: stage-approved-cockpit.mjs <clean R10 public> <new output> | --verify <built public>');
if(src==='--verify'){
  await verify(resolve(dst));
}else{
  const input=resolve(src), output=resolve(dst), rel=relative(input,output);
  if(!rel||(!isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('../')&&!rel.startsWith('..\\')))
    throw Error('Output must be outside the R10 public tree');
  await lstat(output).then(()=>{throw Error('Output already exists');},e=>{if(e.code!=='ENOENT')throw e;});
  const temp=await mkdtemp(join(dirname(output),'.meridian-approved-'));
  try {
    const base=join(temp,'pocket'),candidate=join(temp,'public');
    run(process.env.PYTHON||'python3',[join(here,'stage-pocket.py'),input,base],{cwd:temp});
    run(process.execPath,[join(here,'stage-mobile.mjs'),base,candidate],{cwd:temp});
    for(const [name,spec] of Object.entries(manifest.files)){
      const filename=join(candidate,name),bytes=await readFile(filename),digest=hash(bytes);
      if(digest===spec.input_lf)continue;
      if(digest!==spec.input_crlf)throw Error('Unapproved base file: '+name);
      const lf=normalize(bytes);
      if(hash(lf)!==spec.input_lf)throw Error('Unexpected line endings: '+name);
      await writeFile(filename,lf);
    }
    run('git',['apply','--whitespace=nowarn',join(release,'approved.patch')],{cwd:candidate});
    await verify(candidate);
    await rename(candidate,output);
  } finally {
    await rm(temp,{recursive:true,force:true});
  }
}
