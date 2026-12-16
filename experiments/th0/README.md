# TH0 — Thermal observation foundation (experimental)

**Status: standalone read-only prototype; no qualified physical thermal evidence.**

Collect the Linux generic thermal sysfs zone's `type` and `temp` attributes.
The numeric temperature is in millidegrees Celsius; record the raw integer,
sensor identity and monotonic read-time bounds. This deliberately limits scope
to generic thermal zones rather than assuming all hwmon inputs are Celsius.

    python3 -m unittest -v test_thermal
    python3 thermal.py probe
    python3 thermal.py observe --zone /canonical/path/from/probe --count 10 --interval-ms 1000

Choose a zone explicitly; do not average unrelated zones. Sysfs aliases are
deduplicated by canonical path. Missing, invalid and inaccessible sensors are
reported, never substituted with zero. A failed trace preserves samples already
read and reports the missing index with exit status 2. The interval is a delay
between reads, not an exact periodic schedule; use timestamps. Non-default roots
are fixture-only; default-root output is host sysfs reporting, not proof of a
physical host, sensor calibration or placement.

TH0 reads generic thermal sysfs only. It does not write trip points, cooling
devices, governors, clock settings or power caps. It does not infer heat flow,
cooling load or water consumption from temperature. Thermal inertia, location,
ambient temperature, fan response, firmware reporting and sensor sampling can
all confound a comparison. A temperature observation is not heat energy.

Next: on qualified hardware, identify the physical location/meaning of each
sensor, measure update cadence, uncertainty, idle drift and instrumentation
overhead; align clocks with EN1 using recorded read bounds. Report temperature
traces with ambient and cooling-state observations. No automatic control.
Separate exploratory thermal observations from primary energy/time experiments.

Reference: https://docs.kernel.org/driver-api/thermal/sysfs-api.html
