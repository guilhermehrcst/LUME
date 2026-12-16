#!/usr/bin/env python3
"""EN0: read-only Linux powercap discovery and conservative interval measurement.

Prototype, not a calibrated instrument or a per-process energy meter.
"""
import argparse
import json
import re
import sys
import time
from dataclasses import asdict, dataclass
from pathlib import Path

DEFAULT_ROOT = Path('/sys/class/powercap')
ZONE_NAME = re.compile(r'^[A-Za-z0-9_-]+(?::[0-9]+)+$')

class MeasurementError(Exception):
    pass

@dataclass(frozen=True)
class Zone:
    path: Path
    name: str
    range_uj: int

@dataclass(frozen=True)
class Snapshot:
    path: str
    name: str
    range_uj: int
    counter_uj: int
    read_start_ns: int
    read_end_ns: int


def uint_file(path):
    try:
        raw = path.read_text(encoding='ascii').strip()
    except (OSError, UnicodeError) as exc:
        raise MeasurementError(f'{path}: {exc}') from exc
    if not re.fullmatch(r'[0-9]{1,30}', raw):
        raise MeasurementError(f'{path}: invalid unsigned decimal counter')
    return int(raw)


def read_zone(path):
    path = Path(path).resolve(strict=True)
    try:
        name = (path / 'name').read_text(encoding='utf-8').strip()
    except (OSError, UnicodeError) as exc:
        raise MeasurementError(f'{path}: {exc}') from exc
    limit = uint_file(path / 'max_energy_range_uj')
    if not name or limit <= 0:
        raise MeasurementError(f'{path}: invalid domain metadata')
    return Zone(path, name, limit)


def discover(root=DEFAULT_ROOT):
    """Follow only powercap control/zone names, deduplicate sysfs aliases.

    Report unsupported/inaccessible domains, rather than inventing zero energy.
    Never sum domains: package and child zones can overlap.
    """
    root = Path(root)
    if not root.is_dir():
        return [], [{'path': str(root), 'reason': 'powercap directory unavailable'}]
    zones, unavailable, visited = [], [], set()
    queue = [(root, 0)]
    while queue:
        path, depth = queue.pop()
        try:
            canonical = path.resolve(strict=True)
            if canonical in visited:
                continue
            visited.add(canonical)
            if ZONE_NAME.fullmatch(path.name):
                try:
                    zone = read_zone(path)
                    snapshot(zone)  # confirm read permission and counter shape
                    zones.append(zone)
                except (MeasurementError, OSError) as exc:
                    unavailable.append({'path': str(path), 'reason': str(exc)})
            # Sysfs zone hierarchy plus flattened class symlinks. Never traverse unrelated links.
            for child in sorted(path.iterdir()):
                if child.is_dir() and (ZONE_NAME.fullmatch(child.name) or
                                      (depth == 0 and re.fullmatch(r'[A-Za-z0-9_-]+', child.name))):
                    queue.append((child, depth+1))
        except OSError as exc:
            unavailable.append({'path': str(path), 'reason': str(exc)})
    return sorted(zones,key=lambda z:str(z.path)), unavailable


def snapshot(zone):
    start = time.monotonic_ns()
    current = read_zone(zone.path)
    if current != zone:
        raise MeasurementError('domain identity or energy range changed')
    value = uint_file(zone.path / 'energy_uj')
    end = time.monotonic_ns()
    if not 0 <= value < zone.range_uj:
        raise MeasurementError('energy counter outside declared range')
    return Snapshot(str(zone.path),zone.name,zone.range_uj,value,start,end)


