"""In-process only. No network, microphone, live server or cloud account."""
import asyncio, hashlib, json, tempfile
import httpx
from vtx import live_server as srv
from pocket_propulsion_interlock import install_mobile_propulsion_interlock
from voice_pilot_boundary import MeridianAdapter, VoiceBoundary, PREFIX

ORIGIN = 'https://fixture.ukwest.cloudapp.azure.com'
def digest(name):
    return hashlib.sha256(('Bearer '+name).encode()).hexdigest()

async def verify(directory):
    assert srv.lab is None
    install_mobile_propulsion_interlock()
    srv.lab = lab = srv.Laboratory(data_root=directory)
    x,y = lab.world.default_departure
    lab.start(srv.Mission(authority='manual', airframe_variant='phantom-a10d',
        departure=[x,y], destination=[x+85,y], time_scale=1,
        phantom={'start_configuration':'vtol','engines_running':False}))
    def advance(n):
        for _ in range(n):
            assert not lab.paused
            lab.integrate()
        assert lab.active and not lab.aircraft.crashed
    advance(120)
    async def forbidden(*args):
        raise AssertionError('credential escaped voice boundary')
    b=VoiceBoundary(MeridianAdapter(srv),'owner','limited',public_origin=ORIGIN,
        browser_authorized=lambda headers,cookies: cookies.get('cockpit')=='fixture',
        flight_host_sha256=digest('flight'), parked_host_sha256=digest('parked'),
        instrument_reader_sha256=digest('reader'))
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=b.wrap(forbidden)),base_url=ORIGIN) as c:
        async def post(path,body=None,role='flight',status=200):
            r=await c.post(path if path.startswith('/') else PREFIX+'/'+path,
                           headers=({'Origin':ORIGIN,'Cookie':'cockpit=fixture'} if role=='owner'
                                    else {'Authorization':'Bearer '+role}),json=body or {})
            assert r.status_code==status,(path,r.status_code,r.text)
            return r.json()
        async def toggle(authority):
            return await post('toggle',dict(run_id=lab.run_id,epoch=lab.pilot_epoch,authority=authority),'owner')
        async def turn(text):
            reply=await post('turn',dict(voice_transcript=text))
            assert set(reply['model_input'])=={'voice_transcript','instruments'}
            assert not {'world','gnss_xy_m','camera','players','configuration','objective','mission'} & reply['model_input']['instruments'].keys()
            return dict(ticket=reply['ticket'])
        for path in ('/api/world','/api/view','/api/action','/api/operator','/api/observe','/mcp','toggle','arm'):
            await post(path,status=403)
        await post('turn',dict(voice_transcript='engine on'),status=409)
        await post('observe-grant',role='owner')
        await post('paired-instruments',role='reader')
        await post('paired-instruments',role='reader',status=409)
        await post('instruments')
        assert (await toggle('colin'))['ai_armed']
        assert not lab.paused
        for role in ('parked','reader','limited'):
            await post('turn',dict(voice_transcript='engine on'),role,403)
        for invalid in ({'pti':{}},{'authority':'manual'},{'roll':True},{'engine':2},{'flap_deg':[1]},{'yaw':'0'}):
            await post('execute',dict(await turn('invalid fixture'),controls=invalid),status=409)
        assert not lab.action_log
        async def apply(text,controls):
            ticket=await turn(text)
            request=dict(ticket,controls=controls)
            admission=await post('execute',request)
            assert admission['accepted']
            before=await post('receipt',ticket)
            assert not before['applied'] and admission['sequence']==before['sequence']
            await post('execute',request,status=409)
            for _ in range(12):
                t=lab.aircraft.data.time
                advance(1)
                if lab.action_log[-1].get('applied'): break
            assert lab.action_log[-1]['applied'] and admission['apply_t_s']<=t<admission['apply_t_s']+.00251
            advance(100)
            after=await post('receipt',ticket)
            assert after['applied'] and not after['cancelled']
            assert all(after['setpoints'][k]==v for k,v in controls.items()),after
            print(json.dumps(dict(accepted_t_s=lab.action_log[-1]['issued_t_s'],admission=admission,actual_t_s=t,readback=after)),flush=True)
            return ticket,after["instruments"]
        await apply('Engine on',dict(engine=1))
        group=dict(engine=1,collective=.33,pitch=.05,roll=-.08,yaw=.04,stability_mode='rate_damping',
            vertical_speed_m_s=.2,pod_tilt_deg=[88]*4,flap_deg=[7,7],aileron_trim_deg=[2,-2],
            canard_pitch_deg=[4,4],canard_fold='deployed',booster_throttle=[.03,.03],
            wheel_drive=[.02]*4,brake=[.7]*4,leg_extension_m=[.50]*4,wing='deploy',airbrake='off')
        ticket,obs=await apply('Apply the combined flight test settings',group)
        assert min(obs['fan_rpm'])>0 and len(obs['leg_extension_m'])==4
        for _ in range(60):
            advance(40)
            obs=(await post('receipt',ticket))['instruments']
            if min(obs['flap_deg'])>5: break
        print(json.dumps(obs),flush=True)
        assert set(obs['wing_state'].values())=={'locked'} and min(obs['flap_deg'])>5
        await apply('Airbrake on',{'airbrake':'on'})
        await apply('Release airbrake',{'airbrake':'off'})
        ticket,obs=await apply('VTOL climb, collective 84 percent, centre controls',
            dict(stability_mode='attitude',collective=.84,pitch=0,roll=0,yaw=0,
                 wheel_drive=[0]*4,brake=[1]*4,booster_throttle=[0,0],pod_tilt_deg=[90]*4,
                 canard_pitch_deg=[0,0],aileron_trim_deg=[0,0],flap_deg=[0,0]))
        advance(1400)
        airborne=(await post('receipt',ticket))['instruments']
        print(json.dumps(airborne),flush=True)
        assert not airborne['weight_on_wheels'] and airborne['radar_altimeter_m']>1.5
        await apply('Small right bank, nose up and left yaw',dict(roll=.05,pitch=.02,yaw=-.02))
        pending=await turn('Engine off')
        queued=await post('execute',dict(pending,controls={'engine':0}))
        stale=await turn('Centre roll')
        at=lab.aircraft.data.time
        await toggle('manual')
        assert lab.paused and lab.authority=='manual' and lab.pilot_owner is None
        assert lab.aircraft.data.time==at and lab.action_log[-1]['cancelled']
        await post('execute',dict(stale,controls={'roll':0}),status=409)
        await post('turn',dict(voice_transcript='Engine off'),status=409)
        await post('receipt',pending,status=409)
        await srv.operator(dict(run_id=lab.run_id,paused=False))
        advance(40)
        assert lab.aircraft.fcc.cmd['engine']==1 and len(lab.action_log)==7
        print(json.dumps(dict(cancelled_sequence=queued['sequence'],manual_paused_t_s=at,
                              engine_after_resume=lab.aircraft.fcc.cmd['engine'],post_takeback_http=409)))
        print('PASS one handover, 18 fields, queued cancellation, zero sim steps to manual, stale and fresh requests refused')
    lab.stop('fixture complete')

if __name__=='__main__':
    with tempfile.TemporaryDirectory() as directory:
        asyncio.run(verify(directory))
