# Research guide - GIS-Based Analysis of Road Network Density in Erbil City

This software measures real mapped road geometry. Your academic contribution is the transparent study design, independent checks and interpretation. The delivered program is ready to run; it does not claim you have already completed a field survey or obtained departmental approval.

## 1. Understand the question

GIS combines located geometry, attributes and spatial operations. Here, road lines have OSM IDs, names and highway classes; polygons define study areas and cells. The basic indicator is:

**D = L / A**, where L is mapped motor-road carriageway length in km, A is land area in km², and D is km/km².

It answers where mapped infrastructure is concentrated. It cannot independently answer whether traffic is congested, a junction is unsafe, a road will flood or a new road should be built.

## 2. Choose and state the study boundary

| Zone | Exact definition | Appropriate description |
|---|---|---|
| ring60 | Named Kurdistan Street mainline ways polygonized; face containing Erbil Citadel | Inside the mapped 60 m Ring Road |
| ring100 | Named Peshawa Qazi Street mainline ways polygonized; face containing the Citadel | Inside the mapped 100 m Ring Road |
| erbil | Named 120 M Ring Road mainline ways polygonized; face containing the Citadel | Inside the mapped 120 m Ring Road |
| ring150 | One observed 150 Meter Street mainline joined with a modeled closure across the missing azimuths | Inside the **modeled** 150 m Ring Road boundary |
| central | 2,500 m UTM radius around 36.1911 N, 44.0092 E, clipped to erbil | Supplemental Citadel reference area |

The 150 m polygon uses the longest continuous mapped mainline carriageway. In EPSG:32638,
the modeling script centers the missing arc on the Citadel, follows the remaining
azimuth sweep, and smoothly interpolates between the two mapped endpoints'
distances from the Citadel. It samples the curve at roughly 100 m intervals and
preserves the exact mapped endpoints. The closure is neither an official plan
alignment nor a road in the inventory. Its source components are exported
separately as the mapped-arc and modeled-closure GeoJSONs.

