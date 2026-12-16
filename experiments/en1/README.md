# EN1 — Matched-work energy study (draft protocol v0)

**Status: tooling and draft protocol only. No physical benchmark data or
validated energy-saving result.** This is independent of E2-R1; do not change
its primary timing procedure or reuse historical timing as energy evidence.

## Question and design

Can removing intermediate materialization reduce gross selected-domain energy
for the same verified result? Compare the M6-like two-pass in-place chain
(A: D=A+B, then D=D+C) with M7-like fused evaluation (B: E=(A+B)+C).
M6/M7 document 24 vs 16 logical bytes per element, not measured DRAM traffic.
Preserve one destination, allocation policy, input data and arithmetic order;
start with i32 wrapping arithmetic and verify the complete output against the
independent Lume oracle. A future f32 study must preserve intermediate rounding
and exclude reassociation/fast-math. No code is changed in the runtime here.

Hypothesis: B may reduce gross joules per verified work unit. It may instead
be neutral or increase energy. Compare time and EDP, not power alone.
Temperature differences are exploratory; TH0 does not quantify heat.

## Gates before data collection

1. Qualify EN0 on physical Linux: identify one non-overlapping energy domain,
   justify the conservative power bound and measure idle variability, counter
   resolution/update cadence, wrap risks, instrument overhead and repeatability.
   An available counter alone is insufficient; if possible compare its scope
   with calibrated external metering. Record TH0 zone type, location and behavior
   separately. Do not modify system power or thermal settings.
2. Implement and audit a dedicated runner, not the E2-R1 timing runner. Preallocate
   and warm equivalently, verify all outputs independently outside measured work,
   prevent dead-code elimination, retain results or independent checks, audit
   assembly and log logical work counts. Measure and bound boundary overhead.
   Choose batch lengths from a separate qualification pilot: larger than the
   sensor resolution, but short enough to exclude unobserved wraps at the
   justified bound. Preserve failed intervals and do not retry selectively.
3. Finalize and commit a preregistration **before physical primary runs**:
   exact workload matrix (sizes, dtype, repetitions and memory regime), host,
   compiler/flags, source/binary SHA, batch size, resolution threshold, cooldown,
   balancing/randomization seed, exclusion criteria, uncertainty method and
   meaningful effect threshold. The present draft is not that preregistration.
4. Per homogeneous cell/session, plan at least 12 paired batches, balanced
   AB/BA with randomized block order fixed before collection. Use the same
   inputs, verified work count, physical domain, build, allocation regime and
   ambient conditions; log sequence, thermal state, background activity,
   frequency/throttling and sensor assumptions. Keep raw snapshots, oracle
   output/digests, logs and the complete planned matrix. If incomplete, report
   invalid rather than dropping inconvenient pairs. Repeat on independent
   physical machines and do not pool heterogeneous sessions.

## Analysis contract

`example_fixture.json` describes the input schema. All values in that example
are invented to exercise arithmetic. A/B correspond to two-pass/fused. Record
one homogeneous cell per JSON file; plan array declares order of every pair,
and runs appear in that exact chronological order. Work start/end are monotonic
nanoseconds on the same host/session clock as the EN0 before/after readings.
The gross energy interval must enclose the workload. Input carries a source
classification, session and host identity, source commit, binary SHA-256,
workload/build identity, regime, oracle digest and work count, selected domain,
assumed power bound and reference to sensor qualification. Oracle digest must
represent the canonical output of the complete matched batch; a runner must
create and verify it independently. The analyzer cannot authenticate these claims.

From this directory:

    python3 -m unittest -v test_analyze
    python3 analyze.py example_fixture.json

The analyzer reconstructs each interval through EN0 rather than trusting a
precomputed energy number. It rejects invalid timestamps, mismatched scope,
unmatched work, failed oracle, invalid or missing runs, zero-delta observations,
unbalanced or incomplete plans. It emits gross joules, joules/work unit, measured
work elapsed time, energy-window duration bounds and EDP based on gross energy
times the energy-window midpoint duration (not exact process EDP). It retains
paired B/A ratios, median and observed range overall and by AB/BA order, plus
input SHA-256. These are descriptive statistics; observed range is not a confidence
interval. The future preregistration must specify inferential uncertainty and
instrument-resolution assessment; no PASS/savings verdict is automated.

A supplied `reported_hardware_unverified` study needs at least 12 pairs and
remains unverified. A `fixture_only` study can use two. The output always sets
`evidence_certified=false`. Missing qualification or unverified provenance
cannot be remedied by changing a label. No collector/runner currently emits
this full schema automatically; the next milestone is implementation and
qualification of that runner before any primary experiment.
