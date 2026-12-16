#!/usr/bin/env python3
"""EN1 paired analysis of supplied raw EN0 intervals; not evidence certification."""
import argparse
import hashlib
import json
import re
import statistics
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "en0"))
from powercap import MeasurementError, Snapshot, interval


class InvalidStudy(ValueError):
    pass


def require(condition, message):
    if not condition:
        raise InvalidStudy(message)


def integer(value, name, minimum=0):
    require(type(value) is int and value >= minimum, f"invalid {name}")
    return value


def identifier(value, name):
    require(isinstance(value, str) and bool(value.strip()), f"invalid {name}")
    return value


def digest(value, name, length=64):
    require(isinstance(value, str) and re.fullmatch(f"[0-9a-f]{{{length}}}", value),
            f"invalid {name}")
    return value


def snapshot(raw):
    require(isinstance(raw, dict) and set(raw) == set(Snapshot.__dataclass_fields__),
            "invalid raw EN0 snapshot")
    for name in ("path", "name"):
        identifier(raw[name], name)
    for name in ("range_uj", "counter_uj", "read_start_ns", "read_end_ns"):
        integer(raw[name], name, 1 if name == "range_uj" else 0)
    return Snapshot(**raw)


def summarize(values):
    return {"median": statistics.median(values), "min": min(values),
            "max": max(values)}


def analyze(study):
    """Fail closed: every planned pair must be present, valid and in declared order."""
    require(isinstance(study, dict) and study.get("schema") == "lume.en1.v0",
            "unknown study schema")
    source = study.get("source")
    require(source in ("fixture_only", "reported_hardware_unverified"),
            "unknown source classification")
    for name in ("study_id", "host_id", "session_id", "workload_id", "build_id",
                 "domain_path", "domain_name", "regime", "qualification_ref"):
        identifier(study.get(name), name)
    digest(study.get("git_sha"), "git_sha", 40)
    digest(study.get("artifact_sha256"), "artifact_sha256")
    expected = digest(study.get("oracle_sha256"), "oracle_sha256")
    count = integer(study.get("work_units"), "work_units", 1)
    bound = integer(study.get("upper_power_uw"), "upper_power_uw", 1)
    plan = study.get("plan")
    require(isinstance(plan, list) and len(plan) >= (2 if source == "fixture_only" else 12),
            "insufficient planned pairs")
    require(all(order in ("AB", "BA") for order in plan) and
            plan.count("AB") == plan.count("BA"), "plan must be balanced AB/BA")
    runs = study.get("runs")
    require(isinstance(runs, list) and len(runs) == 2 * len(plan),
            "incomplete or unexpected run matrix")
    previous_end = -1
    domain_identity = None
    pairs = []
    for index, order in enumerate(plan, 1):
        arms = {}
        for position, arm in enumerate(order):
            row = runs[2 * (index - 1) + position]
            require(isinstance(row, dict), "invalid run")
            require(integer(row.get("pair"), "pair", 1) == index and
                    row.get("arm") == arm, "unexpected pair or arm order")
            require(row.get("status") == "ok" and
                    integer(row.get("work_units"), "work_units", 1) == count and
                    row.get("result_sha256") == expected, "failed or unequal verified work")
            before, after = snapshot(row.get("before")), snapshot(row.get("after"))
            identity = (before.path, before.name, before.range_uj)
            require(identity[:2] == (study["domain_path"], study["domain_name"]),
                    "wrong energy domain")
            if domain_identity is None:
                domain_identity = identity
            require(identity == domain_identity, "domain range or identity changed between runs")
            start = integer(row.get("work_start_ns"), "work_start_ns")
            end = integer(row.get("work_end_ns"), "work_end_ns")
            require(previous_end < before.read_start_ns <= before.read_end_ns <= start
                    < end <= after.read_start_ns <= after.read_end_ns,
                    "overlapping run or workload outside energy interval")
            previous_end = after.read_end_ns
            data = interval(before, after, upper_power_uw=bound)
            require(data["energy_uj"] > 0, "zero delta: signal not resolved; no paired ratio")
            joules = data["energy_j"]
            elapsed = (end - start) / 1e9
            midpoint = data["duration_mid_ns"] / 1e9
            arms[arm] = {"energy_j": joules, "j_per_work": joules / count,
                         "work_seconds": elapsed, "energy_window_mid_seconds": midpoint,
                         "energy_window_lower_ns": data["duration_lower_ns"],
                         "energy_window_upper_ns": data["duration_upper_ns"],
                         "edp_window_j_s": joules * midpoint}
        ratios = {key: arms["B"][key] / arms["A"][key]
                  for key in ("energy_j", "j_per_work", "work_seconds", "edp_window_j_s")}
        pairs.append({"pair": index, "order": order, "arms": arms, "B_over_A": ratios})
    keys = pairs[0]["B_over_A"]
    summaries = {k: summarize([p["B_over_A"][k] for p in pairs]) for k in keys}
    by_order = {o: {k: summarize([p["B_over_A"][k] for p in pairs if p["order"] == o])
                    for k in keys} for o in ("AB", "BA")}
    return {"schema": "lume.en1.analysis.v0", "source": source,
            "status": "descriptive_only", "evidence_certified": False,
            "study_id": study["study_id"], "host_id": study["host_id"],
            "session_id": study["session_id"], "workload_id": study["workload_id"],
            "build_id": study["build_id"], "git_sha": study["git_sha"],
            "artifact_sha256": study["artifact_sha256"], "regime": study["regime"],
            "qualification_ref": study["qualification_ref"],
            "domain_path": study["domain_path"], "domain_name": study["domain_name"],
            "upper_power_uw_assumed": bound, "work_units": count,
            "oracle_sha256": expected, "count_pairs": len(pairs),
            "scope": "gross selected domain energy, not per-process or wall energy",
            "ratios_B_over_A": summaries, "ratios_by_order": by_order, "pairs": pairs,
            "limitations": ["source and oracle claims are supplied, not independently authenticated",
                            "positive counter delta does not establish metrological resolution",
                            "min/max are observed spread, not confidence intervals",
                            "no causal attribution to physical memory traffic or heat"]}


def reject_constant(value):
    raise InvalidStudy(f"non-finite JSON token: {value}")


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, f"duplicate key: {key}")
        result[key] = value
    return result


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("study", type=Path)
    args = parser.parse_args(argv)
    try:
        raw = args.study.read_bytes()
        study = json.loads(raw, parse_constant=reject_constant, object_pairs_hook=unique_object)
        result = analyze(study)
        result["input_sha256"] = hashlib.sha256(raw).hexdigest()
        print(json.dumps(result, indent=2, allow_nan=False))
        return 0
    except (InvalidStudy, MeasurementError, OSError, ValueError, OverflowError) as exc:
        print(json.dumps({"status": "invalid", "reason": str(exc), "evidence_certified": False}))
        return 2


if __name__ == "__main__":
    sys.exit(main())
