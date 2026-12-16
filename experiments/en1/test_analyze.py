import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from analyze import InvalidStudy, MeasurementError, analyze

HERE = Path(__file__).resolve().parent


class StudyTests(unittest.TestCase):
    def setUp(self):
        self.study = json.loads((HERE / "example_fixture.json").read_text())

    def check_invalid(self, change):
        study = copy.deepcopy(self.study)
        change(study)
        with self.assertRaises((InvalidStudy, MeasurementError)):
            analyze(study)

    def test_fixture(self):
        result = analyze(self.study)
        self.assertEqual(result["source"], "fixture_only")
        self.assertFalse(result["evidence_certified"])
        self.assertEqual(result["count_pairs"], 2)
        self.assertAlmostEqual(result["ratios_B_over_A"]["energy_j"]["median"], 0.8)
        self.assertAlmostEqual(result["pairs"][0]["arms"]["A"]["j_per_work"], 0.0001)
        self.assertEqual(set(result["ratios_by_order"]), {"AB", "BA"})

    def test_incomplete(self):
        self.check_invalid(lambda s: s["runs"].pop())

    def test_unbalanced(self):
        self.check_invalid(lambda s: s.update(plan=["AB", "AB"]))

    def test_wrong_order(self):
        self.check_invalid(lambda s: s["runs"].reverse())

    def test_wrong_work(self):
        self.check_invalid(lambda s: s["runs"][0].update(work_units=999))

    def test_failed_oracle(self):
        self.check_invalid(lambda s: s["runs"][0].update(result_sha256="0" * 64))

    def test_failed_run(self):
        self.check_invalid(lambda s: s["runs"][0].update(status="failed"))

    def test_zero_delta(self):
        self.check_invalid(lambda s: s["runs"][0]["after"].update(
            counter_uj=s["runs"][0]["before"]["counter_uj"]))

    def test_decreasing(self):
        self.check_invalid(lambda s: s["runs"][0]["after"].update(counter_uj=0))

    def test_changed_domain(self):
        self.check_invalid(lambda s: s["runs"][0]["after"].update(name="other"))

    def test_wrong_declared_domain(self):
        self.check_invalid(lambda s: s.update(domain_name="other"))

    def test_range_drift(self):
        def change(s):
            for snap in ("before", "after"):
                s["runs"][2][snap]["range_uj"] *= 2
        self.check_invalid(change)

    def test_power_bound(self):
        self.check_invalid(lambda s: s.update(upper_power_uw=1))

    def test_wrap_bound(self):
        self.check_invalid(lambda s: s.update(upper_power_uw=10**15))

    def test_overlap(self):
        self.check_invalid(lambda s: s["runs"][1]["before"].update(read_start_ns=0))

    def test_work_outside_measurement(self):
        self.check_invalid(lambda s: s["runs"][0].update(work_start_ns=0))

    def test_bool_rejected(self):
        self.check_invalid(lambda s: s.update(work_units=True))

    def test_malformed_snapshot(self):
        self.check_invalid(lambda s: s["runs"][0]["before"].pop("counter_uj"))

    def test_missing_provenance(self):
        self.check_invalid(lambda s: s.pop("artifact_sha256"))

    def test_hardware_minimum(self):
        self.check_invalid(lambda s: s.update(source="reported_hardware_unverified"))

    def test_reported_hardware_stays_unverified(self):
        study = copy.deepcopy(self.study)
        study["source"] = "reported_hardware_unverified"
        study["plan"] *= 6
        study["runs"] = []
        for i in range(6):
            for row in self.study["runs"]:
                row = copy.deepcopy(row)
                row["pair"] += 2*i
                for key in ("work_start_ns", "work_end_ns"):
                    row[key] += i*10**9
                for snap in ("before", "after"):
                    for key in ("read_start_ns", "read_end_ns"):
                        row[snap][key] += i*10**9
                study["runs"].append(row)
        result = analyze(study)
        self.assertEqual(result["count_pairs"], 12)
        self.assertFalse(result["evidence_certified"])

    def test_cli_input_hash(self):
        process = subprocess.run([sys.executable, str(HERE/"analyze.py"),
                                  str(HERE/"example_fixture.json")],
                                 capture_output=True, text=True, check=True)
        self.assertEqual(len(json.loads(process.stdout)["input_sha256"]), 64)

    def test_duplicate_json_keys(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp)/"input.json"
            path.write_text('{"schema":"lume.en1.v0","schema":"other"}')
            process = subprocess.run([sys.executable, str(HERE/"analyze.py"), str(path)],
                                     capture_output=True, text=True)
            self.assertEqual(process.returncode, 2)
            self.assertEqual(json.loads(process.stdout)["status"], "invalid")


if __name__ == "__main__":
    unittest.main()
