"""Freeze the paper's OSM results and exhibits. Run with the project's GIS Python.

    python -m tools.build_research_release

Use the committed snapshot, not --refresh. A different snapshot or set of ring
boundaries belongs in a new release folder so the paper's links remain valid.
"""
from __future__ import annotations

import csv
import hashlib
import json
import math
import statistics
from pathlib import Path

import pyproj
import shapely
from shapely.geometry import LineString, Polygon, box, mapping, shape
from shapely.geometry.polygon import orient
from shapely.strtree import STRtree

from .prepare_data import CLASSES, GROUPS, FWD, group, parts, project, unproject
from .research_figures import build_figures

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'dist/study/v1'
RINGS = ('ring60', 'ring100', 'erbil', 'ring150')
WIDTHS = (60, 100, 120, 150)
SNAPSHOT = '2026-11-11T21:22:47Z'
RAW_SHA256 = 'd4b71855376a17c9b9a5550eb4dfe878c9590e68e84fc8087909e929b67be29a'
BOUNDARY_SHA256 = 'f2b7377e8252c93776ed3cb5735a166faa5c8b1f72744eb833443f4f8a088ef3'
ATTRIBUTION = '© OpenStreetMap contributors (ODbL 1.0), Geofabrik Iraq extract'
BANDS = (0, 5, 10, 15, 20)


def write_json(name, data):
    (OUT / name).write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8', newline='\n')


def write_csv(name, rows):
    with (OUT / name).open('w', newline='', encoding='utf-8-sig') as fp:
        writer = csv.DictWriter(fp, fieldnames=list(rows[0]), lineterminator='\n')
        writer.writeheader()
        writer.writerows({k: format(v, '.12g') if isinstance(v, float) else v for k, v in r.items()} for r in rows)


def feature(geom, **properties):
    if geom.geom_type == 'Polygon':
        geom = orient(geom, sign=1)
    return {'type': 'Feature', 'properties': properties, 'geometry': mapping(unproject(geom))}


def wgs_file(name, features):
    write_json(name, {'type': 'FeatureCollection', 'attribution': ATTRIBUTION, 'snapshot_utc': SNAPSHOT, 'features': features})


def clip_segment(ax, ay, bx, by, bounds):
    """Independent slab calculation: retain the overlapping parameter interval."""
    lo, hi = 0.0, 1.0
    dx, dy = bx - ax, by - ay
    for origin, step, low, high in ((ax, dx, bounds[0], bounds[2]), (ay, dy, bounds[1], bounds[3])):
        if step == 0:
            if not low <= origin <= high:
                return 0.0
            continue
        p, q = sorted(((low - origin) / step, (high - origin) / step))
        lo, hi = max(lo, p), min(hi, q)
        if lo >= hi:
            return 0.0
    return math.hypot(dx, dy) * (hi - lo)


def group_sum(segments):
    return {g: math.fsum(length for _, k, _, length in segments if k == g) for g in GROUPS}


def metric(area, group_km):
    road = math.fsum(group_km.values())
    return {'area_km2': area, 'road_km': road, 'density_km_km2': road / area, **{g + '_km': group_km[g] for g in GROUPS}}


def rank_cells(cells, cut=0.25):
    def record(c):
        return {'cell_id': c['id'], 'coverage': c['coverage'], **metric(c['area'], c['lengths'])}
    return sorted((record(c) for c in cells if c['coverage'] >= cut), key=lambda c: (-c['density_km_km2'], c['cell_id']))[:5]


