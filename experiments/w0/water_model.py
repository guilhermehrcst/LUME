#!/usr/bin/env python3
"""W0: deterministic, scenario-only operational water/energy accounting.
Not a cooling controller, sensor, life-cycle assessment or ISO conformity tool.
All facility energy is assumed to be grid electricity. See README.md.
"""
from __future__ import annotations

import argparse
from dataclasses import dataclass, asdict
import json
import math
from pathlib import Path
import sys


def number(value, name, minimum=0.0, strict=False):
    if type(value) not in (int, float):
        raise ValueError(f"{name}: expected a finite number")
    try:
        value = float(value)
    except OverflowError as exc:
        raise ValueError(f"{name}: out of range") from exc
    if not math.isfinite(value) or value < minimum or (strict and value == minimum):
        raise ValueError(f"{name}: invalid or outside allowed range")
    return value


def identifier(value, name):
    if not isinstance(value, str) or not value.strip() or value != value.strip():
        raise ValueError(f"{name}: expected nonempty string without outer whitespace")
    return value


def checked(value, name):
    if not math.isfinite(value):
        raise ValueError(f"{name}: calculation overflow")
    return value


def keys(obj, expected, name):
    if not isinstance(obj, dict) or set(obj) != set(expected):
        raise ValueError(f"{name}: expected exactly {', '.join(sorted(expected))}")
    return obj


@dataclass(frozen=True)
class Period:
    period_id: str
    hours: float
    useful_work: int
    it_kwh: float
    pue: float
    site_wue_l_per_it_kwh: float
    grid_water_l_per_facility_kwh: float

    def __post_init__(self):
        identifier(self.period_id, "period_id")
        if type(self.useful_work) is not int or self.useful_work < 0 or self.useful_work > 2**53 - 1:
            raise ValueError("useful_work: expected integer in [0, 2^53-1]")
        for field, minimum, strict in (("hours", 0, True), ("it_kwh", 0, True),
                ("pue", 1, False), ("site_wue_l_per_it_kwh", 0, False),
                ("grid_water_l_per_facility_kwh", 0, False)):
            object.__setattr__(self, field, number(getattr(self, field), field, minimum, strict))

    def totals(self):
        facility = checked(self.it_kwh * self.pue, "facility_kwh")
        site = checked(self.it_kwh * self.site_wue_l_per_it_kwh, "site_water_l")
        upstream = checked(facility * self.grid_water_l_per_facility_kwh, "upstream_water_l")
        return self.it_kwh, facility, site, upstream


@dataclass(frozen=True)
class Scenario:
    name: str
    periods: tuple[Period, ...]

    def __post_init__(self):
        identifier(self.name, "scenario name")
        if not isinstance(self.periods, tuple) or not self.periods or any(not isinstance(p, Period) for p in self.periods):
            raise ValueError("periods: expected a nonempty tuple of Period objects")
        if len({p.period_id for p in self.periods}) != len(self.periods):
            raise ValueError("duplicate period_id")
        if sum(p.useful_work for p in self.periods) <= 0:
            raise ValueError("scenario must complete positive useful work")

    def signature(self):
        return tuple((p.period_id, p.hours, p.useful_work) for p in self.periods)

    def evaluate(self):
        rows = [p.totals() for p in self.periods]
        try:
            it, facility, site, upstream = (math.fsum(v) for v in zip(*rows))
            hours = math.fsum(p.hours for p in self.periods)
        except OverflowError as exc:
            raise ValueError("aggregate overflow") from exc
        work = sum(p.useful_work for p in self.periods)
        water = checked(site + upstream, "total_water_l")
        return Metrics(hours, work, it, facility, site, upstream, water,
                       checked(facility / it, "pue"), checked(site / it, "site_wue"),
                       checked(facility / work, "facility_kwh_per_work"),
                       checked(water / work, "water_l_per_work"))


@dataclass(frozen=True)
class Metrics:
    hours: float
    useful_work: int
    it_kwh: float
    facility_kwh: float
    site_water_l: float
    upstream_water_l: float
    total_water_l: float
    weighted_pue: float
    weighted_site_wue_l_per_it_kwh: float
    facility_kwh_per_work: float
    total_water_l_per_work: float


# Keep upstream and local water distinct in the Pareto comparison; their sum
# alone can hide shifting consumption from one location to another.
OBJECTIVES = ("facility_kwh", "site_water_l", "upstream_water_l")
REPORT_METRICS = OBJECTIVES + ("total_water_l",)


def comparable(a, b):
    if a.signature() != b.signature():
        raise ValueError("incomparable scenarios: period IDs, hours and completed work must match")


def dominates(a, b):
    x, y = [getattr(a, k) for k in OBJECTIVES], [getattr(b, k) for k in OBJECTIVES]
    equal = [math.isclose(i, j, rel_tol=1e-12, abs_tol=1e-12) for i, j in zip(x, y)]
    return all(i <= j or e for i, j, e in zip(x, y, equal)) and any(i < j and not e for i, j, e in zip(x, y, equal))


