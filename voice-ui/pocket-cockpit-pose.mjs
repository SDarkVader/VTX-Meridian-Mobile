// The live camera and everything rigidly attached to the cabin must share a pose.
// Reuse R10's measured-sample interpolator. Never write its output into telemetry.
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

  function sample({mode, exactPhantom, live, raw, sampleAgeMs, present}) {
    const measured = raw?.body_poses?.cabin;
    if (mode !== 'cockpit' || !exactPhantom || !live || !raw?.phantom ||
        !Number.isFinite(sampleAgeMs) || sampleAgeMs < 0 || sampleAgeMs > 650 ||
        !usable(measured)) return null;
    const frame = present();
    const shown = frame?.body_poses?.cabin;
    if (!frame?.presentation?.interpolated || frame.t_s !== raw.t_s || !usable(shown)) return null;
    pivot.fromArray(measured.position);
    target.fromArray(shown.position);
    if (target.distanceToSquared(pivot) > 60 * 60) return null;
    const [w,x,y,z] = measured.quaternion_wxyz, [a,b,c,d] = shown.quaternion_wxyz;
    rotation.set(b,c,d,a).normalize().multiply(inverse.set(x,y,z,w).normalize().invert());
    return shown;
  }

  // World-space rigid transform around the measured cabin origin, only for this draw.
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
  return {sample, draw};
}