def main():
    raw_path = ROOT / 'data/erbil_raw_osm.json'
    raw_bytes = raw_path.read_bytes()
    atlas = json.loads((ROOT / 'dist/data/atlas.json').read_text(encoding='utf-8'))
    meta, areas = atlas['meta'], atlas['areas']
    assert hashlib.sha256(raw_bytes).hexdigest() == meta['raw_sha256'] == RAW_SHA256
    assert meta['osm_timestamp'] == SNAPSHOT and meta['boundary_set_sha256'] == BOUNDARY_SHA256
    raw = json.loads(raw_bytes)
    ways = [w for w in raw['elements'] if w.get('type') == 'way' and w['tags'].get('highway') in CLASSES and len(w['geometry']) >= 2]
    assert len({w['id'] for w in ways}) == len(ways)
    xy = [list(zip(*FWD.transform([p['lon'] for p in w['geometry']], [p['lat'] for p in w['geometry']]))) for w in ways]
    lines = [LineString(coords) for coords in xy]
    index = STRtree(lines)

    def segments(area):
        for i in sorted(index.query(area, predicate='intersects')):
            w = ways[i]
            tag = w['tags']['highway']
            for piece in parts(lines[i].intersection(area)):
                yield str(w['id']), group(tag), piece, piece.length / 1000

    OUT.mkdir(parents=True, exist_ok=True)
    boundaries = [shape(areas[key]['geometry']) for key in RINGS]
    totals, belts, belt_geometry = [], [], []
    for i, (key, width, polygon) in enumerate(zip(RINGS, WIDTHS, boundaries)):
        a = areas[key]
        totals.append({'area_id': key, 'ring_m': width, 'kind': a['boundary_info']['kind'], **metric(a['area'], a['totals'])})
        smaller = boundaries[i - 1] if i else None
        if smaller is not None:
            assert polygon.contains(smaller)
        belt_shape = polygon.difference(smaller) if smaller is not None else polygon
        groups = {g: a['totals'][g] - (areas[RINGS[i - 1]]['totals'][g] if i else 0) for g in GROUPS}
        assert min(groups.values()) >= 0
        outer_area = a['area'] - (areas[RINGS[i - 1]]['area'] if i else 0)
        assert math.isclose(belt_shape.area / 1e6, outer_area, abs_tol=1e-8)
        for other in belt_geometry:
            assert not belt_shape.intersection(other).area > 1e-3
        belt_geometry.append(belt_shape)
        belts.append({'area_id': key, 'inner_ring_m': WIDTHS[i - 1] if i else 0, 'outer_ring_m': width,
                      'kind': a['boundary_info']['kind'], **metric(outer_area, groups)})
    assert math.isclose(sum(row['road_km'] for row in belts), totals[-1]['road_km'], abs_tol=1e-8)
    assert math.isclose(sum(row['area_km2'] for row in belts), totals[-1]['area_km2'], abs_tol=1e-8)
    write_csv('ring-interiors.csv', totals)
    write_csv('ring-belts.csv', belts)
    write_json('belt-map.json', {k: mapping(g) for k, g in zip(RINGS, belt_geometry)})
    wgs_file('ring-belts.geojson', [feature(g, **r) for r, g in zip(belts, belt_geometry)])
    wgs_file('study-boundaries.geojson', [feature(g, **r) for r, g in zip(totals, boundaries)])
    classes = [{'area_id': key, 'highway': tag, 'road_group': group(tag), 'road_km': km}
               for key in RINGS for tag, km in sorted(areas[key]['class_lengths'].items())]
    write_csv('road-classes.csv', classes)

    grid_rows, qa = [], []
    for key, a in areas.items():
        for size, cells in a['grids'].items():
            area = math.fsum(c['area'] for c in cells)
            by_group = {g: math.fsum(c['lengths'][g] for c in cells) for g in GROUPS}
            delta_area = abs(area - a['area'])
            delta_road = abs(math.fsum(by_group.values()) - math.fsum(a['totals'].values()))
            delta_group = max(abs(by_group[g] - a['totals'][g]) for g in GROUPS)
            assert delta_area < 1e-7 and delta_road < 1e-5 and delta_group < 1e-5
            qa.append({'area_id': key, 'grid_m': int(size), 'absolute_area_residual_km2': delta_area,
                       'absolute_road_residual_km': delta_road, 'largest_group_residual_km': delta_group})
            if key != 'erbil':
                continue
            ds = [math.fsum(c['lengths'].values()) / c['area'] for c in cells]
            areas_by_band = [0.0] * len(BANDS)
            for c, d in zip(cells, ds):
                areas_by_band[max(i for i, low in enumerate(BANDS) if d >= low)] += c['area']
            grid_rows.append({'grid_m': int(size), 'cells': len(cells), 'full_cells': sum(c['coverage'] > 1 - 1e-10 for c in cells),
                              'median_cell_density': statistics.median(ds), **metric(area, by_group),
                              **{'area_' + k + '_km2': v for k, v in zip(('0_5', '5_10', '10_15', '15_20', '20_plus'), areas_by_band)}})
    grid_rows.sort(key=lambda r: r['grid_m'])
    write_csv('grid-sensitivity.csv', grid_rows)
    write_csv('conservation-checks.csv', qa)

    a120 = areas['erbil']
    filters = [{'filter': 'all mapped motor-road groups', **metric(a120['area'], a120['totals'])},
               {'filter': 'exclude service', **metric(a120['area'], {**a120['totals'], 'service': 0.0})}]
    write_csv('road-filter-sensitivity.csv', filters)

    info = areas['ring150']['boundary_info']
    observed = list(shape(info['observed_geometry']).coords)
    missing = list(shape(info['modeled_geometry']).coords)
    wgs_file('mapped-arc.geojson', [feature(LineString(observed), role='observed_arc', length_km=info['observed_km'])])
    wgs_file('modeled-closure.geojson', [feature(LineString(missing), role='modeled_closure',
                                              length_km=info['modeled_km'], counts_as_road=False)])
    wgs_file('density-120-500.geojson', [feature(shape(c['geometry']), cell_id=c['id'], coverage=c['coverage'],
                                               **metric(c['area'], c['lengths'])) for c in a120['grids']['500']])
    cx, cy = atlas['landmarks'][0]['xy']
    extent = box(*meta['extract_extent'])
    scenarios, scenario_features, scenario_lines = [], [], []
    for offset, id_ in ((-500, 'inward-trial'), (0, 'baseline'), (500, 'outward-trial')):
        moved = []
        for i, (x, y) in enumerate(missing):
            if i == 0 or i == len(missing) - 1:
                moved.append((x, y))
                continue
            radius = math.hypot(x - cx, y - cy)
            ratio = 1 + offset * math.sin(math.pi * i / (len(missing) - 1)) ** 2 / radius
            moved.append((cx + (x - cx) * ratio, cy + (y - cy) * ratio))
        poly = Polygon(observed + moved[1:-1])
        assert poly.is_valid and poly.contains(boundaries[2]) and extent.contains(unproject(poly))
        base = metric(poly.area / 1e6, group_sum(list(segments(poly))))
        scenarios.append({'scenario': id_, 'peak_radial_offset_m': offset, **base})
        scenario_features.append(feature(poly, **scenarios[-1]))
        scenario_lines.append(LineString(moved))
    assert math.isclose(scenarios[1]['road_km'], totals[-1]['road_km'], abs_tol=1e-5)
    assert math.isclose(scenarios[1]['area_km2'], totals[-1]['area_km2'], abs_tol=1e-8)
    write_csv('boundary-sensitivity.csv', scenarios)
    wgs_file('boundary-sensitivity.geojson', scenario_features)

    top = rank_cells(a120['grids']['500'])
    write_csv('ranked-cells-120m.csv', top)
    examples, example_art = [], {}
    for label, cid in [('edge-cell', '500-08-01'), ('full-cell', '500-13-11')]:
        c = next(cell for cell in a120['grids']['500'] if cell['id'] == cid)
        exact = shape(c['geometry'])
        x0, y0 = (math.floor(a120['bounds'][i] / 500) * 500 for i in (0, 1))
        xmin, ymin = x0 + 500 * c['col'], y0 + 500 * c['row']
        square = box(xmin, ymin, xmin + 500, ymin + 500)
        lines_here = list(segments(exact))
        by_group = group_sum(lines_here)
        # These exemplar cells have no roads coinciding with a grid edge. The
        # independent check below does not use GEOS segment intersections.
        assert all(math.isclose(v, c['lengths'][k], abs_tol=1e-7) for k, v in by_group.items())
        rounded = metric(c['area'], c['lengths'])
        row = {'example': label, 'area_id': 'erbil', 'grid_m': 500, 'cell_id': cid, 'coverage': c['coverage'],
               'full_square_km2': 0.25, 'square_bounds_utm': list(square.bounds),
               'density_if_full_square': rounded['road_km'] / 0.25, 'osm_ways': c['ways'], **rounded}
        if label == 'full-cell':
            independent = math.fsum(clip_segment(*p, *q, square.bounds) for coords in xy for p, q in zip(coords, coords[1:])) / 1000
            row['independent_road_km'] = independent
            row['absolute_road_residual_km'] = abs(independent - rounded['road_km'])
            assert math.isclose(independent, rounded['road_km'], abs_tol=1e-8)
        examples.append(row)
        by_way = {}
        features = [feature(square, role='full_square', cell_id=cid), feature(exact, role='clipped_area', cell_id=cid)]
        for wid, g, line, km in lines_here:
            by_way[wid] = (g, by_way.get(wid, (g, 0))[1] + km)
            features.append(feature(line, role='counted_road_piece', osm_way_id=wid, road_group=g, piece_km=km))
        write_csv(label + '-roads.csv', [{'osm_way_id': wid, 'road_group': g, 'clipped_road_km': km} for wid, (g, km) in by_way.items()])
        wgs_file(label + '.geojson', features)
        example_art[label] = (square, exact, lines_here)
    write_csv('worked-cells.csv', [{k: r.get(k, '') for k in dict.fromkeys(k for r in examples for k in r)
                                   if k != 'square_bounds_utm'} for r in examples])

    measurements = {'release': 'v1', 'snapshot_utc': SNAPSHOT, 'attribution': ATTRIBUTION,
                    'raw_sha256': RAW_SHA256, 'boundary_set_sha256': BOUNDARY_SHA256,
                    'projection': 'EPSG:32638', 'boundary_version': meta['boundary_version'],
                    'extract_extent_wgs84': meta['extract_extent'], 'archived_ways': len(raw['elements']),
                    'eligible_ways_in_extract': len(ways), 'clipped_road_records': len(atlas['roads']),
                    'study_boundaries': meta['study_boundaries'], 'groups': {g: sorted(c for c in CLASSES if group(c) == g) for g in GROUPS},
                    'interiors': totals, 'belts': belts, 'classes': classes, 'grid_sensitivity_120': grid_rows,
                    'filter_sensitivity_120': filters, 'boundary_sensitivity_150': scenarios,
                    'worked_cells': examples, 'ranked_cells_120m_500': top, 'conservation_checks': qa,
                    'tools': {'shapely': shapely.__version__, 'geos': shapely.geos_version_string,
                              'pyproj': pyproj.__version__, 'proj': pyproj.proj_version_str}}
    write_json('data.json', measurements)
    build_figures(OUT, atlas, boundaries, example_art, scenario_lines, measurements)
    print(f'v1: {len(ways)} eligible source ways, four exclusive belts, {len(qa)} grid balances, '
          f'full-cell residual {examples[1]["absolute_road_residual_km"]:.3g} km')


if __name__ == '__main__':
    main()
