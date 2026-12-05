# Data and font attribution

Road geometry and source tags are © OpenStreetMap contributors, supplied through
the Geofabrik Iraq extract. OpenStreetMap data is available under the Open Data
Commons Open Database License 1.0 (ODbL).

- https://www.openstreetmap.org/copyright
- https://opendatacommons.org/licenses/odbl/1-0/
- https://download.geofabrik.de/asia/iraq.html

The included raw road extract, derived road layers, boundaries, grid databases and
analysis JSON retain this data attribution. Preserve the source and data-license
information when redistributing them. Map exports should credit
**© OpenStreetMap contributors** and state the snapshot and study boundary.

The locally bundled Noto Sans Arabic font is © The Noto Project Authors and is
provided under the SIL Open Font License 1.1. Its full license is in
`dist/assets/NotoSansArabic-OFL.txt`.

Project software code is provided under the separate MIT license in LICENSE.


## JICA educational figure excerpt

`dist/assets/jica_accidents_2012_2021.png` quotes only Figure 7.1.7 from JICA's
October 2024 Erbil master-plan final report, Part I, Chapter 7, printed I-7-5
(PDF page 105). Copyright JICA. Source: JICA Project Team based on Erbil Traffic
Police. It is included for educational research with attribution and is not
covered by the MIT software licence or ODbL. No endorsement is implied.
JICA policy: https://www.jica.go.jp/english/policy/index.html
Original: https://openjicareport.jica.go.jp/pdf/12387932_02.pdf#page=105

Other external publications are linked and cited; their full texts and datasets
are not redistributed in this archive.

## Runtime GIS dependencies

Version 3 installs pinned Shapely 2.2.0 and pyproj from PyPI (3.7.2 on Python
3.11, 3.8.0 on 3.12+) into a local
virtual environment at first launch. Their upstream licences apply separately
from the project's MIT licence; GEOS and PROJ are included in the upstream binary
wheels and retain their own licence notices. The virtual environment and wheel
files are not redistributed in the project ZIP.

The original OSM source extract remains unchanged and attributed. Detailed-area
outputs retain source IDs, snapshot and raw-extract fingerprint.

## College emblem

`dist/assets/sue-engineering-emblem.jpg` identifies the College of
Engineering, Salahaddin University–Erbil, on the research credits screen.
The emblem is not part of the MIT software license or ODbL dataset. A copy was
sourced from the [Software Engineering course archive](https://sed-erbil2.blogspot.com/p/microprocessor-university-of-salahaddin.html).
The same college emblem is identified on the university's
[Architecture course cover](https://academics.su.edu.krd/public/profiles/sidra.abubaker/teaching/teaching-2545-54389-1717087604-1.pdf#page=1).
The college's name and emblem identify the research affiliation.

The atlas cover map and web display tiles are derived from the bundled OSM
extract; the ODbL and attribution above apply to those assets.
