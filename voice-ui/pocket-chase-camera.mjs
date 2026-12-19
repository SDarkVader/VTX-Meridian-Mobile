// Presentation only: translate the chase eye and target by the same fraction.
// No predicted aircraft pose, state change, or change to the cockpit/free view.
export function chaseFollowFraction(now, previous, changed, gapMetres){
  const dt=previous===null?Infinity:now-previous;
  if(changed||!Number.isFinite(dt)||dt<0||dt>250||!Number.isFinite(gapMetres)||gapMetres>60)return 1;
  return -Math.expm1(-dt/85);
}
