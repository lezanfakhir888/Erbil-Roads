# Start here - Erbil Road Density Atlas v3

## Run the full project

1. Install **Python 3.11 or newer** from https://www.python.org/downloads/ if needed.
2. [Download the project ZIP](https://github.com/lezanfakhir888/Erbil-Roads/archive/refs/tags/v1.0.0.zip) and extract the entire archive. Find the folder containing `launch.py` and `run.bat`.
3. On Windows, double-click **run.bat** in that folder. From a terminal, you can instead run `py -3 launch.py` or `python launch.py`.
4. On macOS/Linux, open a terminal in that folder and run **python3 launch.py**.
5. The launcher creates a local `.venv` and installs the pinned GIS packages from PyPI once. **The first setup needs internet.** Subsequent analysis uses the bundled data and works offline.
6. Keep the terminal open. The browser normally opens at http://127.0.0.1:8000. If that port is occupied, the program prints another address.

QGIS, Node.js, a map API key and a paid map service are not needed. Setup is automatic; do not copy a virtual environment from another computer.

The live [Cloudflare atlas](https://lezan-erbil-roads.pages.dev/) remains a public
research viewer. Use the address printed by the launcher to calculate a new area.
If you prefer a coding assistant, see [the AI setup guide](agent.md).

## Open Detailed analysis on the local site

There are two ways:

- **A fixed cell:** click a cell in the overview, then click **Detailed analysis** in its inspector. The second page analyzes that exact cell automatically.
- **Your own boundary:** click **Draw a custom area**, or open the **Detailed analysis** tab.

## Draw a shape

- **Rectangle / square:** drag from one corner to the opposite corner. You can also click the two corners.
- **Circle:** drag from its centre to the edge, or click the centre and then the edge. After drawing, change the radius in metres if desired.
- **Polygon:** click consecutive vertices, then choose **Close polygon** or double-click. Use **Undo vertex** to correct it. Self-crossing shapes are rejected.
- **Grid cell:** select a reference zone/grid, then click a cell on the map or choose its ID.
- **Pan map:** drag to move. Scroll to zoom. The Fit selection and study-zone buttons help reposition the map.

Choose road categories, density-map cell size and the moving-window radius, then click **Analyze selected area**. These settings are separate from the shape: you can analyze an irregular area while still using small internal cells to display density.

## What the detailed report includes

- Requested and analyzed area, data coverage, clipped road length and density.
- Distinct OSM way IDs, mapped road-name entries and clipped line-part counts.
- Category and individual road inventories, with source links and lengths clipped to the boundary.
- Four maps: clipped road network, local density, moving-window density and dominant category.
- Category composition, top-name lengths, density-area distribution and axial orientation charts.
- Actual OSM attribute coverage for surface, access, maxspeed, lanes and oneway.
- Live calculations, conservation checks, source fingerprint, software versions and references.
- CSV, WGS84 GeoJSON, JSON, map PNG, bilingual research notes, a full per-analysis data ZIP, and Print / Save PDF.

**The full analysis ZIP includes all inventory rows.** Table pagination does not limit its contents. A printed report contains an inventory excerpt; use the CSVs for the full appendix.

## What the numbers mean

Road density is **clipped road length (km) / analyzed land area (km²)**.

One physical street may contain multiple OSM ways. Named entries combine identical mapped names within each category; unnamed ways stay separate. Identical names can refer to different physical streets. The project shows both counts and explains their limitations.

The heatmaps describe mapped road supply. They do not predict congestion, accidents or flooding, and do not automatically prescribe construction.

## Coverage matters

The bundled inventory covers the modeled 150 m Ring Road interior; use the study-boundary picker for the 60 m, 100 m, 120 m and modeled 150 m interiors. If your shape extends beyond that coverage, the report shows the covered percentage and analyzes only the covered part. Missing coverage is not treated as zero road supply.

The 150 m road in the snapshot is an open arc. The dashed hypothetical closure only defines the study polygon and is not measured as a street.

For the scientific explanation, read **DETAILED_ANALYSIS_GUIDE.md**, **RESEARCH_GUIDE.md** and **REFERENCES.md**, and use the bilingual theory/evidence sections in the project.
