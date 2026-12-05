# Erbil Roads — Detailed Analysis

A local GIS tool for measuring mapped motor-road length and density inside a
boundary you choose in Erbil. The bundled road inventory is the same archived
OpenStreetMap snapshot used in the research. For the public map, paper figures
and supporting evidence, visit the [Erbil road-density study](https://lezan-erbil-roads.pages.dev/study/).

## Run it

1. Install [Python 3.11 or newer](https://www.python.org/downloads/), then
   [download the Detailed Analysis ZIP](https://github.com/lezanfakhir888/Erbil-Roads/archive/refs/tags/v1.1.0.zip)
   and extract it.
2. In the folder containing launch.py, double-click **run.bat** on Windows.
   From a Windows terminal run **py -3 launch.py** (or **python launch.py**).
   From a macOS or Linux terminal run **python3 launch.py**.
3. Keep the terminal open and use the local address it prints. The browser
   opens directly to Detailed Analysis. The default address is
   http://127.0.0.1:8000; use the printed address if the port is different.

The first run needs internet to install pinned GIS packages into .venv. Once
set up, analysis uses the bundled data offline. No account, API key, QGIS,
Node.js or AI assistant is required. For optional AI-assisted setup, see
[agent.md](agent.md).

## Measure an area

- Pick a reference **grid cell**, or draw a **rectangle, square, circle or
  polygon**. To finish a polygon, use **Close polygon** or double-click the last
  vertex. Pan and zoom independently of your selection.
- Choose the **road categories**, **density-map cell size** and **moving-window
  radius**, then select **Analyze selected area**.
- Use **Download full analysis ZIP** for all inventory rows, calculation notes,
  metadata, GeoJSON and tables. You can also export a map as PNG or choose
  **Print / Save PDF**.

To reproduce a quick example, choose the **120 m** reference area, **500 m**
reference grid and cell **500-13-11**, keeping all road classes enabled. Use a
100 m analysis grid and a 250 m moving window to reproduce the worked settings.

## Read the results

Lengths are measured on clipped road lines in **WGS 84 / UTM Zone 38N
(EPSG:32638)**. Density is clipped road kilometres divided by analyzed square
kilometres. Two separately mapped carriageways count as two lines; a line is
not multiplied by the number of lanes. OSM motor-road and service tags describe
mapped geometry; they do not establish unrestricted access.

The coverage limit follows a mapped 150 m road arc and a **modeled closure**.
The closure defines area but adds no length. When a selection reaches beyond
the bundled coverage, the result reports the covered portion instead of
treating missing data as zero. Density is not a traffic, safety, or construction
warrant.

The bundled archive is **11 November 2026, 21:22:47 UTC**, from Geofabrik’s
OpenStreetMap Iraq extract. The data and font attribution are in
[DATA_LICENSE.md](DATA_LICENSE.md); the software has a separate [MIT license](LICENSE).

## Source and local checks

- **launch.py / app.py** — environment setup and loopback HTTP interface.
- **detail_analysis.py / tools/prepare_data.py** — spatial clipping, metrics,
  moving windows, accounting and exports.
- **dist/** — the local drawing and results interface with its bundled map
  layers. **data/** contains the original road snapshot.
- **tests/** — geometry, API, export and interface checks. After setup, run
  **python -m unittest discover -s tests** with the virtual-environment Python.
  Node.js is optional for **npm test**, which checks the browser code.

By Lezan Fakhir · Supervised by Ali Abdulwahid · College of Engineering,
Salahaddin University–Erbil.
