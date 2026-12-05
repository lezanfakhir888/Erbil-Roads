# شیکردنەوەی ورد: کەرتی قەڵای هەولێر

کاتی داتای OSM (UTC): 2026-11-11T21:22:47Z
ناسنامەی شیکردنەوە: 48548e7108a5a6c6498f473f
CRSی پێوانە: EPSG:32638

## حیسابەکان کە دەتوانیت دووبارەیان بکەیتەوە

ڕووبەری داواکراو: 0.17715919 km²
ڕووبەری زەوی شیکراوە: 0.17715919 km²
داپۆشینی داتا: 100.00000%
کۆی درێژیی ڕێگای بڕدراو: 7.41815441 km
D = 7.41815441 / 0.17715919 = 41.87281682 km/km²
ڕێگا سەرەکییەکانی OSM: 102
تۆمارەکانی ناوی ڕێگا: 89

شەقامێکی فیزیکی دەتوانێت چەند ڕێگای OSM لەخۆ بگرێت. تۆمارە ناونراوەکان ناوی یەکسان لە هەمان پۆلدا کۆ دەکەنەوە؛ بێناوەکان جیا دەهێڵدرێن. ئەمانە ژماردنی پشتبەستوو بە نەخشەن، نەک سەرژمێریی پشتڕاستکراوی شەقامی فیزیکیی جیاواز.

## پێوانەی پۆلەکانی ڕێگا

| پۆل | km | ڕێگای OSM | تۆماری ناو | % | km/km² |
|---|---:|---:|---:|---:|---:|
| ڕێگای سەرەکی | 1.023885 | 7 | 5 | 13.802 | 5.779464 |
| ڕێگای لاوەکی | 1.215357 | 11 | 5 | 16.384 | 6.860254 |
| شەقامی گەڕەک | 3.713062 | 56 | 51 | 50.054 | 20.958899 |
| ڕێگای خزمەتگوزاری | 1.465850 | 28 | 28 | 19.760 | 8.274199 |

## ڕێباز، بەڵگە و لێکدانەوەی ئەندازیاری

Shapely/GEOS هێڵە ڕاستەقینەکانی ڕێگا لەگەڵ هەڵبژاردەکە لە EPSG:32638 دەبڕێت. چڕی درێژی دابەش بە ڕووبەری زەوییە. چینی پەنجەرەی جووڵاو چەمکی چڕیی هێڵی بازنەیی بەوە دەگونجێنێت کە هەم درێژی هەم ڕووبەر بە سنووری هەڵبژێردراو سنووردار دەکات. هیچ کێشی هاتوچۆ یان ڕووداوی داهێنراو بەکار نایەت.

D_i = L(roads ∩ ROI ∩ cell_i) / A(ROI ∩ cell_i). Road fragments on grid boundaries are assigned once.

D_r(x) = L(roads ∩ ROI ∩ B_r(x)) / A(ROI ∩ B_r(x)); evaluated at a representative point of each clipped cell. This boundary-normalized adaptation restricts both numerator and denominator to the selection.

r = 250 m; grid = 50 m

هەموو حیسابەکان بە وردیی تەواو و بە مەتر کراون. ژمارە دیارەکان خڕکراونەتەوە. پەنجەرە جووڵاوەکان یەکدی داپۆشن، بۆیە چڕییەکانیان کۆ مەکەوە و بە ژمارەی ڕێگا لێکیان مەدەوە.

بازنەکان بە چەندگۆشەی ٥١٢ لا نوێنەرایەتی دەکرێن. بازنەی پەنجەرەی جووڵاو ١٢٨ لایە. ئەمانە نزیککردنەوەی ژمارەیین، نەک بانگەشەی وردیی ڕووپێوی.

پێوانەکان بۆ بەراوردی دابینکردنی ڕێگای نەخشەکراو و دیاریکردنی شوێنی لێکۆڵینەوە بەکاربهێنە. پێش پێشنیاری پەیوەندی یان گۆڕینی دەستگەیشتن، بەکارهێنانی زەوی، پەیوەستبوونی تۆڕ، دەستگەیشتنی یاسایی، داواکاریی هاتوچۆ، چاودێریی سەلامەتی و ئاودەرچوون پشتڕاست بکەوە. چڕی بە تەنها بەڵگەی قەرەباڵغی یان مەترسیی ڕووداو یان لافاو یان پێویستی بە دروستکردن نییە.

پشتڕاستکردنەوەی سەربەخۆی مەیدانی: ئەنجام نەدراوە

## هاوسەنگیی حیساب و دووبارەکردنەوە

{
  "length_balance_km": -1.959416628949384e-9,
  "area_balance_km2": -1.2156942119645464e-14,
  "category_balance_km": 8.881784197001252e-16,
  "orientation_balance_km": 8.881784197001252e-16,
  "geometry_valid": true,
  "independent_validation": false
}

SHA-256: d4b71855376a17c9b9a5550eb4dfe878c9590e68e84fc8087909e929b67be29a

## سەرچاوە و ڕێبازە ئاماژەییەکان

[D1] Shapely 2.2 documentation: planar geometry, intersection, validity and STRtree
https://shapely.readthedocs.io/en/2.2.0/manual.html

[D2] Esri: How Line Density works (circular neighbourhood length / area)
https://pro.arcgis.com/en/pro-app/3.3/tool-reference/spatial-analyst/how-line-density-works.htm

[D3] UN-Habitat (2016), City Prosperity Index metadata: Street Density
https://unhabitat.org/sites/default/files/2019/02/CPI-METADATA.2016.pdf

[D4] OpenStreetMap: highway tags and their mapping meaning
https://wiki.openstreetmap.org/wiki/Key:highway

[D5] OpenStreetMap copyright and ODbL attribution
https://www.openstreetmap.org/copyright

[D6] Geofabrik Iraq: original OSM extract
https://download.geofabrik.de/asia/iraq.html

[D7] FHWA Corridor Access Management: site-specific safety screening
https://highways.dot.gov/safety/proven-safety-countermeasures/corridor-access-management

[D8] FHWA (2024), HEC-22 Urban Drainage Design Manual, fourth edition
https://www.fhwa.dot.gov/engineering/hydraulics/library_arc.cfm?id=189&pub_number=22
