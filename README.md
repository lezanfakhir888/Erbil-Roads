# Erbil Road Density Atlas

**Research by Lezan Fakhir** · **Supervised by Ali Abdulwahid**

College of Engineering, Salahaddin University–Erbil

A complete, standalone Python GIS project focused on **road density in Erbil**.
The dashboard supports **English and Kurdish Sorani**, including a right to left layout.
Real OpenStreetMap geometry, analysis data, map exports, fonts and source code are included.
QGIS, Node.js, a paid map service and an API key are not required.

**Try it:** [Public atlas](https://lezan-erbil-roads.pages.dev/) ·
[Download the complete project ZIP](https://github.com/lezanfakhir888/Erbil-Roads/archive/refs/tags/v1.0.0.zip) ·
[Kurdish Sorani guide](README_KURDISH.md)

The public atlas displays the research results. The download includes the same
archived road data and the full Python GIS engine. To draw an area and calculate
new results, run the project locally using the steps below or [use the AI setup
guide](agent.md). No sign-in is needed to use the local engine.

## Run on Windows

1. Install **Python 3.11 or newer** from https://www.python.org/downloads/ if needed.
2. Open the project folder. If you downloaded a ZIP, extract it first.
3. Double click **run.bat**. The dashboard opens in your browser.

Alternatively open a terminal in that folder and run:

```text
py -3 launch.py
```

If `py` is unavailable, use `python launch.py`.
The normal address is **http://127.0.0.1:8000**. The first launch downloads the GIS packages once.
If that port is busy, the program chooses another and prints its address.
Keep the terminal open while using the dashboard. Press Ctrl+C to stop it.

## Run on macOS or Linux

```text
python3 launch.py
```

The complete v3 project uses pinned Shapely/GEOS and pyproj packages for exact custom-area analysis.
The launcher creates a local virtual environment and installs them automatically on the first run.
**First setup needs internet; later analysis works offline with the bundled data.**
No manual pip commands are needed when you use run.bat or launch.py.
Do not open `dist/index.html` directly; launch `launch.py` so the browser can load the data and GIS engine.

## Run your first detailed analysis

Open the **local address printed by the launcher**, not the public Pages URL.
Select **Detailed analysis**, choose a grid cell or draw a boundary, and select
**Analyze selected area**. From the results, select **Download full analysis ZIP**
for the CSV tables, GeoJSON geometry, and calculation notes. See
[the step-by-step guide](START_HERE.md) for map controls and export options.

If you use a coding assistant with access to the extracted folder, the project
instructions are in [AGENTS.md](AGENTS.md). The [copy-and-paste guide](agent.md)
also works in a regular chat that can only explain the commands.

## Overview hosting and Detailed Analysis

Serve the contents of `dist` as the site root. The overview, comparisons and
built-in downloads run in the browser. A static server such as Cloudflare
Pages does not run `app.py`. Start `python launch.py` (or `run.bat`) and open
the local address it prints for custom-area measures and detailed ZIP exports.

The web map reads the current analysis grid and visible road tiles on demand.
The display-only road tiles are simplified for rendering; density values,
analysis boundaries, exports and the archived `dist/data/atlas.json` remain
unchanged. Regenerate the display files after a data refresh with
`python tools/build_map_assets.py` in the GIS environment (the data
preparation script also runs this step).

## Research release v1

[Data and methods](https://lezan-erbil-roads.pages.dev/study/v1/) is the report's
companion. It freezes the source fingerprint, nine figure destinations, two
worked cells, ring totals, exclusive belts, and sensitivity results. The overview
also has an interactive Inside rings / Between rings comparison with an outline
and filter-aware CSV; the outline does not change the active grid statistics.

Run `python -m tools.build_research_release` in the local GIS environment to
recompute this release from the committed snapshot. The script checks the source
and boundary fingerprints, confirms the area and length balances for all grids,
and cross-checks one full cell by independent segment clipping. It does not
download data. If the source geometry changes later, keep `study/v1/` and publish
a separate release so the report's figure links and QR codes remain valid.

## New in v3: custom areas and Detailed analysis

- Draw rectangles, metric squares, circles or arbitrary polygons; or send a fixed cell from the overview.
- Exact clipping of original archived road coordinates to the requested area and documented data coverage.
- Distinct source-way counts, mapped-name entries, per-road and per-category clipped lengths.
- Four maps: actual clipped roads, local density, boundary-normalized moving-window density, and dominant category.
- Composition, longest entries, density-area distribution, orientation and actual OSM attribute coverage.
- Searchable/sortable road inventories with all rows available in CSV/GeoJSON/JSON exports.
- A per-analysis data ZIP, calculation notes, map PNGs and a printable report.

See **DETAILED_ANALYSIS_GUIDE.md** for the formulas, counting conventions, heatmap definition, boundary handling, source chain and validation.

## What is included

- Interactive map of actual Erbil roads and road density cells.
- English and Kurdish Sorani UI with a persistent language switch.
- The 60 m (Kurdistan Street), 100 m (Peshawa Qazi), 120 m and modeled 150 m
  ring-road interiors, plus the 2.5 km Citadel reference area.
- 250 m, 500 m and 1,000 m grids with actual clipped boundary cell areas.
- Filters for major roads, secondary roads, local streets and service roads.
- Overall road length, land area, density, density distribution and road composition.
- Cell inspector with original OSM way links, rankings and working A/B comparison
  through dropdowns, map-picking or inspector pins.
- High-contrast road lines with adjustable width, larger text and a street-name toggle.
- Bilingual theory, live worked calculations, sensitivity tables and cited engineering guidance.
- Published historical accident chart and linked Erbil flood research, with data gaps stated.
- Exportable research notes containing current results, methods and references.
- CSV export for the current analysis; PNG map export; printable PDF summary.
- GIS-ready WGS84 GeoJSON exports for roads, boundaries and every grid.
- Source data, metadata, Python preparation scripts and meaningful verification tests.

## What the project measures

**Road density = mapped road length in kilometres / land area in square kilometres.**

For the supplied main study boundary and all included categories:

| Measurement | Result |
|---|---:|
| OSM snapshot | 11 November 2026 at 21:22:47 UTC |
| Study area | 101.945016 km² |
| Mapped motor-road length | 2,375.713108 km |
| Road density | 23.303867 km/km² |
| Cells in the 500 m grid | 457 |

These are measurements from the supplied OSM geometry. They are **not** official
municipal road statistics or field-survey results. The selected boundary must be
stated whenever reporting the figures.

## The 150 m ring research scenario

The archived 150 Meter Street ways form an open arc. The 150 m study area retains
one continuous mapped carriageway as the observed boundary and joins its endpoints
around the missing side of Erbil with a dashed, Citadel-centered arc. The modeled
piece defines the polygon only: it is not a built or approved road alignment and
does not contribute any length. All measured roads come from the archived OSM
extract. The 60 m, 100 m and 120 m rings use mapped enclosing polygons. These
interiors overlap and must not be added. The ring road names are **not radii**.

Choose **Layers & filters** above the map to change labels, grids or road
categories. Street names start enabled; zoom in to see more. See **Methods &
evidence → Ring boundaries** for the side-by-side research totals.

## Boundary and road definitions

The main boundary was reconstructed from connected OSM ways named
`120 M Ring Road`, selecting the closed polygon enclosing Erbil Citadel.
It is a reproducible **operational research boundary**, not an official municipal
boundary and not all of the present Erbil municipality. The study can be described
as an Erbil city case study within the 120 m Ring Road.

Mapped motorway, trunk, primary, secondary, tertiary, residential, unclassified,
living-street, service and link classes are included. Footways, cycleways, tracks,
steps and construction roads are excluded. Mapped private/internal motor roads
remain in the physical inventory. Separately mapped carriageways count separately.
Lanes and duplicate routing directions do not multiply length.

All measurements use **WGS 84 / UTM zone 38N, EPSG:32638**. The map is rendered
locally from real vector geometry; it does not depend on an online basemap.

## How to use the dashboard

1. Choose English or کوردی in the top right language control.
2. Choose a study zone and a grid size.
3. Include or exclude road categories. The map, totals and charts update together.
4. Click a cell to see its length, actual land area and density.
5. Choose cell IDs as A and B, use Pick A/B on map, or pin inspected cells.
   Comparisons use the current categories and reset when the zone or grid changes.
6. Export the current table as CSV or the current map as PNG.
7. Choose Print research summary and select Save as PDF in the browser print dialog.
8. Open Research & evidence for the calculations, interpretation, sensitivity and sources.
9. Turn on Street and road names; zoom for local names. OSM names are used as mapped.
10. Export research notes to start your report with the current real measurements.

The highlight threshold is a descriptive comparison setting, not an engineering
adequacy standard. Very small boundary fragments remain in totals but are excluded
from the highest-density ranking when they cover less than 25% of a full cell.

## Why this is useful

It shows how mapped road infrastructure is distributed across the study area.
You can identify spatial contrasts, compare local areas and investigate the role of
different road classes. This supports an initial infrastructure inventory and helps
choose locations for a closer field review.

A low density value may reflect open land, large parcels or missing mapping. It
does not, by itself, prove that an area needs new roads. Road density does not
measure traffic congestion, road quality, traffic capacity, safety or accessibility.

For the graduation project, the dashboard is the presentation tool. Your research
contribution is the documented boundary, definitions, verified source data, measured
contrasts, sensitivity checks and evidence-based interpretation. See RESEARCH_GUIDE.md.

## Rebuild the GIS dataset

This optional step requires the packages in `requirements-gis.txt`:

```text
python -m pip install -r requirements-gis.txt
python tools/prepare_data.py
```

This rebuilds the same analysis from the archived Erbil raw extract in `data/`.
To request a newer OSM snapshot:

```text
python tools/prepare_data.py --refresh
```

Refreshing needs internet and can take several minutes. It changes the snapshot;
archive the prior data if you need to reproduce old results. If the mapped ring-road
name or geometry changes, the script stops for boundary review instead of silently
substituting a different polygon.

The bundled raw extract was made from the Geofabrik Iraq PBF snapshot:
https://download.geofabrik.de/asia/iraq.html
The refresh path uses the public Overpass API. Attribution: © OpenStreetMap contributors.
Source data and derivative databases are covered by ODbL 1.0; see DATA_LICENSE.md.

## Real floods and accident evidence

The evidence tab includes an educational excerpt of JICA (2024), Figure 7.1.7,
showing historical annual accidents, injuries and deaths for 2012-2021 from Erbil
Traffic Police. It is a published chart, not a digitized numerical series or
geocoded incident file. No cell-level accident hotspots or rates are claimed.

The linked Mustafa et al. (2023) Erbil study uses HEC-RAS 2-D. Its modeled flood
outputs are not included or recomputed. No verified spatial flood-extent/depth
file was acquired, so the dashboard has no invented flood overlay. Drainage
interpretation follows FHWA HEC-22 (2024) and explicitly needs actual site inputs.

## Project files

| File or folder | Purpose |
|---|---|
| launch.py | Automatic first-time GIS setup and launcher |
| app.py | Local Python web server and analysis API |
| detail_analysis.py | Exact selected-area clipping, inventories, density maps and data-package export |
| analysis.py | Filtered road density statistics |
| config.json | Default local settings |
| dist/ | Dashboard, translations, local fonts, map data and GIS exports |
| data/erbil_raw_osm.json | Archived original Erbil road geometry and tags |
| tools/prepare_data.py | Projection, boundary reconstruction and grid measurements |
| tests/ | Conservation, filtering, export and known-geometry checks |
| README_KURDISH.md | Sorani run instructions and explanation |
| RESEARCH_GUIDE.md | What to measure, verify, write and demonstrate |
| DETAILED_ANALYSIS_GUIDE.md | Custom area methods, heatmaps, counts, precision and exports |

Run standard checks with `python -m unittest discover -s tests`.
GIS geometry tests additionally need `requirements-gis.txt`.
The optional browser-engine/drawing checks need Node.js and use
`node --test tests/*.test.mjs`; Node.js is not needed to run the dashboard.
For all GIS tests, run the checks using the Python interpreter installed by the launcher:
`.venv\Scripts\python.exe -m unittest discover -s tests` on Windows or
`.venv/bin/python -m unittest discover -s tests` on macOS/Linux.

## Limits of the delivered project

The data is real, but independent field validation has not yet been performed.
The project is one documented snapshot. It does not claim historical change,
official city coverage or observed traffic behavior. It is a working research
software project; completing and defending your thesis still requires your own
validation, interpretation and compliance with your department’s requirements.


## Re-extract from an Iraq PBF (optional)

Download an archived Iraq `.osm.pbf` from Geofabrik. Install `osmium==4.3.2`,
then run `python tools/extract_pbf.py path/to/iraq.osm.pbf`. The script reads
the replication timestamp from the PBF header. It retains eligible ways with at
least one node in the documented broad extraction extent; that extent surrounds
the study zones. Construction ways can be archived but are excluded from
measurements. Run `python tools/prepare_data.py` afterward.

Software is MIT; OSM data/derivative databases are ODbL. The JICA educational
figure excerpt remains copyright JICA and is not covered by the software licence.
