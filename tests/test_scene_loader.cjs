const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync(require('node:path').join(__dirname,'../scripts/scene-loader.js'),'utf8');
const pin='right',view={environment:{displayed_world_sha256:pin}},world={pin};
const bad=(name)=>Object.assign(new Error('signal timed out'),{name});
async function run(fn,expected,n){
 const calls=[],timers=new Map(),status={};let k=0, retries=0;
 const ctx={document:{documentElement:{dataset:{}}},$:()=>status,AbortController,
 setTimeout(f,ms){ if(ms<3000){retries++;f();return;}timers.set(++k,{f,ms});return k},clearTimeout:i=>timers.delete(i),setInterval(f,ms){timers.set(++k,{f,ms});return k},clearInterval:i=>timers.delete(i),
 worldMatches:(w,e)=>w.pin===e.displayed_world_sha256,
 fetch:async (path,opts)=>{
 assert.equal(opts.cache,'no-store');assert.equal(opts.method,undefined);assert.equal(calls.length%2===0||path==='/api/view'||calls.at(-1)==='/api/view',true);calls.push(path);
 const custom=fn?.(path,calls.length,timers,opts)??{};
 return {ok:!custom.status,status:200,json:async()=>path==='/api/view'?view:world,...custom}}
 };
 const go=vm.runInNewContext(code+'\nopenPocketWorld',ctx);
 try{const r=await go();assert.equal(expected,'ok');assert.equal(r.w,world);assert.equal(r.view,view)}
 catch(e){if(expected==='signin')assert.equal(e.signIn,true);else if(expected==='retry')assert.equal(e.retryable,true);else if(expected==='mismatch')assert.match(e.message,/different worlds/);else throw e}
 assert.equal(calls.length,n);assert.equal(timers.size,0);assert.ok(retries<=3);
}
(async()=>{
 await run(null,'ok',2);
 for (const status of [401,403])await run((p,n)=>n===2?{status}:null,'signin',2);
 for(const status of [408,429,503])await run((p,n)=>n===1?{status}:null,'ok',3);
 for(const name of ['TimeoutError','AbortError','TypeError','SyntaxError'])await run((p,n)=>n===2?{json:async()=>{throw bad(name)}}:null,'ok',4);
 await run((p,n)=>{if(n===1)throw bad('TimeoutError')},'ok',3);
 await run((p,n)=>n===2?{json:async()=>({pin:'wrong'})}:null,'mismatch',2);
 await run((p,n)=>p==='/api/world'?{json:async()=>{throw bad('AbortError')}}:null,'retry',8);
 await run((p,n,t,o)=>n===2?{json:async()=>{[...t.values()].find(x=>x.ms===90000).f();assert.equal(o.signal.aborted,true);throw bad('Other')}}:null,'ok',4);
 await run((p,n)=>n===1?{json:async()=>({})}:null,'ok',3);
 console.log('15 cases passed: success, authentication, recovery, deadlines, cleanup, retries and world identity');
})().catch(e=>{console.error(e);process.exitCode=1});
