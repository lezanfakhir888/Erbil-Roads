# Verification record — archived version 3 corridor release

This historical record precedes the ring-interior revision. For current study boundaries and totals, see RESEARCH_GUIDE.md.

Prepared 12 November 2026. OSM snapshot: 2026-11-11T21:22:47Z.

## Automated verification

- 26 Python analysis/API/geometry/export tests pass with the pinned GIS dependencies.
- 11 JavaScript tests pass: overview-engine parity, translation parity in both pages, comparison edge cases, metric shape construction, small-circle numerical area, holes, heat-scale clamping and original-language names.
- Synthetic selections test known clipped lengths and areas, circles, squares, concave boundaries, holes, shared grid boundaries and fixed-cell edge ownership, zero roads, partial coverage and invalid polygons.
- WGS84 exports are transformed back to metric coordinates and checked against their recorded clipped lengths.
- Real-data selected-cell results agree with the archived fixed-cell measurements within numerical coordinate tolerance.
- Whole-zone detailed runs were checked for erbil, central and corridor150. Total road lengths are approximately 2375.713108, 527.853440 and 686.912719 km. Length, area, category and axial-orientation balances pass.

## Source and numerical precision

The detailed engine verifies the raw extract SHA-256 and reprojects original OSM coordinates. It does not measure from rounded overview drawing coordinates. A one-micrometre GEOS precision grid stabilizes coincident-boundary operations. This is numerical precision, not survey accuracy.

## Interactive verification

The overview can send a selected grid cell to the second page. Drawing and editing selections, report maps, table operations, English/Sorani presentation and exports are checked in the local Python preview during packaging. The initial setup uses the launcher and pinned GIS packages; later analysis is offline.

## Scientific limits

These checks do not establish real-world completeness or positional accuracy. Independent field validation remains pending.

Coverage is an operational research extent, not an official municipal boundary. The mapped 150 m road is an open arc; no missing ring was invented. Uncovered parts of custom selections are excluded from both numerator and denominator and reported.

OSM-way and name-entry counts have explicit definitions; neither is presented as a verified physical-street census. Density and orientation are infrastructure descriptors, not traffic, congestion, safety or flood predictions. No incidents or intervention benefits are fabricated.

JICA historical accident evidence and external Erbil flood research retain their stated scope and sources. They are not geocoded observations supplied by this project.