def interval(before, after, *, upper_power_uw):
    """Return a gross domain-energy interval under an explicit physical power bound.

    Bound is a caller-provided assumption, not a device power limit. We reject
    decreases because a wrap and a reset cannot be distinguished by these reads.
    A sufficiently short interval prevents an unobserved whole wrap under the bound.
    An upward reset or an incorrect physical bound cannot be ruled out by software.
    """
    if type(upper_power_uw) is not int or upper_power_uw <= 0:
        raise MeasurementError('positive integer conservative power bound required')
    if (before.path,before.name,before.range_uj)!=(after.path,after.name,after.range_uj):
        raise MeasurementError('domain identity or range changed')
    if before.range_uj <= 0 or not all(0 <= s.counter_uj < s.range_uj for s in (before,after)):
        raise MeasurementError('counter outside declared range')
    if not (0 <= before.read_start_ns <= before.read_end_ns < after.read_start_ns <= after.read_end_ns):
        raise MeasurementError('overlapping or invalid monotonic timestamps')
    duration_upper_ns = after.read_end_ns-before.read_start_ns
    duration_lower_ns = after.read_start_ns-before.read_end_ns
    bound_uj_ns = upper_power_uw*duration_upper_ns
    if bound_uj_ns >= before.range_uj*1_000_000_000:
        raise MeasurementError('interval too long to exclude an unobserved wrap at stated bound')
    delta = after.counter_uj-before.counter_uj
    if delta < 0:
        raise MeasurementError('counter decreased: reset/wrap ambiguous; discard interval')
    if delta*1_000_000_000 > bound_uj_ns:
        raise MeasurementError('counter delta exceeds stated physical bound')
    duration_mid_ns=(duration_lower_ns+duration_upper_ns)/2
    return {'status':'observed_delta' if delta else 'zero_delta_below_resolution_possible',
            'domain':before.name,'path':before.path,'energy_uj':delta,
            'energy_j':delta/1_000_000,'duration_lower_ns':duration_lower_ns,
            'duration_upper_ns':duration_upper_ns,'duration_mid_ns':duration_mid_ns,
            'average_power_w_estimate':delta*1000/duration_mid_ns,
            'upper_power_uw_assumed':upper_power_uw,
            'scope':'gross domain energy, including background activity; not process or wall energy',
            'before':asdict(before),'after':asdict(after)}


def main(argv=None):
    parser=argparse.ArgumentParser(description=__doc__)
    sub=parser.add_subparsers(dest='command',required=True)
    for name in ('probe','observe'):
        p=sub.add_parser(name)
        p.add_argument('--root',type=Path,default=DEFAULT_ROOT,help='non-default roots are fixtures, never hardware evidence')
        if name=='observe':
            p.add_argument('--zone',required=True,help='canonical path returned by probe')
            p.add_argument('--interval-ms',type=int,default=1000)
            p.add_argument('--upper-power-uw',type=int,required=True)
    args=parser.parse_args(argv)
    mode='hardware_observation_uncalibrated' if args.root==DEFAULT_ROOT else 'fixture_only'
    zones,unavailable=discover(args.root)
    if args.command=='probe':
        print(json.dumps({'mode':mode,'domains':[{'path':str(z.path),'name':z.name,'range_uj':z.range_uj} for z in zones],
                          'unavailable':unavailable,'status':'available' if zones else 'unsupported_or_unavailable'},indent=2))
        return 0 if zones else 2
    try:
        if not 1 <= args.interval_ms <= 60_000:
            raise MeasurementError('interval-ms must be in [1, 60000]')
        zone=next((z for z in zones if str(z.path)==args.zone),None)
        if zone is None:
            raise MeasurementError('requested zone unavailable; probe first')
        if args.upper_power_uw <= 0:
            raise MeasurementError('positive physical power bound required')
        if args.upper_power_uw*args.interval_ms*1_000 >= zone.range_uj*1_000_000:
            raise MeasurementError('requested interval cannot exclude a whole counter wrap at stated bound')
        before=snapshot(zone)
        time.sleep(args.interval_ms/1000)
        after=snapshot(zone)
        data=interval(before,after,upper_power_uw=args.upper_power_uw)
        print(json.dumps({'mode':mode,**data},indent=2,allow_nan=False))
        return 0
    except (MeasurementError,OSError) as exc:
        print(json.dumps({'mode':mode,'status':'invalid_or_unavailable','reason':str(exc)},indent=2))
        return 2

if __name__=='__main__': sys.exit(main())