The model covers a hypothetical boundary, not an administrative limit. Use the
JICA [road hierarchy table](https://openjicareport.jica.go.jp/pdf/12387932_04.pdf#page=36)
and [150 m route diagram](https://openjicareport.jica.go.jp/pdf/12387932_03.pdf#page=300)
as planning context only. Compare alternative closures before making
boundary-sensitive claims. These nested study areas are not independent
observations or before/after comparisons.

## 3. Data provenance

- Original: OpenStreetMap contributors; Iraq PBF supplied by Geofabrik [S1, S2].
- Snapshot: 2026-11-11T21:22:47Z. This is a database replication date, not proof that each road was surveyed that day.
- Broad extract: W=43.86, S=36.07, E=44.20, N=36.34 degrees. Eligible source ways with a node in that extent were archived.
- Measurement CRS: WGS 84 / UTM zone 38N, EPSG:32638; coordinates in metres.
- Map: locally rendered vector geometry. No Google, satellite or commercial basemap is used.
- Software: Python GIS preparation; a standard-library Python local API; Canvas/JavaScript presentation. Source code and local Arabic-script font are supplied.
- Refresh is optional and changes the snapshot. Keep the bundled data unchanged to reproduce the numbers below.

The raw extract fingerprint is:

`d4b71855376a17c9b9a5550eb4dfe878c9590e68e84fc8087909e929b67be29a`

Road inclusion: motorway, trunk, primary, secondary, tertiary, residential, unclassified, living_street, service and their selected road links. Construction, tracks, footpaths and cycleways are excluded. Separate physical carriageways count separately. Mapped private/internal roads remain in the inventory; lane counts and duplicate routing directions do not multiply length. These conventions differ from a single-centreline public-street indicator.

## 4. Reproducible calculations

1. Read original OSM geometry and tags; retain original way IDs for checks.
2. Reconstruct and document study polygons.
3. Project to metric coordinates before measuring; do not use longitude/latitude degrees as distances.
4. Clip every eligible road to the chosen study zone.
5. Make 250 m, 500 m and 1,000 m grids anchored to UTM multiples of their size.
6. Clip boundary cells to the actual study polygon.
7. Split road segments at grid lines. Shared boundary segments have one owner.
8. Sum lengths by road group and cell. Compute D_i = L_i/A_i.
9. Verify sum(L_i) equals the zone road length and sum(A_i) equals its land area.
10. Compute total D = sum(L_i)/sum(A_i), equivalently sum(A_i D_i)/sum(A_i).

A full 500 m cell has area 0.25 km², but an edge fragment may not. Never divide every edge-cell road length by 0.25 automatically. Tiny fragments remain in totals; cells covering less than 25% of a full cell are excluded from the high-density ranking. That exclusion is an analysis choice, not a legal standard.

## 5. Actual supplied results (all included road groups)

| Study zone | Area km² | Mapped road km | Density km/km² | 500 m cells |
|---|---:|---:|---:|---:|
| Inside the 60 m Ring Road (Kurdistan Street) | 7.638040 | 217.252722 | 28.443518 | 40 |
| Inside the 100 m Ring Road (Peshawa Qazi) | 46.893254 | 1228.672780 | 26.201483 | 218 |
| Inside the 120 m Ring Road | 101.945016 | 2375.713108 | 23.303867 | 457 |
| Inside the 150 m Ring Road (modeled closure) | 371.821969 | 5113.165384 | 13.751649 | 1582 |
| Central Erbil within 2.5 km of the Citadel | 19.632983 | 527.853440 | 26.886054 | 100 |

Do not add zone lengths to obtain a citywide total: zones can overlap. Do not compare this inventory directly to JICA Table 7.1.1: the year, study extent and road inventory/classification differ.

## 6. A worked example and a real comparison

For erbil, all groups and a 500 m grid:

- Cell 500-13-11: L = 10.029872 km; A = 0.250000 km²; D = 40.119488 km/km².
- Cell 500-13-17: D is approximately 39.424785 km/km².
- The dashboard computes A minus B and the percentage difference relative to B from full precision. A is about 1.8% higher in mapped road density.

Choose the two IDs in the comparison dropdowns to reproduce the result. You can also choose Pick A/B on map or use the inspector buttons. Filter changes update both values. Zone/grid changes clear both IDs because their definitions change. With B=0, a percentage relative to B is undefined; compare the absolute difference instead.

## 7. Sensitivity and uncertainty

In Research & evidence > Sensitivity & validation, compare grids. Whole-zone density is constant across grid sizes; cell medians, threshold-area totals and local rankings can change. This is an example of the modifiable areal unit problem. The median is an unweighted descriptive statistic of the current cells, not the whole-zone density.

Repeat the analysis without service roads. Explain how road definitions change the numerator. Compare zones with care: open land, developed land, private networks and mapping completeness can differ.

No independent survey accuracy percentage has been established. The software checks accounting and geometry; those checks do not prove real-world completeness or positional accuracy.

## 8. Evidence-based engineering interpretation

**High relative density:** check parallel carriageways, service roads, access restrictions, category mix and edge fragments first. If independent observations identify driveway/junction conflicts or unsafe crossings, investigate access management, crossing provision and operating speed. FHWA's corridor access-management guidance supports these options [S5]. Do not prescribe road removal, widening or signals from density alone.

**Low relative density:** verify land use and mapping completeness first. For a genuinely built-up area, examine block size, intersections, walking detours, barriers and emergency access. A candidate connection requires demand, land, utilities, drainage and local planning checks. UN-Habitat stresses combining density with intersection connectivity [S3].

**Benchmarks:** UN-Habitat's CPI metadata (2016) uses a 20 km/km² reference for its street-density indicator [S3]. It is not an Iraqi design requirement and does not share all this inventory's conventions. The dashboard's 0-5, 5-10, 10-15, 15-20 and 20+ bands are descriptive. The adjustable highlight threshold is not a pass/fail test.

All engineering advice is conditional screening guidance. Confirm the applicable KRG/Iraqi standards and site measurements before design.

## 9. Floods and road safety: evidence actually available

- **Road safety:** JICA (2024), Figure 7.1.7 (printed I-7-5 / PDF page 105), shows annual accident, injury and death series for 2012-2021 based on Erbil Traffic Police. A credited educational figure excerpt is shown in the evidence tab [S4]. Counts were not estimated from bar heights. The geographic/reporting scope and definitions need confirmation before rates are calculated. No verified geocoded crash file was acquired, so there is no invented crash-point layer, hotspot calculation or density-safety correlation.
- **Floods:** Mustafa et al. (2023) presents HEC-RAS 2-D modeling for Erbil, with terrain and land-cover inputs and historical-event discussion [S7]. Those external model outputs were not acquired as a verified reusable spatial file or recomputed here. The dashboard does not assign a flood depth or risk label to roads.
- **Drainage guidance:** FHWA HEC-22, fourth edition (2024), covers runoff and pavement/gutter/inlet/pipe drainage [S6]. Applying it needs actual rainfall/IDF data, catchments, surveyed elevations, crossing/drainage dimensions and condition. Road density supplies none of those hydraulic inputs.

Request anonymized, geocoded crash records from Erbil Traffic Police and appropriate survey/drainage/flood records from the relevant municipality/directorate. Keep source permissions, dates, CRS, coverage and uncertainty. Do not claim such data was collected until you have it.

## 10. Your validation work

Create a sampling plan that covers different road groups and different parts of each study zone. The sample size and method should be agreed with your supervisor rather than represented as a universal requirement.

For each sampled road, record:

- Sample ID, OSM way ID, location and road group.
- Independent reference or site-visit date and method.
- Whether the road exists; mapped name/class and legal/public access.
- Missing/extra mapped features and any positional/length discrepancy.
- Photo/reference ID, uncertainty and correction decision.

Use VALIDATION_LOG.csv as a blank recording sheet. It intentionally contains no fictional observations. If corrections are made, archive the original, record the reason and rebuild. Report what your sample supports, not an unsupported accuracy claim for the entire city.

## 11. Report structure and figures

1. Title page, abstract and keywords.
2. Introduction: local context, problem, aim, research questions and scope.
3. Literature: GIS, length/area density, connectivity, JICA context, drainage and safety limits.
4. Data/methods: provenance, dates, CRS, road conventions, boundaries, grids, equations, QA and validation.
5. Results: zone totals, road-group shares, density maps, A/B example and grid sensitivity.
6. Discussion: observed spatial differences, competing explanations, independent checks and conditional recommendations.
7. Conclusions: findings supported by data, limitations and next steps.
8. References, data/code availability, appendices and validation records.

Suggested figures: study boundaries; road network with names; 500 m density map; 250/500/1000 sensitivity maps; category composition; two-cell comparison. Every figure caption should state zone, snapshot date, selected road groups, units, CRS and source attribution. For a grayscale print, include values/tables so interpretation does not rely only on colour.

Use Export research notes for a bilingual starting text with the current measurements and references. It is not a substitute for your own field work, reasoning or department's submission requirements. Print the current research tab to PDF if needed.

## 12. Short presentation sequence

Open the dashboard offline; explain L/A; show road categories and original OSM links; inspect a cell and its live calculation; compare A/B; switch grid sizes and show conserved totals; show the four ring interiors and explain why the dashed 150 m closure is excluded from road length; open engineering and evidence tabs; finish with your own validation findings and limitations.

## References

[S1] OpenStreetMap contributors. Iraq extract, snapshot 2026-11-11T21:22:47Z. Geofabrik.

https://download.geofabrik.de/asia/iraq.html

Actual road geometry and original name/class tags. Bundled extract; not a traffic or survey dataset.

[S2] OpenStreetMap Foundation. Copyright and License (ODbL 1.0).

https://www.openstreetmap.org/copyright

Attribution and database reuse terms. Software and font licences are separate.

[S3] UN-Habitat (2016). City Prosperity Index: Methodology and Metadata. “Street Density” indicator.

https://unhabitat.org/sites/default/files/2019/02/CPI-METADATA.2016.pdf

Defines street length per land area. Warns that density must be combined with intersection density to assess permeability.

[S4] JICA / KRG (2024). Project for Update of Erbil City Master Plan towards Sustainable City Development. Final Report, Part I, Chapter 7.

https://openjicareport.jica.go.jp/pdf/12387932_02.pdf#page=101

Local road-network context; Table 7.1.1; historical police-based accident chart, Figure 7.1.7 (printed I-7-5, PDF page 105). Different road definitions and dates prevent direct comparison with this inventory.

[S5] FHWA (2021). Corridor Access Management. Proven Safety Countermeasures, FHWA-SA-21-040.

https://highways.dot.gov/safety/proven-safety-countermeasures/corridor-access-management

Evidence-based options for managing driveways, junction conflicts, and movements. Apply only after site-specific engineering review; this is U.S. guidance, not an Iraqi design code.

[S6] FHWA (2024). Urban Drainage Design Manual, HEC-22, Fourth Edition. HIF-24-006.

https://www.fhwa.dot.gov/engineering/hydraulics/library_arc.cfm?id=189&pub_number=22

Hydrology, pavement/gutter drainage, inlets, pipes and detention. Supports the drainage data checklist, not a flood prediction from road density.

[S7] Mustafa, A., Szydłowski, M., Veysipanah, M. & Hameed, H. M. (2023). GIS-based hydrodynamic modeling for urban flood mitigation in fast-growing regions: a case study of Erbil, Kurdistan Region of Iraq. Scientific Reports 13, 8935.

https://doi.org/10.1038/s41598-023-36138-9

Published Erbil HEC-RAS 2-D study. Its model and historical-event discussion are external evidence; its flood outputs are not bundled or recomputed here.

[S8] UNESCO World Heritage Centre. Erbil Citadel, property 1437.

https://whc.unesco.org/en/list/1437/

Citadel reference location for the central research zone (36.1911° N, 44.0092° E).

[S9] OpenStreetMap Wiki. Key:highway; Key:name.

https://wiki.openstreetmap.org/wiki/Key:highway

Meaning of OSM classification tags. Classification is community mapping, not an official local road-design class.