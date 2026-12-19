// Preserve the solver's pod order (front left, front right, rear left, rear right).
export function pocketRpm(observation, phantom) {
  if (!phantom) return Math.round(observation?.rotor_rpm?.[0] || 0) + ' RPM';
  const fans = observation?.fan_rpm;
  if (!Array.isArray(fans) || fans.length !== 4) return 'FAN RPM —';
  return 'FAN RPM ' + Array.from(fans, rpm =>
    Number.isFinite(rpm) && rpm >= 0 ? rpm.toFixed(0) : '—'
  ).join('/');
}
