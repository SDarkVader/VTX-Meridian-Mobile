export function engineSwitchModel(view, available, waiting){
  const current=view?.rendering_truth?.command?.engine;
  const usable=typeof current==='number'&&Number.isFinite(current)&&current>=0&&current<=1;
  const on=usable&&current>0;
  return {on,label:usable?(on?'Engine on':'Engine off'):'Engine unavailable',
    enabled:usable&&available&&!waiting&&view.active===true&&view.paused===false&&view.authority==='manual'};
}
export function requestEngineSwitch(event, model, queuePatch){
  if(event?.isTrusted!==true||!model.enabled)return false;
  return queuePatch({engine:model.on?0:1});
}
