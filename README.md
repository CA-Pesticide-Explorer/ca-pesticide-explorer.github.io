# California Pesticide Data Explorer

An interactive, noncommercial proof of concept for making California's publicly released pesticide datasets easier to explore. Nine dashboards bring together pesticide use, sales, environmental monitoring, residue monitoring, enforcement and illness surveillance in one consistent interface.

**[Explore the website](https://ca-pesticide-explorer.github.io/)** · [Gallery](https://ca-pesticide-explorer.github.io/viz-gallery.html) · [Maps](https://ca-pesticide-explorer.github.io/maps.html)

> This is an independent prototype, not an official California Department of Pesticide Regulation (DPR) product or an agency endorsement. It uses publicly released data only. The dashboards are exploratory and are not regulatory compliance, exposure, or health-risk assessments.

## Dashboard portfolio

| Dashboard | Explore | Source & methodology |
| --- | --- | --- |
| Pesticide Use Atlas | [Maps, ingredients, categories, crops and use sectors](https://ca-pesticide-explorer.github.io/california-pesticides.html) | [PUR public archive](https://files.cdpr.ca.gov/pub/outgoing/pur_archives/) · [Notes](data/pesticides/README.md) |
| 1,3-D Use & Fumigation Trends | [Monthly use, prior decade maximum, crops and regions](https://ca-pesticide-explorer.github.io/1-3-d-fumigation.html) | [DPR public 1,3-D summary](https://www.cdpr.ca.gov/environmental-monitoring/air-monitoring/) · [Notes](data/fumigation/README.md) |
| Pesticide Sales | [Annual sales, top-20 Pareto and decade comparisons](https://ca-pesticide-explorer.github.io/california-pesticide-sales.html) | [MillPay public data](https://apps.cdpr.ca.gov/docs/mill/) · [Notes](data/mill/README.md) |
| Air Monitoring Network | [Sampling, detections and monitoring trends](https://ca-pesticide-explorer.github.io/air-monitoring.html) | [PAMR](https://www.cdpr.ca.gov/environmental-monitoring/air-monitoring/) · [Notes](data/air-monitoring/README.md) |
| Surface Water Pesticide Atlas | [Water and sediment monitoring](https://ca-pesticide-explorer.github.io/surface-water.html) | [SURF](https://www.cdpr.ca.gov/environmental-monitoring/surface-water/) · [Notes](data/surface-water/README.md) |
| Groundwater Monitoring Atlas | [Well monitoring and detections](https://ca-pesticide-explorer.github.io/groundwater.html) | [WIDB](https://calpip.cdpr.ca.gov/wellInventoryDatabase.cfm) · [Notes](data/groundwater/README.md) |
| Fresh Produce Pesticide Residue Explorer | [Residue monitoring results](https://ca-pesticide-explorer.github.io/produce-residues.html) | [DPR residue monitoring](https://www.cdpr.ca.gov/residue-monitoring/) · [Notes](data/produce-residues/README.md) |
| Pesticide Enforcement & Compliance | [Inspection and enforcement activity](https://ca-pesticide-explorer.github.io/pesticide-enforcement.html) | [DPR enforcement](https://www.cdpr.ca.gov/enforcement/) · [Methods](docs/pesticide-enforcement-methods.md) |
| Pesticide Illness Surveillance | [Reported illness trends](https://ca-pesticide-explorer.github.io/pesticide-illness.html) | [CalPIQ](https://apps.cdpr.ca.gov/calpiq/calpiq_input.cfm) · [Notes](data/pesticide-illness/README.md) |

## What the prototype demonstrates

- Interactive maps, county drill-down, active ingredient filters and comparable reporting periods.
- Consistent, responsive D3 visualizations, including accessible labels and reduced-motion controls. Hover over navigation titles to reveal section links; use ArrowDown with a keyboard or tap on touch screens.
- Reproducible public-data processing, source citations and explicit reporting limitations.
- A static architecture that can be reviewed and hosted without a database or authenticated internal data connection.

## Interpreting the data

Published snapshots differ by program and are updated on different schedules. PUR currently displays the ten complete official years 2015–2024 and uses 2014 as the comparison baseline; MillPay displays 2016–2025 plus available partial 2026 data. Public 1,3-D reporting is quarterly; other monitoring and surveillance datasets have their own coverage. Refer to the reporting period and source notes on each dashboard rather than interpreting the site as real-time data.

Sales are not applied use. Monitoring detections do not measure the number of people exposed or establish environmental prevalence, and illness surveillance does not establish incidence. Missing, suppressed, provisional and unavailable results are kept distinct from zero. County and section-level PUR summaries may have different bases; no confidential or missing quantities are inferred.

## Source code and reproducibility

| Directory | Contents |
| --- | --- |
| `assets/` | Shared design, D3 charts, maps, and previews |
| `data/` | Public aggregate snapshots, provenance, and data-specific notes |
| `scripts/` | Reproducible preparation and validation scripts |
| `docs/` | Methods and security documentation |

To run locally from the repository root:

```sh
python -m http.server 8000
```

Open http://localhost:8000. Python 3 and Node.js are required for the validation scripts:

```sh
node scripts/test-security.cjs
```

The validation suite checks the pinned D3 dependency, static content security policy, CSV formula safety, map data integrity, basemap URL handling, and shared page styling. See [security documentation](docs/security.md).

## Maintenance

Updates should be based only on independently verified, officially published public data. Preserve source URLs, reporting dates, source hashes, definitions, suppression and quality flags; validate changes in a separate branch and review before publication. The current prototype does not promise continuous or real-time updates.

Questions, feedback, and documented corrections may be submitted through the repository's issue tracker. Do not include personal, confidential, or unpublished information.

