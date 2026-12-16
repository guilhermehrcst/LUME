# W0 — Water and Resource Accounting (experimental)

A deterministic Python 3.10+ standard-library scenario model. Not a sensor, calibrated cooling model, regulatory water inventory or life-cycle assessment. No real facility data or measured Lume savings are included.

## Run locally

From this directory:

    python3 -m unittest -v test_water_model
    python3 water_model.py example_low_grid.json
    python3 water_model.py example_high_grid.json

Inputs and outputs are explicitly hypothetical. The examples compare four scenarios at equal useful-work count over 8760 hours, starting from 10 MW average IT load; the efficient hybrid case assumes 20% lower IT energy, not an experimentally measured gain.

## Boundaries

For each period:

- facility energy (kWh) = IT energy (kWh) * PUE
- site water consumption (L) = IT energy (kWh) * site WUE (L/kWh IT)
- electricity-related upstream water consumption (L) = facility energy (kWh) * grid water factor (L/kWh facility)
- total modeled water consumption = site + upstream

Assume all facility energy is grid electricity. Factors are fixed inputs for each period, not thermodynamic predictions. Grid factor must denote consumption (not withdrawal), with consistent accounting boundaries and no double counting of site consumption. Aggregate metrics are computed as ratios of sums of the corresponding quantities (energy-weighted PUE and WUE). Comparisons require identical period IDs, durations and useful-work counts; semantic equivalence, correctness, throughput and thermal/service feasibility are external requirements.

The three-objective Pareto comparison keeps energy, site water and upstream water separate. The crossover is an analytic comparison under a hypothetical common uniform grid-water factor. Neither is a cooling-system recommendation. Water balance helper computes a separate inventory residual; returned water is not necessarily usable water. Mixed energy sources, water quality, scarcity, heat transfer, climate and cooling dynamics are outside scope.

## Research gates

W1: qualify EN0 energy evidence and establish a separate matched-work thermal protocol with calibrated observations and uncertainty. W2: calibrate cooling and water models with actual site electricity, water, weather, cooling mode and source/return records. W3: explore constrained resource optimization only with validated evidence and service/thermal limits. No automatic control.

References (methodological framing, not the source of synthetic coefficients):

- ISO/IEC 30134-9:2022 WUE overview: https://www.iso.org/standard/77692.html (no claim of conformity).
- DOE FEMP cooling water efficiency: https://www.energy.gov/cmei/femp/cooling-water-efficiency-opportunities-federal-data-centers
- Lei et al. (2025): https://doi.org/10.1016/j.resconrec.2025.108310
