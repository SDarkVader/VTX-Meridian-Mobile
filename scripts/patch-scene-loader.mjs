import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';

export async function patchSceneLoader(source) {
  const start='async function openPocketWorld(){', end='openPocketWorld().then';
  const i=source.indexOf(start), j=source.indexOf(end,i);
  if(i<0 || j<i || source.lastIndexOf(start)!==i || source.lastIndexOf(end)!==j)
    throw Error('Expected a single reviewed Mobile loader');
  const block=source.slice(i,j);
  if(createHash('sha256').update(block).digest('hex')!=='756c9c2c61a26e73d4fe2f28340ee0292250f73c8345dee6d1751f1a933a2f32')
    throw Error('The approved Mobile loader changed. Review before replacement.');
  const fixed=await readFile(new URL('./scene-loader.js',import.meta.url),'utf8');
  return source.slice(0,i)+fixed+source.slice(j);
}
