// The live camera and everything rigidly attached to the cabin must share a pose.
// Use a single presentation clock for cockpit and exterior. Never modify telemetry.
function usable(cabin) {
  const p = cabin?.position, q = cabin?.quaternion_wxyz;
  return Array.isArray(p) && p.length === 3 && p.every(Number.isFinite)
      && Array.isArray(q) && q.length === 4 && q.every(Number.isFinite)
      && Math.abs(Math.hypot(...q) - 1) < .001;
}

export function createPocketCockpit(THREE) {
  const rotation = new THREE.Quaternion(), inverse = new THREE.Quaternion();
  const pivot = new THREE.Vector3(), target = new THREE.Vector3();
  const savedPosition = new THREE.Vector3(), savedRotation = new THREE.Quaternion();

  function sample(view) {
    return view.mode==='cockpit' ? resolve(view,'cabin') : null;
  }

  function exterior(view) {
    if(!view.model?.visible || (view.mode!=='chase' && view.mode!=='free')) return null;
    return resolve(view,'airframe');
  }

  // Match the displayed CG, retaining the camera's world-vertical framing offset.
  function chaseTarget(aim,cg) {
    if(Array.isArray(cg) && cg.length===3 && cg.every(Number.isFinite)) {
      const height=aim.z-cg[2];
      aim.fromArray(cg).sub(pivot).applyQuaternion(rotation).add(target);
      aim.z+=height;
    } else aim.sub(pivot).add(target);
  }

  function resolve({exactPhantom, live, raw, sampleAgeMs, present}, key) {
    const measured = raw?.body_poses?.[key];
    if (!exactPhantom || !live || !raw?.phantom ||
        !Number.isFinite(sampleAgeMs) || sampleAgeMs < 0 || sampleAgeMs > 650 ||
        !usable(measured)) return null;
    const frame = present();
    const shown = frame?.body_poses?.[key];
    if (!frame?.presentation?.interpolated || frame.t_s !== raw.t_s || !usable(shown)) return null;
    pivot.fromArray(measured.position);
    target.fromArray(shown.position);
    if (target.distanceToSquared(pivot) > 60 * 60) return null;
    const [w,x,y,z] = measured.quaternion_wxyz, [a,b,c,d] = shown.quaternion_wxyz;
    rotation.set(b,c,d,a).normalize().multiply(inverse.set(x,y,z,w).normalize().invert());
    return shown;
  }

  // World-space rigid transform around the measured body origin, only for this draw.
  // R10 parents the aircraft root directly to the scene. Leave each joint untouched.
  function draw(model, shown, render) {
    if (!shown || !model?.visible) return render();
    savedPosition.copy(model.position);
    savedRotation.copy(model.quaternion);
    try {
      model.position.sub(pivot).applyQuaternion(rotation).add(target);
      model.quaternion.premultiply(rotation);
      return render();
    } finally {
      model.position.copy(savedPosition);
      model.quaternion.copy(savedRotation);
      model.updateMatrix();
    }
  }
  return {sample, exterior, chaseTarget, draw};
}
