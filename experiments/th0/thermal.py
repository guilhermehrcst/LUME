#!/usr/bin/env python3
"""TH0: read-only Linux thermal-zone snapshots, not calibrated heat measurements."""
import argparse
import json
import re
import sys
import time
from dataclasses import asdict, dataclass
from pathlib import Path

DEFAULT_ROOT = Path("/sys/class/thermal")
ZONE = re.compile(r"thermal_zone[0-9]+")


class ThermalError(ValueError):
    pass


@dataclass(frozen=True)
class Sensor:
    path: str
    zone_type: str


def read_sensor(path):
    path = Path(path).resolve(strict=True)
    zone_type = (path / "type").read_text(encoding="utf-8").strip()
    if not zone_type:
        raise ThermalError("empty zone type")
    return Sensor(str(path), zone_type)


def snapshot(sensor):
    start = time.monotonic_ns()
    current = read_sensor(sensor.path)
    if current != sensor:
        raise ThermalError("zone identity changed")
    raw = (Path(sensor.path) / "temp").read_text(encoding="ascii").strip()
    end = time.monotonic_ns()
    if not re.fullmatch(r"-?[0-9]{1,10}", raw):
        raise ThermalError("invalid raw temperature")
    value = int(raw)
    if value < -273150:
        raise ThermalError("temperature below absolute zero")
    return {"sensor": asdict(sensor), "temp_millicelsius": value,
            "read_start_ns": start, "read_end_ns": end}


def discover(root=DEFAULT_ROOT):
    sensors, unavailable, seen = [], [], set()
    try:
        entries = sorted(Path(root).iterdir())
    except OSError as exc:
        return [], [{"path": str(root), "reason": str(exc)}]
    for path in entries:
        if not ZONE.fullmatch(path.name):
            continue
        try:
            sensor = read_sensor(path)
            if sensor.path in seen:
                continue
            seen.add(sensor.path)
            snapshot(sensor)
            sensors.append(sensor)
        except (OSError, UnicodeError, ValueError, RuntimeError) as exc:
            unavailable.append({"path": str(path), "reason": str(exc)})
    return sensors, unavailable


def observe(sensor, count, interval_ms):
    if type(count) is not int or not 1 <= count <= 600:
        raise ThermalError("count must be in [1, 600]")
    if type(interval_ms) is not int or not 10 <= interval_ms <= 60000:
        raise ThermalError("interval-ms must be in [10, 60000]")
    if (count - 1) * interval_ms > 600000:
        raise ThermalError("requested trace exceeds 10 minutes")
    values = []
    for i in range(count):
        if i:
            time.sleep(interval_ms / 1000)
        try:
            values.append(snapshot(sensor))
        except (OSError, UnicodeError, ValueError, RuntimeError) as exc:
            return {"status": "incomplete", "samples": values,
                    "missing_index": i, "reason": str(exc)}
    return {"status": "observed_uncalibrated", "samples": values}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    for name in ("probe", "observe"):
        p = sub.add_parser(name)
        p.add_argument("--root", type=Path, default=DEFAULT_ROOT)
        if name == "observe":
            p.add_argument("--zone", required=True)
            p.add_argument("--count", type=int, default=1)
            p.add_argument("--interval-ms", type=int, default=1000)
    args = parser.parse_args(argv)
    mode = "host_sysfs_uncalibrated" if args.root == DEFAULT_ROOT else "fixture_only"
    sensors, unavailable = discover(args.root)
    result = {"schema": "lume.th0.v0", "mode": mode,
              "scope": "reported thermal-zone temperature, not heat flux or energy"}
    if args.command == "probe":
        result.update(status="available" if sensors else "unsupported_or_unavailable",
                      sensors=[asdict(s) for s in sensors], unavailable=unavailable)
        code = 0 if sensors else 2
    else:
        try:
            sensor = next((s for s in sensors if s.path == args.zone), None)
            if sensor is None:
                raise ThermalError("selected zone unavailable; probe first")
            result.update(observe(sensor, args.count, args.interval_ms))
            code = 0 if result["status"] == "observed_uncalibrated" else 2
        except ThermalError as exc:
            result.update(status="invalid_or_unavailable", reason=str(exc))
            code = 2
    print(json.dumps(result, indent=2, allow_nan=False))
    return code


if __name__ == "__main__":
    sys.exit(main())
