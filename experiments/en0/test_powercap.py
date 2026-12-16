import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from powercap import MeasurementError, Snapshot, discover, interval, main, snapshot


def pair(a=100,b=200,limit=1_000_000,t=1_000_000_000):
    return (Snapshot('/fixture/zone','package-0',limit,a,1,2),
            Snapshot('/fixture/zone','package-0',limit,b,t,t+1))

class EnergyTests(unittest.TestCase):
    def test_delta_units(self):
        v=interval(*pair(),upper_power_uw=1000)
        self.assertEqual(v['energy_uj'],100);self.assertAlmostEqual(v['energy_j'],.0001)
        self.assertAlmostEqual(v['average_power_w_estimate'],.0001,places=9)
    def test_zero_not_claim(self):
        self.assertEqual(interval(*pair(b=100),upper_power_uw=1000)['status'],'zero_delta_below_resolution_possible')
    def test_wrap_or_reset_refused(self):
        with self.assertRaises(MeasurementError): interval(*pair(a=999_999,b=10),upper_power_uw=1000)
    def test_unobservable_full_wrap_refused(self):
        with self.assertRaises(MeasurementError): interval(*pair(limit=1000),upper_power_uw=1000)
    def test_impossible_delta_refused(self):
        with self.assertRaises(MeasurementError): interval(*pair(b=5000),upper_power_uw=1000)
    def test_invalid_bound(self):
        for b in (0,-1,1.5,True):
            with self.subTest(b=b), self.assertRaises(MeasurementError): interval(*pair(),upper_power_uw=b)
    def test_out_of_range(self):
        with self.assertRaises(MeasurementError): interval(*pair(b=1_000_000),upper_power_uw=1000)
    def test_nonmonotonic_clock(self):
        with self.assertRaises(MeasurementError): interval(*pair(t=1),upper_power_uw=1000)
    def test_domain_mismatch(self):
        a,b=pair()
        with self.assertRaises(MeasurementError): interval(a,Snapshot('/other',b.name,b.range_uj,b.counter_uj,b.read_start_ns,b.read_end_ns),upper_power_uw=1000)
    def test_probe_fixture_and_alias(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);control=root/'intel-rapl';control.mkdir();zone=control/'intel-rapl:0';zone.mkdir()
            (zone/'name').write_text('package-0\n');(zone/'max_energy_range_uj').write_text('1000000\n');(zone/'energy_uj').write_text('100\n')
            (root/'intel-rapl:0').symlink_to(zone,target_is_directory=True)
            child=zone/'intel-rapl:0:0';child.mkdir();(child/'name').write_text('core\n');(child/'max_energy_range_uj').write_text('1000000\n');(child/'energy_uj').write_text('200\n')
            zones,errors=discover(root);self.assertEqual(len(zones),2);self.assertFalse(errors)
            self.assertEqual({z.name for z in zones},{'package-0','core'})
            self.assertEqual(snapshot(next(z for z in zones if z.name=='package-0')).counter_uj,100)
            (zone/'energy_uj').write_text('NaN\n')
            zones,errors=discover(root);self.assertEqual(len(zones),1);self.assertEqual(len(errors),1)
    def test_missing_root_and_fixture_label(self):
        with tempfile.TemporaryDirectory() as d:
            out=io.StringIO()
            with contextlib.redirect_stdout(out): rc=main(['probe','--root',str(Path(d)/'missing')])
            self.assertEqual(rc,2);data=json.loads(out.getvalue());self.assertEqual(data['mode'],'fixture_only');self.assertEqual(data['status'],'unsupported_or_unavailable')
    def test_counter_change_range(self):
        with tempfile.TemporaryDirectory() as d:
            z=Path(d)/'intel-rapl:0';z.mkdir();(z/'name').write_text('package');(z/'max_energy_range_uj').write_text('1000');(z/'energy_uj').write_text('20')
            zones,_=discover(Path(d));(z/'max_energy_range_uj').write_text('2000')
            with self.assertRaises(MeasurementError): snapshot(zones[0])

if __name__=='__main__': unittest.main()
