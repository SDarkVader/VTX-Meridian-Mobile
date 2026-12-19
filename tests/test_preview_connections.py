"""The two preview hosts may not impersonate each other or the strict local voice path."""
from pathlib import Path
import subprocess
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "runtime"))
from pocket_fleet_candidate import preview_network


class PreviewConnections(unittest.TestCase):
    def test_default_and_exact_distinct_origins(self):
        self.assertEqual(preview_network(), ("127.0.0.1", ["localhost", "127.0.0.1"], None))
        self.assertEqual(preview_network(sandbox_origin="https://preview-1.vercel.run/"),
                         ("0.0.0.0", ["preview-1.vercel.run", "localhost", "127.0.0.1"], "https://preview-1.vercel.run"))
        self.assertEqual(preview_network(azure_origin="https://preview-1.ukwest.cloudapp.azure.com"),
                         ("127.0.0.1", ["preview-1.ukwest.cloudapp.azure.com", "localhost", "127.0.0.1"],
                          "https://preview-1.ukwest.cloudapp.azure.com"))

    def test_wrong_host_paths_userinfo_port_and_queries_fail_closed(self):
        for opts in ({"sandbox_origin": "https://x.ukwest.cloudapp.azure.com"},
                     {"azure_origin": "https://x.vercel.run"},
                     {"azure_origin": "https://u@x.ukwest.cloudapp.azure.com"},
                     {"azure_origin": "https://x.ukwest.cloudapp.azure.com.attacker.invalid"},
                     {"azure_origin": "https://x.ukwest.cloudapp.azure.com:443"},
                     {"azure_origin": "https://x.ukwest.cloudapp.azure.com/login"},
                     {"azure_origin": "https://x.ukwest.cloudapp.azure.com?"},
                     {"azure_origin": "http://x.ukwest.cloudapp.azure.com"},
                     {"sandbox_origin": "https://x.vercel.run#fragment"},
                     {"sandbox_origin": "", "azure_origin": ""}):
            with self.subTest(opts=opts), self.assertRaises(ValueError):
                preview_network(**opts)

    def test_strict_voice_rejects_both_hosted_flags_and_legacy_mcp(self):
        command = [sys.executable, str(ROOT / "runtime/pocket_fleet_candidate.py"),
                   "--root", "unused", "--session", "unused", "--strict-voice", "--fleet-preview"]
        for flags in (("--serve-mcp",), ("--sandbox-origin", "https://x.vercel.run"),
                      ("--azure-preview-origin", "https://x.ukwest.cloudapp.azure.com")):
            result = subprocess.run(command + list(flags), capture_output=True, text=True, check=False)
            self.assertEqual(result.returncode, 2)
            self.assertIn("Strict voice requires local", result.stderr)
        both = ["--sandbox-origin", "https://x.vercel.run",
                "--azure-preview-origin", "https://x.ukwest.cloudapp.azure.com"]
        result = subprocess.run(command[:-2]+["--fleet-preview"]+both, capture_output=True, text=True, check=False)
        self.assertEqual(result.returncode, 2)
        self.assertIn("not allowed with argument", result.stderr)


if __name__ == "__main__":
    unittest.main()
