import contextlib
import io
import json
from pathlib import Path
from types import SimpleNamespace
import tempfile
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "runtime"))
from pocket_fleet_candidate import assert_inert_boot
from verify_azure_idle_start import check, verify_view

class AzureIdleStart(unittest.TestCase):
    def test_both_preview_services_are_limited_to_one_hour(self):
        launch = (Path(__file__).resolve().parents[1] / 'scripts' / 'start-azure-idle-preview.sh').read_text()
        for unit in ('solver', 'web'):
            lines = [line for line in launch.splitlines()
                     if line.startswith('systemd-run ') and f'--unit="${unit}"' in line]
            self.assertEqual(len(lines), 1, unit)
            self.assertEqual([arg for arg in lines[0].split() if arg.startswith('RuntimeMaxSec=')],
                             ['RuntimeMaxSec=3600'], unit)

    def test_launcher_has_no_automatic_mutation_path(self):
        launch = (Path(__file__).resolve().parents[1] / 'scripts' / 'start-azure-idle-preview.sh').read_text()
        for forbidden in ('/api/mission', '/api/action', '/api/operator', 'start_configuration', 'engines_running', 'pilot/handover'):
            self.assertNotIn(forbidden, launch)
        self.assertIn('verify_azure_idle_start.py', launch)

    def test_stock_idle_is_allowed_and_every_unauthorized_start_is_rejected(self):
        idle = dict(active=False, authority="manual", run_id=None, mission=None,
                    pilot_owner=None, pending_pilot=None, action_sequence=0, action_log=[])
        assert_inert_boot(SimpleNamespace(**idle))
        for k, v in dict(active=True, authority="colin", run_id="r", mission={},
                         pilot_owner="p", pending_pilot={}, action_sequence=1,
                         action_log=[{}]).items():
            with self.subTest(k=k), self.assertRaises(RuntimeError):
                assert_inert_boot(SimpleNamespace(**{**idle, k:v}))

    def test_deployed_probe_issues_only_one_read_and_no_mission(self):
        with tempfile.TemporaryDirectory() as temp:
            p = Path(temp)
            (p/"ready.json").write_text(json.dumps(dict(port=18772, world_hash="fixture",
                 access_token="fixture", pilot_token=None, mcp_token=None)))
            body = dict(mode="inspection",active=False,authority="manual",run_id=None,
                        environment={"displayed_world_sha256":"fixture"}, recent_decisions=[])
            calls = []
            @contextlib.contextmanager
            def opener(request, timeout):
                calls.append((request.get_method(), request.full_url, request.data))
                yield io.StringIO(json.dumps(body))
            check(p, "example.test", opener)
            self.assertEqual(calls,[("GET","http://127.0.0.1:18772/api/view",None)])
            for key,value in (("active",True),("run_id","opened"),("mode","live"),
                              ("authority","colin"),("recent_decisions",[{}]),
                              ("environment",{"displayed_world_sha256":"different"})):
                with self.subTest(key=key), self.assertRaises(ValueError):
                    verify_view({**body,key:value},"fixture")