def compare(scenarios, baseline_name):
    if not scenarios:
        raise ValueError("no scenarios")
    by_name = {s.name: s for s in scenarios}
    if len(by_name) != len(scenarios) or baseline_name not in by_name:
        raise ValueError("duplicate scenario name or missing baseline")
    baseline = by_name[baseline_name]
    for s in scenarios:
        comparable(baseline, s)
    metrics = {s.name: s.evaluate() for s in scenarios}
    b = metrics[baseline_name]
    out = []
    for s in scenarios:
        m = metrics[s.name]
        delta = {k: checked(getattr(b, k) - getattr(m, k), k) for k in REPORT_METRICS}
        pct = {k: (checked((v / getattr(b, k)) * 100, k) if getattr(b, k) else None) for k, v in delta.items()}
        out.append({"name": s.name, "metrics": asdict(m), "savings_vs_baseline": delta,
                    "savings_pct_vs_baseline": pct,
                    "dominated_by": [n for n, other in metrics.items() if n != s.name and dominates(other, m)]})
    return out


def break_even_grid_intensity(a, b):
    """Common uniform grid factor g such that site_A + E_A*g = site_B + E_B*g.
    None means no unique nonnegative crossover. Holds all other inputs fixed.
    """
    comparable(a, b)
    ma, mb = a.evaluate(), b.evaluate()
    de = ma.facility_kwh - mb.facility_kwh
    if de == 0:
        return None
    g = checked((mb.site_water_l - ma.site_water_l) / de, "break_even")
    return g if g >= 0 else None


def water_balance_l(intake_l, returned_l, storage_change_l=0):
    """Separate boundary inventory check (not a regulatory consumption metric).
    Assumes no other flows; storage_change = end inventory minus start inventory.
    Return means water exiting the chosen boundary, not automatically usable water.
    """
    intake = number(intake_l, "intake_l")
    returned = number(returned_l, "returned_l")
    if type(storage_change_l) not in (int, float):
        raise ValueError("storage_change_l: expected signed finite number")
    try:
        storage = float(storage_change_l)
    except OverflowError as exc:
        raise ValueError("storage_change_l out of range") from exc
    if not math.isfinite(storage):
        raise ValueError("storage_change_l: expected signed finite number")
    residual = checked(intake - returned - storage, "balance residual")
    if residual < 0:
        raise ValueError("negative residual: inconsistent or incomplete water inventory")
    return residual


def reject_duplicates(pairs):
    out = {}
    for k, v in pairs:
        if k in out:
            raise ValueError(f"duplicate JSON key: {k}")
        out[k] = v
    return out


def reject_constant(value):
    raise ValueError(f"non-finite JSON constant: {value}")


def run_document(doc):
    keys(doc, ("schema_version", "classification", "workload_id", "work_unit", "baseline", "scenarios"), "document")
    if type(doc["schema_version"]) is not int or doc["schema_version"] != 1 or doc["classification"] != "hypothetical":
        raise ValueError("only schema_version=1, classification=hypothetical is supported")
    for field in ("workload_id", "work_unit", "baseline"):
        identifier(doc[field], field)
    if not isinstance(doc["scenarios"], list):
        raise ValueError("scenarios must be a list")
    scenarios = []
    for s in doc["scenarios"]:
        keys(s, ("name", "periods"), "scenario")
        if not isinstance(s["periods"], list):
            raise ValueError("periods must be a list")
        periods = tuple(Period(**keys(p, Period.__dataclass_fields__, "period")) for p in s["periods"])
        scenarios.append(Scenario(s["name"], periods))
    evaluated = compare(scenarios, doc["baseline"])
    baseline = next(s for s in scenarios if s.name == doc["baseline"])
    return {"schema_version": 1, "classification": "hypothetical_model_not_measurement",
            "workload_id": doc["workload_id"], "work_unit": doc["work_unit"], "baseline": doc["baseline"],
            "assumption": "all facility energy is grid electricity; input factors fixed per interval",
            "objectives": OBJECTIVES, "scenarios": evaluated,
            "pareto_frontier": [s["name"] for s in evaluated if not s["dominated_by"]],
            "uniform_grid_break_even_l_per_kwh": {s.name: break_even_grid_intensity(baseline, s) for s in scenarios if s.name != baseline.name}}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("scenario", type=Path)
    args = parser.parse_args()
    try:
        doc = json.loads(args.scenario.read_text(encoding="utf-8"), object_pairs_hook=reject_duplicates, parse_constant=reject_constant)
        result = run_document(doc)
        print(json.dumps(result, indent=2, allow_nan=False))
    except (OSError, ValueError, OverflowError) as exc:
        print(f"W0 REFUSED: {exc}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
