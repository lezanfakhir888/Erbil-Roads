# Detailed area analysis: methods and reporting guide

## Scope and question

The additional page measures the mapped motor-road inventory within a user-defined rectangle, square, circle, polygon, fixed grid cell or complete reference zone. It reports infrastructure supply, with actual geometry clipped to the selected area. It does not simulate traffic, crash occurrence or flood hydraulics.

The original overview remains available. Its 250/500/1000 m cells define preset analysis units. On the detailed page, **the selected boundary and the internal density grid are separate choices**. A circle or irregular polygon can be analyzed using, for example, 50 m internal cells; those cells do not replace the selected boundary.

## 1. Coordinates and source geometry

- Source: archived OpenStreetMap Erbil extract from the Geofabrik Iraq PBF, replication timestamp 2026-11-11T21:22:47Z.
- The raw extract SHA-256 is verified before detailed measurements are made.
- Original source ways are projected directly to WGS 84 / UTM zone 38N, EPSG:32638. The overview's drawing coordinates rounded to 1 mm are **not** used for detailed measurements.
- GEOS uses a 0.000001 m numerical precision grid to stabilize overlays where boundaries coincide. This is a numerical tolerance, not a claim of micrometre survey accuracy. Original mapping quality limits real-world accuracy.
- Geographic exports use WGS84 longitude/latitude via pyproj. Map measurements and bearings use the projected UTM plane.

Shapely wraps the GEOS geometry engine [D1]. Roads are intersected with the analysis polygon, and only nonzero line components are measured. A road crossing the boundary contributes only its inside portion. Lane counts and duplicate routing directions do not multiply physical length.

## 2. Data coverage and denominator

Let S be the requested polygon and C the union of the supplied study coverage. The polygon actually analyzed is:

**P = S ∩ C**

The report gives requested area A(S), analyzed area A(P), uncovered area, and coverage = 100 × A(P)/A(S).

Road data outside C was not bundled. Its absence is therefore not interpreted as zero roads. A selection wholly outside C is rejected. A selection partly outside C is clipped, reported and shown explicitly. Coverage is a boundary/data-availability measure, not a mapping-completeness or accuracy percentage.

Coverage is the modeled 150 m Ring Road interior. The observed arc and the dashed closure are separate; the latter defines area and contributes no road length. This is not an official municipal boundary. Complete coverage does not imply complete OSM mapping. An analysis touching the closure includes a separately labeled boundary layer in its ZIP.

## 3. Shape construction

Rectangles and squares are aligned to the projected UTM grid. A square uses equal side lengths. Arbitrary polygons are constructed from clicked vertices; self-crossing/invalid polygons are rejected rather than silently repaired into a different shape. The API also supports polygon holes, with independent known-geometry tests.

Circles use the drawn centre and metric radius. A GEOS buffer with 128 segments per quadrant creates 512 sides; its area differs slightly from πr². The analytic circle area, polygon area error and radius are recorded. Numerical polygonization is reported rather than presented as exact circular geometry.

Selections below 1 m² are rejected. There is no minimum road length requirement. Density for very small or boundary-fragment areas needs careful interpretation.

## 4. Whole-area and category calculations

For clipped road pieces j:

**L = Σ length(road_j ∩ P) / 1,000**, in km.

**A = area(P) / 1,000,000**, in km².

**D = L/A**, in km/km² [D3].

For group g (major, secondary, local or service):

**L_g = Σ length of clipped pieces assigned to g**

**D_g = L_g/A**

**Share_g = 100 × L_g/L**, when L > 0.

All category densities use the same land-area denominator. Shares sum to 100% when selected road length is positive. Group and OSM-highway totals are also retained. Groups follow OSM tags; they are not local statutory design classes [D4].

Separate mapped carriageways, service roads and mapped private/internal roads remain physical inventory. This is not lane-kilometres and not a verified public-access network.

## 5. Road counts and inventory aggregation

The report deliberately distinguishes:

