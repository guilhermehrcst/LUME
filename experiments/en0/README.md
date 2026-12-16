# EN0 — Energy Measurement Foundation (experimental)

Standalone Python 3 prototype, isolated from Lume's IR, runtime and E2-R1. It reads Linux powercap sysfs attributes only. It never changes permissions, clocks, governors, power limits or other system settings. It does not estimate missing measurements, sum overlapping domains, or attribute gross domain energy to an individual process. Not a calibrated instrument.

## Verification

From this directory:

    python3 -m unittest -v test_powercap
    python3 powercap.py probe

Probe reports readable and unavailable domains; exit 2 means unavailable or unsupported. Non-default roots are fixture-only. To observe a domain, choose its canonical path from probe and provide a justified conservative upper power bound in microwatts (an assumption, not a configured cap). For example:

    python3 powercap.py observe --zone /path/from/probe --interval-ms 100 --upper-power-uw <justified-integer>

The command is an observation, not a workload benchmark. Raw snapshots and monotonic timestamp bounds accompany the result. Missing or invalid observations, decreasing counters (wrap/reset ambiguity), excessive intervals and implausible deltas are refused. An upward reset or incorrect power bound cannot be ruled out by two snapshots. A zero delta is not proof of zero consumption.

## Next research gates

EN0-A: qualify domains, resolution, counter behavior, instrumentation overhead, idle variability and uncertainty on physical hardware; compare separately with calibrated external metering where available. Record hardware, kernel, sensor identity, scope and assumptions. No primary energy evidence yet.

EN1: preregister a separate M6-like/M7-like matched-work comparison, independently verify results, preserve floating-point evaluation order, pair and randomize trials, measure sufficient work to resolve the sensor signal, and report gross energy, latency, joules per verified result and EDP. Do not instrument E2-R1 primary timing. Logical bytes are not physical DRAM traffic.

EN2: materialize vs recompute. EN3: energy-aware cost models only after reproducible evidence. No automatic thermal or power control.

Reference: https://docs.kernel.org/power/powercap/powercap.html
