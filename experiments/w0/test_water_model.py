import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from dataclasses import replace

from water_model import (Period, Scenario, break_even_grid_intensity, compare,
                         run_document, water_balance_l, dominates, reject_duplicates,
                         reject_constant)

HERE = Path(__file__).resolve().parent


def p(**kwargs):
    return Period(**({'period_id': 't', 'hours': 10, 'useful_work': 100,
                      'it_kwh': 100, 'pue': 1.2,
                      'site_wue_l_per_it_kwh': .8,
                      'grid_water_l_per_facility_kwh': .5} | kwargs))


def s(name, **kwargs):
    return Scenario(name, (p(**kwargs),))


class W0Tests(unittest.TestCase):
    def test_formulas(self):
        m = s('wet').evaluate()
        self.assertAlmostEqual(m.facility_kwh, 120)
        self.assertAlmostEqual(m.site_water_l, 80)
        self.assertAlmostEqual(m.upstream_water_l, 60)
        self.assertAlmostEqual(m.total_water_l, 140)
        self.assertAlmostEqual(m.total_water_l_per_work, 1.4)
        self.assertAlmostEqual(m.facility_kwh_per_work, 1.2)

    def test_weighted_not_arithmetic_average(self):
        m = Scenario('weighted', (p(), p(period_id='t2', it_kwh=300, pue=1.6,
                                         site_wue_l_per_it_kwh=.2,
                                         grid_water_l_per_facility_kwh=2))).evaluate()
        self.assertAlmostEqual(m.weighted_pue, 1.5)
        self.assertAlmostEqual(m.weighted_site_wue_l_per_it_kwh, .35)
        self.assertAlmostEqual(m.upstream_water_l, 1020)
        self.assertEqual(m.useful_work, 200)

    def test_break_even(self):
        wet, dry = s('wet'), s('dry', pue=1.45, site_wue_l_per_it_kwh=.05)
        self.assertAlmostEqual(break_even_grid_intensity(wet, dry), 3.0)
        self.assertAlmostEqual(break_even_grid_intensity(dry, wet), 3.0)
        for grid, expected in ((.5, True), (5, False)):
            w = s('wet', grid_water_l_per_facility_kwh=grid).evaluate()
            d = s('dry', pue=1.45, site_wue_l_per_it_kwh=.05, grid_water_l_per_facility_kwh=grid).evaluate()
            self.assertLess(d.site_water_l, w.site_water_l)
            self.assertEqual(d.total_water_l < w.total_water_l, expected)

    def test_no_crossover_and_equal_energy(self):
        self.assertIsNone(break_even_grid_intensity(s('wet'), s('equal-energy', site_wue_l_per_it_kwh=.2)))
        self.assertIsNone(break_even_grid_intensity(s('wet'), s('efficient', it_kwh=80)))

    def test_pareto_preserves_tradeoff(self):
        wet, dry = s('wet'), s('dry', pue=1.45, site_wue_l_per_it_kwh=.05)
        rows = compare([wet, dry], 'wet')
        self.assertEqual([r['dominated_by'] for r in rows], [[], []])
        self.assertFalse(dominates(wet.evaluate(), dry.evaluate()))
        self.assertFalse(dominates(dry.evaluate(), wet.evaluate()))

    def test_dominance_and_same_work(self):
        a, b = s('wet'), s('better', it_kwh=80)
        rows = compare([a, b], 'wet')
        self.assertEqual(rows[0]['dominated_by'], ['better'])
        self.assertAlmostEqual(rows[1]['savings_pct_vs_baseline']['total_water_l'], 20)
        self.assertEqual(rows[1]['dominated_by'], [])

    def test_comparison_rejects_mismatched_work_time_and_period(self):
        for kw in ({'useful_work': 101}, {'hours': 11}, {'period_id': 'other'}):
            with self.subTest(kw=kw), self.assertRaises(ValueError):
                compare([s('wet'), s('other', **kw)], 'wet')

    def test_invalid_numbers(self):
        for kw in ({'it_kwh': 0}, {'it_kwh': -1}, {'pue': .99}, {'pue': math.inf},
                   {'site_wue_l_per_it_kwh': -1}, {'grid_water_l_per_facility_kwh': math.nan},
                   {'hours': 0}, {'useful_work': -1}, {'useful_work': True}, {'hours': True},
                   {'it_kwh': '100'}, {'grid_water_l_per_facility_kwh': 10**1000}):
            with self.subTest(kw=kw), self.assertRaises(ValueError):
                p(**kw)

    def test_overflow_is_rejected(self):
        with self.assertRaises(ValueError):
            s('overflow', it_kwh=1e308, pue=2).evaluate()

    def test_no_undefined_percent(self):
        a = s('zero', site_wue_l_per_it_kwh=0, grid_water_l_per_facility_kwh=0)
        b = s('other', site_wue_l_per_it_kwh=.1)
        rows = compare([a, b], 'zero')
        self.assertIsNone(rows[1]['savings_pct_vs_baseline']['site_water_l'])
        self.assertIsNone(rows[1]['savings_pct_vs_baseline']['total_water_l'])

    def test_duplicate_ids_and_empty_scenarios(self):
        with self.assertRaises(ValueError): Scenario('dupe', (p(), p()))
        with self.assertRaises(ValueError): Scenario('empty', ())
        with self.assertRaises(ValueError): Scenario('no work', (p(useful_work=0),))
        with self.assertRaises(ValueError): compare([s('same'), s('same')], 'same')
        with self.assertRaises(ValueError): compare([s('wet')], 'missing')

    def test_water_balance(self):
        self.assertEqual(water_balance_l(100, 25, 10), 65)
        self.assertEqual(water_balance_l(100, 25, -10), 85)
        self.assertEqual(water_balance_l(100, 100), 0)
        with self.assertRaises(ValueError): water_balance_l(10, 20)
        with self.assertRaises(ValueError): water_balance_l(100, 10, float('nan'))

    def test_classification_and_schema(self):
        doc = json.loads((HERE / 'example_low_grid.json').read_text())
        self.assertEqual(run_document(doc)['classification'], 'hypothetical_model_not_measurement')
        for mutation in ({'classification': 'measured'}, {'schema_version': True}, {'extra': 0}, {'scenarios': {}}, {'work_unit': ''}):
            with self.subTest(mutation=mutation), self.assertRaises(ValueError): run_document(doc | mutation)

    def test_strict_json_parser(self):
        for value in ('{"a": 1, "a": 2}', '{"a": NaN}', '{"a": Infinity}'):
            with self.subTest(value=value), self.assertRaises(ValueError):
                json.loads(value, object_pairs_hook=reject_duplicates, parse_constant=reject_constant)

    def test_example_outputs(self):
        for grid, expected in [('low', 66_576_000), ('high', 476_544_000)]:
            doc = json.loads((HERE / f'example_{grid}_grid.json').read_text())
            result = run_document(doc)
            self.assertEqual(result['pareto_frontier'], ['dry', 'hybrid_efficient_compute'])
            self.assertAlmostEqual(result['scenarios'][-1]['metrics']['total_water_l'], expected)
            self.assertAlmostEqual(result['uniform_grid_break_even_l_per_kwh']['dry'], 3)

    def test_cli_success_and_fail_closed(self):
        ok = subprocess.run([sys.executable, str(HERE/'water_model.py'), str(HERE/'example_low_grid.json')], capture_output=True, text=True)
        self.assertEqual(ok.returncode, 0, ok.stderr)
        self.assertEqual(json.loads(ok.stdout)['classification'], 'hypothetical_model_not_measurement')
        with tempfile.TemporaryDirectory() as d:
            invalid = Path(d)/'bad.json'; invalid.write_text('{"a": NaN}')
            bad = subprocess.run([sys.executable, str(HERE/'water_model.py'), str(invalid)], capture_output=True, text=True)
            self.assertEqual(bad.returncode, 2)
            self.assertEqual(bad.stdout, '')
            self.assertIn('REFUSED', bad.stderr)


if __name__ == '__main__':
    unittest.main()