| Count | Definition | Limitation |
|---|---|---|
| OSM ways | Distinct source way IDs with positive clipped length | One physical street can have several way IDs |
| Mapped name entries | Identical source names combined within the same road group; each unnamed way remains separate | Homonyms can merge; one street can appear in several categories |
| Clipped line parts | Line components after clipping | Depends on geometry fragmentation and boundary shape |

Each original-way row includes its source ID, names, OSM highway class, group, clipped length, number of parts and actual available tags. Named rows retain all contributing way IDs. Lengths are measured only inside P, even when a source way extends far outside the selection.

Do not relabel name-entry counts as a verified number of distinct physical streets. Use the source-way inventory when an unambiguous source-record count is required.

## 6. Four maps

### A. Clipped road inventory

The actual clipped line pieces, coloured by group, with original road names where available. Names use source Sorani/Kurdish tags where mapped and otherwise fall back to the mapped source name. A missing translation is not invented.

### B. Local density grid

Square cells are anchored to UTM grid multiples. For each cell Q_i:

**P_i = P ∩ Q_i**

**D_i = L(roads ∩ P_i) / A(P_i)**

Each boundary cell uses its actual area. A selection taken from a fixed overview cell also preserves the original grid ownership of road segments exactly on its shared grid edges. Arbitrary custom polygons include positive-length boundary lines; do not add overlapping/adjacent arbitrary selections without defining a union or edge-ownership rule. A segment lying on a shared grid edge has one owner, so it is counted once. The segment-splitting allocator is covered by synthetic tests with known answers.

The internal cell size can be 25, 50, 100, 250, 500 or 1,000 m. Auto selects a size suited to the selection's bounding extent. An explicit overly fine grid is rejected with a request to choose Auto or larger cells; it is not silently reported as the requested resolution. The cap is 2,500 potential grid boxes to keep interactive analysis practical.

Whole-area D is the area-weighted mean, Σ(A_i D_i)/Σ A_i. It is not the simple average of unequal cell densities. Cells with less than 25% of full-cell area remain in all totals but are omitted from the displayed min/quartile/median/max cell-density summary. This avoids letting extremely small edge fragments dominate those summary statistics. The exclusion is a documented research choice, not a design standard.

### C. Boundary-normalized circular-neighbourhood density

At a representative point x of each clipped cell, make a circular neighbourhood B_r(x). The report uses:

**D_r(x) = L(roads ∩ P ∩ B_r(x)) / A(P ∩ B_r(x))**

The circular neighbourhood concept is grounded in established line-density methods [D2]. This project explicitly **adapts** it by restricting both numerator and denominator to the selected area. It is a planar, boundary-normalized estimate, not an assertion that it reproduces a particular GIS program's default or ellipsoidal calculation. No traffic weights are applied.

The radius is user chosen (25-2,000 m), and the sampling spacing is the internal grid size. Window circles use 32 segments per quadrant (128 sides). The radius, clipped window length and area, sample coordinates and resulting density are exported for every sample.

Windows overlap: their values are not additive road lengths, counts or statistically independent observations. Changing radius changes the smoothing scale. This surface is a road-supply heatmap, not an incident or hazard heatmap.

Both density maps share the same numeric colour scale. Full measured range is the default. Optional 95th-percentile colour capping only increases display contrast: values above the cap share the highest colour, the legend shows ≥, and source values remain unchanged in tables and exports. Colour limits are not engineering adequacy thresholds.

### D. Dominant road category

For each cell, display the group with the greatest clipped road length. Zero-road cells have no dominant group. This is a composition map, not an assessment of a road's functional hierarchy or service quality.

## 7. Charts and real mapped attributes

- **Category composition:** length shares, using the same selected groups as the maps and tables.
- **Longest mapped name entries:** the top ten entries by clipped length. The inventory and ZIP contain all rows.
- **Density-area distribution:** actual clipped land area within descriptive density bands, not a count of cells.
- **Orientation:** each straight clipped segment's bearing is atan2(ΔE, ΔN), converted to degrees modulo 180 and weighted by length. Twelve 15° axial bins cover 0-180°. The rose mirrors each axial bin to its opposite bearing; do not count the mirrored spokes twice. These are undirected UTM grid bearings, not traffic movements. Spoke area is scaled to bin length.
- **Attribute coverage:** percentage of clipped length with an actual mapped surface/access/maxspeed/lanes/oneway tag, plus tagged-way counts and reported values. No tag is imputed. A missing tag is unknown. A mapped speed is not an observed operating speed; lanes do not establish capacity; absence of an access restriction tag does not prove public access.

