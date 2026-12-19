export function neutralMotion(command){
  const axis=['collective','pitch','roll','yaw','vertical_speed_m_s'];
  return axis.every(key=>command?.[key]===0)
    && ['booster_throttle','wheel_drive'].every(key=>{
      const v=command?.[key];
      return Array.isArray(v)&&v.length===(key==='booster_throttle'?2:4)&&v.every(x=>x===0);
    });
}
export function coldManualStart(request){
  if(request?.authority==='manual'&&request.phantom&&typeof request.airframe_variant==='string'
      &&request.airframe_variant.startsWith('phantom')){
    request.phantom={...request.phantom,engines_running:false};
  }
  return request;
}
export function engineSwitchModel(view, available, waiting){
  const current=view?.rendering_truth?.command?.engine;
  const usable=typeof current==='number'&&Number.isFinite(current)&&current>=0&&current<=1;
  const on=usable&&current>0;
  const neutral=neutralMotion(view?.rendering_truth?.command);
  return {on,label:usable?(on?'Engine on':neutral?'Engine off':'Centre controls to start'):'Engine unavailable',
    enabled:usable&&(on||neutral)&&available&&!waiting&&view.active===true&&view.paused===false&&view.authority==='manual'};
}
export function requestEngineSwitch(event, model, queuePatch){
  if(event?.isTrusted!==true||!model.enabled)return false;
  return queuePatch({engine:model.on?0:1});
}
