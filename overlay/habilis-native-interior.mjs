// Geometry port of the native Meridian vehicle view, source 21a5d683.
// The GLB node coordinate system is X forward, Y up. Only presentation changes.
const paint=['#13202d','#285365','#88a4ad','#43dee6','#090f18'];
const strips=[
 [.015,-.023,0],[.013,-.008,0],[.008,-.002,1],[0,0,1],[-.018,-.003,1],[-.024,-.006,2],
 [-.027,-.010,2],[-.029,-.015,4],[-.029,-.022,3],[-.030,-.025,4],[-.030,-.032,0],
 [-.027,-.037,0],[-.019,-.043,0],[-.016,-.054,0],[-.016,-.26,4],[-.016,-.38,4]
];
export function sill(t,[width,height]){
 const u=t*t,s=Math.sin(t*1.52),ox=.355*1.52*Math.cos(t*1.52),oz=3.44*t*u,n=Math.hypot(ox,oz);
 return [.46-.86*u*u+width*ox/n,-.047+.089*s*s+height,.355*s+width*oz/n];
}
function surfaces(T,rows,step,point,colors,material,faces){
 const group=new T.Group();
 const buckets=colors.map(()=>[]);
 for(let j=0;j<rows.length-1;j++)for(let i=0;i<step;i++){
  const p=point(i/step,rows[j]),q=point((i+1)/step,rows[j]);
  const r=point(i/step,rows[j+1]),s=point((i+1)/step,rows[j+1]);
  for(const v of faces(j,p,q,r,s))buckets[rows[j][2]].push(...v);
 }
 for(const [i,coords] of buckets.entries()){
  if(!coords.length)continue;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(coords,3));g.computeVertexNormals();
  group.add(new T.Mesh(g,material(colors[i],i)));
 }
 return group;
}
export function cabin(T){
 const material=(c,i)=>new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:i===3?.85:.16,
  metalness:i===2?.62:.24,roughness:i===2?.48:.58,side:T.DoubleSide});
 const model=surfaces(T,strips,192,(u,row)=>sill(2*u-1,row),paint,material,(_j,p,q,r,s)=>[p,q,r,q,s,r]);
 const floor=new T.Mesh(new T.BoxGeometry(.91,.03,.72),material(paint[0],0));floor.position.set(.015,-.305,0);model.add(floor);
 model.name='HabilisInterior'; return model;
}
export function canopy(T,hull){
 const stations=new Map();
 hull.updateWorldMatrix(true,true);
 const local=hull.matrixWorld.clone().invert();
 hull.traverse(mesh=>{
  if(!mesh.isMesh||Array.isArray(mesh.material)||mesh.material?.name!=='MAT_Habilis_TealBlue_Hero')return;
  const position=mesh.geometry.getAttribute('position'), transform=local.clone().multiply(mesh.matrixWorld);
  const p=new T.Vector3();
  for(let i=0;i<position.count;i++){
   p.fromBufferAttribute(position,i).applyMatrix4(transform);
   if(p.x>.04&&p.x<1.64){const x=Number(p.x.toFixed(6));stations.set(x,Math.max(stations.get(x)??0,Math.hypot(p.y,p.z)));}
  }
 });
 const xs=[...stations.keys()].sort((a,b)=>a-b);
 if(xs.length<3||xs[0]>.11||xs.at(-1)<1.55)throw Error('Habilis release paint stations did not bind');
 const slopes=xs.map((_,i)=>{const a=xs[Math.max(0,i-1)],b=xs[Math.min(xs.length-1,i+1)];return (stations.get(b)-stations.get(a))/(b-a);});
 function radial(x){
  let hi=xs.findIndex(a=>a>=x);
  if(hi===0)return stations.get(xs[0]);if(hi<0)return stations.get(xs.at(-1));
  const lo=hi-1,d=xs[hi]-xs[lo],t=(x-xs[lo])/d,v=t*t,w=v*t;
  return (2*w-3*v+1)*stations.get(xs[lo])+(w-2*v+t)*slopes[lo]*d+(-2*w+3*v)*stations.get(xs[hi])+(w-v)*slopes[hi]*d;
 }
 const bands=Array.from({length:32},(_,i)=>{const f=.86*i/32;return [f,.009+.031*(1-f*f),0]});
 bands.push([.86,.01707,1],[.874,.015,2],[.884,.017,2],[.907,.017,3],[.948,.013,3],[.978,.008,1],[.99,.005,1],[1,-.006,1]);
 const lens=surfaces(T,bands,160,(u,[f,h])=>{
  const x=.83+.726*f*Math.cos(Math.PI*2*u),z=.251*f*Math.sin(Math.PI*2*u),r=radial(x)+h;
  return [x,Math.sqrt(Math.max(0,r*r-z*z)),z];
 },['#102839','#091621','#65949e','#184554'],
 (c,i)=>new T.MeshPhysicalMaterial({color:c,roughness:i===0?.19:.39,metalness:i===0?.28:.53,clearcoat:i===0?.75:0,side:T.DoubleSide}),
 (j,p,q,r,s)=>j>0?[p,q,r,q,s,r]:[q,s,r]);
 lens.name='HabilisCanopy';return lens;
}