Street labels, source IDs and source links enable verification. No traffic, crash or flood event is generated.

## 8. Accounting and validation

For each successful result, the engine checks:

- Σ cell road length = total clipped road length.
- Σ actual cell areas = analyzed polygon area.
- Category lengths sum to the road total.
- Axial orientation-bin lengths sum to the road total.
- Analyzed polygon validity.

Tests cover known rectangle/circle/square/concave/hole cases, clipping versus full source lengths, shared grid edges, partially uncovered selections, zero roads, invalid shapes, cache distinctions, API responses and WGS84 export round trips. Real-data cell checks compare against archived fixed-cell totals, allowing only numerical coordinate tolerances.

These are numerical/software checks. They do not establish real-world OSM completeness or positional accuracy. The field-validation log remains blank until you perform independent checks.

## 9. Engineering use and limits

Use the report to inventory mapped supply, compare categories, examine spatial contrasts, test analysis scales and select sites for closer review. Context tables use the same selected groups but different research boundaries; zones overlap, so differences are not temporal changes or a causal experiment.

Before recommending new connections, widening, access changes or drainage work, independently verify land use, barriers and legal access, junction connectivity, demand, turning movements, operating speeds, crash evidence, levels and drainage structures. Access management has an established safety basis, but site-specific selection is required [D7]. Drainage analysis requires rainfall/runoff, terrain and drainage geometry, as described by HEC-22 [D8]. Road density supplies none of those design inputs.

Do not use a high/low heatmap colour as a flood, crash, congestion or construction-priority label. No universal local design pass/fail density is imposed.

## 10. Export and reproducibility

The per-analysis ZIP contains:

- analysis.json: full numerical result and clipped geometry.
- road_ways.csv: all original-way rows.
- road_name_entries.csv: all aggregated name entries and contributing IDs.
- category_summary.csv: category length, counts, shares and density.
- density_cells.csv: local and neighbourhood inputs/outputs and sample coordinates.
- selection.geojson: requested and analyzed boundaries, WGS84.
- clipped_roads.geojson: actual clipped road pieces, WGS84.
- density_grid.geojson: clipped density cells and attributes, WGS84.
- metadata.json and CALCULATIONS.md: source, parameters, formulas, QA, versions and references.

The analysis ID is derived from source fingerprint, selection, groups, grid, radius, name and method version. Keep source files and parameters when comparing results. Printable reports contain an inventory excerpt; the full CSVs are the detailed appendices. Separate PNG map exports include units, scale, grid north and OSM attribution. Browser Print / Save PDF includes the visible report; preserve the associated data ZIP.

## References

[D1] Shapely 2.2.0 documentation, geometry operations, validity and STRtree. https://shapely.readthedocs.io/en/2.2.0/manual.html

[D2] Esri. How Line Density works. https://pro.arcgis.com/en/pro-app/3.3/tool-reference/spatial-analyst/how-line-density-works.htm

[D3] UN-Habitat (2016). City Prosperity Index: Methodology and Metadata, Street Density. https://unhabitat.org/sites/default/files/2019/02/CPI-METADATA.2016.pdf

[D4] OpenStreetMap Wiki. Key:highway. https://wiki.openstreetmap.org/wiki/Key:highway

[D5] OpenStreetMap Foundation. Copyright and License. https://www.openstreetmap.org/copyright

[D6] Geofabrik. Iraq OSM extract. https://download.geofabrik.de/asia/iraq.html

[D7] FHWA. Corridor Access Management, Proven Safety Countermeasures. https://highways.dot.gov/safety/proven-safety-countermeasures/corridor-access-management

[D8] FHWA (2024). Urban Drainage Design Manual, HEC-22, Fourth Edition. https://www.fhwa.dot.gov/engineering/hydraulics/library_arc.cfm?id=189&pub_number=22
