// Broad-phase culling for the two static, opaque tree layers. Keep the
// original item arrays, materials and geometry. Three computes a conservative
// bounding sphere for each patch in the existing instanced() builder.
export function forestPatches(items,edge) {
  const cells=new Map();
  for(const row of items){
    const key=Math.floor(row[0]/edge)+','+Math.floor(row[1]/edge);
    if(!cells.has(key)) cells.set(key,[]);
    cells.get(key).push(row);
  }
  return cells.values();
}

export function buildPocketForest(THREE,instanced,world,group,geometry,material,items) {
  if(world.environment!=='vaderland-33-meridian'||!items.length)
    return instanced(group,geometry,material,items);
  const layer=new THREE.Group();
  layer.name='Mobile forest';
  for(const rows of forestPatches(items,2000)) {
    const mesh=instanced(layer,geometry,material,rows);
    // clearWorldGroup disposes each shared geometry once per direct child.
    geometry.addEventListener('dispose',()=>mesh.dispose());
  }
  group.add(layer);
}
