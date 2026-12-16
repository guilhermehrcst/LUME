import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from thermal import ThermalError, discover, main, observe, snapshot


class ThermalTests(unittest.TestCase):
    def setUp(self):
        self.tempdir = tempfile.TemporaryDirectory()
        self.addCleanup(self.tempdir.cleanup)
        self.root = Path(self.tempdir.name)
        self.zone = self.root/"thermal_zone0"
        self.zone.mkdir()
        (self.zone/"type").write_text("test-package\n")
        (self.zone/"temp").write_text("42500\n")

    def sensor(self):
        return discover(self.root)[0][0]

    def test_raw_and_timestamps(self):
        value = snapshot(self.sensor())
        self.assertEqual(value["temp_millicelsius"], 42500)
        self.assertLessEqual(value["read_start_ns"], value["read_end_ns"])

    def test_negative(self):
        (self.zone/"temp").write_text("-5000")
        self.assertEqual(snapshot(self.sensor())["temp_millicelsius"], -5000)

    def test_invalid_raw(self):
        for bad in ("NaN", "42.5", "noise", "-273151"):
            (self.zone/"temp").write_text(bad)
            sensors, errors = discover(self.root)
            self.assertFalse(sensors)
            self.assertEqual(len(errors), 1)

    def test_missing_temperature(self):
        (self.zone/"temp").unlink()
        sensors, unavailable = discover(self.root)
        self.assertFalse(sensors)
        self.assertEqual(len(unavailable), 1)

    def test_missing_root(self):
        sensors, unavailable = discover(self.root/"missing")
        self.assertFalse(sensors)
        self.assertTrue(unavailable)

    def test_alias_deduplication(self):
        (self.root/"thermal_zone1").symlink_to(self.zone, target_is_directory=True)
        self.assertEqual(len(discover(self.root)[0]), 1)

    def test_other_entries_ignored(self):
        (self.root/"cooling_device0").mkdir()
        self.assertEqual(len(discover(self.root)[0]), 1)
        self.assertFalse(discover(self.root)[1])

    def test_type_changed(self):
        sensor = self.sensor()
        (self.zone/"type").write_text("different")
        with self.assertRaises(ThermalError):
            snapshot(sensor)

    def test_trace(self):
        with patch("thermal.time.sleep"):
            result = observe(self.sensor(), 3, 10)
        self.assertEqual(result["status"], "observed_uncalibrated")
        self.assertEqual(len(result["samples"]), 3)

    def test_partial_trace_retained(self):
        sensor = self.sensor()
        sample = snapshot(sensor)
        with patch("thermal.snapshot", side_effect=[sample, OSError("gone")]), patch("thermal.time.sleep"):
            result = observe(sensor, 3, 10)
        self.assertEqual(result["status"], "incomplete")
        self.assertEqual(result["missing_index"], 1)
        self.assertEqual(result["samples"], [sample])

    def test_bounds(self):
        for count, interval in ((0, 10), (601, 10), (1, 0), (600, 60000), (True, 10)):
            with self.assertRaises(ThermalError):
                observe(self.sensor(), count, interval)

    def test_cli_fixture_mode(self):
        with contextlib.redirect_stdout(io.StringIO()) as out:
            code = main(["probe", "--root", str(self.root)])
        self.assertEqual(code, 0)
        self.assertEqual(json.loads(out.getvalue())["mode"], "fixture_only")

    def test_cli_unavailable(self):
        with contextlib.redirect_stdout(io.StringIO()) as out:
            code = main(["observe", "--root", str(self.root), "--zone", "/missing"])
        self.assertEqual(code, 2)
        self.assertEqual(json.loads(out.getvalue())["status"], "invalid_or_unavailable")


if __name__ == "__main__":
    unittest.main()
