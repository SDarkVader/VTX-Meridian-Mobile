const xyz = (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
export function pocketExteriorOffset({mode,model,raw,exactPhantom,live,sampleAgeMs,present}) {
  if (!exactPhantom || !live || !model?.visible || !['chase','free'].includes(mode)
      || !Number.isFinite(sampleAgeMs) || sampleAgeMs < 0 || sampleAgeMs > 650) return null;
  const measured = raw?.body_poses?.airframe?.position;
  if (!xyz(measured)) return null;
  const shown = present()?.body_poses?.airframe?.position;
  if (!xyz(shown)) return null;
  const delta = shown.map((value,i) => value-measured[i]);
  const distance = Math.hypot(...delta);
  return distance > 0 && distance <= 60 ? delta : null;
}
export function withPocketExteriorOffset(model,delta,draw) {
  if (!delta) return draw();
  const p = model.position, {x,y,z} = p;
  p.set(x+delta[0],y+delta[1],z+delta[2]);
  try { return draw(); }
  finally { p.set(x,y,z); model.matrixWorldNeedsUpdate = true; }
}
