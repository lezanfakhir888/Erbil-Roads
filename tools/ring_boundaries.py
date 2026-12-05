"""Reproducible Erbil study polygons; modeled geometry is never a road record."""
from __future__ import annotations

from dataclasses import dataclass
import math

from shapely.geometry import LineString, Point, Polygon, box, mapping
from shapely.ops import linemerge, polygonize, unary_union

CITADEL = (44.0092, 36.1911)
BOUNDARY_VERSION = 'erbil-ring-interiors-1'
RINGS = [
    ('ring60', 60, 'Kurdistan Street', 'شەقامی کوردستان',
     'Inside the 60 m Ring Road (Kurdistan Street)', 'ناو بازنەشەقامی ٦٠ مەتری (شەقامی کوردستان)'),
    ('ring100', 100, 'Peshawa Qazi Street', 'شەقامی پێشەوا قازی',
     'Inside the 100 m Ring Road (Peshawa Qazi)', 'ناو بازنەشەقامی ١٠٠ مەتری (پێشەوا قازی)'),
    ('erbil', 120, '120 M Ring Road', 'شەقامی ١٢٠ مەتری',
     'Inside the 120 m Ring Road', 'ناو بازنەشەقامی ١٢٠ مەتری'),
    ('ring150', 150, '150 Meter Street', 'شەقامی ١٥٠ مەتری',
     'Inside the 150 m Ring Road (modeled closure)', 'ناو بازنەشەقامی ١٥٠ مەتری (بەشی مۆدێلکراو)'),
]


@dataclass
class Study:
    id: str
    polygon: Polygon
    en: str
    ckb: str
    description: str
    info: dict


def road_line(way):
    return LineString([(p['lon'], p['lat']) for p in way['geometry']])


def ring_ways(ways, label, native):
    return [
        way for way in ways
        if not way['tags']['highway'].endswith('_link')
        and (label in (way['tags'].get('name:en'), way['tags'].get('name'))
             or way['tags'].get('name') == native)
    ]


def mapped_enclosure(lines, point):
    # Select an enclosing polygon, not the thin strip between dual carriageways.
    return max((p for p in polygonize(unary_union(lines)) if p.contains(point)),
               key=lambda p: p.area, default=None)


def radial_closure(chain: LineString, origin: Point):
    """Close the unused azimuths around the Citadel using the two end radii.

    Sample at approximately 100 m or finer. Interpolate radius with smoothstep,
    preserving actual mapped coordinates at the joins. This is a study scenario,
    not the officially planned road alignment.
    """
    points = list(chain.coords)
    radials = [(x - origin.x, y - origin.y) for x, y in points]
    bearings = [math.atan2(y, x) for x, y in radials]
    travel = sum(math.remainder(b - a, math.tau) for a, b in zip(bearings, bearings[1:]))
    if not math.radians(45) < abs(travel) < math.radians(300):
        raise ValueError('Unexpected 150 m arc sweep; review the source ways instead of guessing a closure.')
    sweep = math.copysign(math.tau, travel) - travel
    r_end, r_start = math.hypot(*radials[-1]), math.hypot(*radials[0])
    count = max(2, math.ceil(abs(sweep) * max(r_end, r_start) / 100))
    intermediate = []
    for index in range(1, count):
        t = index / count
        bearing = bearings[-1] + sweep * t
        radius = r_end + (r_start - r_end) * t * t * (3 - 2 * t)
        intermediate.append((origin.x + radius * math.cos(bearing), origin.y + radius * math.sin(bearing)))
    closure = LineString([points[-1], *intermediate, points[0]])
    area = Polygon([*points, *intermediate, points[0]])
    if not area.is_valid or not area.contains(origin) or not closure.is_simple:
        raise ValueError('Modeled closure does not form one valid polygon around the Citadel.')
    return area, closure


def studies(ways, project, unproject, extent):
    geographic_center = Point(CITADEL)
    center = project(geographic_center)
    active = []
    actual_150 = []
    for area_id, width, name, native, en, ckb in RINGS:
        selected = ring_ways(ways, name, native)
        if not selected:
            raise ValueError(f'No mapped mainline ways for {name}; review the source names.')
        lines = [road_line(w) for w in selected]
        enclosure = mapped_enclosure(lines, geographic_center)
        info = dict(
            kind='mapped', ring_name_m=width, osm_route_name=name, source_way_count=len(selected),
            modeled_km=0.0, modeled_geometry=None, observed_geometry=None,
            modeled_counts_as_road=False,
        )
        if enclosure is not None:
            polygon = project(enclosure)
            info['method'] = 'mapped_mainline_polygonization'
            info['observed_km'] = polygon.length / 1000
            description = (f'Interior of the enclosing polygon reconstructed from connected OSM '
                           f'mainline ways named {name}, selecting the face containing Erbil Citadel. '
                           'An operational research boundary, not an official municipal boundary.')
        elif area_id == 'ring150':
            actual_150 = [project(line) for line in lines]
            network = unary_union(actual_150)
            merged = linemerge(network) if network.geom_type != 'LineString' else network
            chains = list(merged.geoms) if merged.geom_type == 'MultiLineString' else [merged]
            # Take a single observed carriageway, not the doubled back-and-forth of both sides.
            candidates = [line for line in chains if not line.is_closed and line.is_simple]
            if not candidates:
                raise ValueError('No continuous open mapped 150 m mainline found.')
            arc = max(candidates, key=lambda line: line.length)
            polygon, closure = radial_closure(arc, center)
            info.update(
                kind='modeled', method='observed_mainline_plus_citadel_radial_closure',
                observed_km=arc.length / 1000, modeled_km=closure.length / 1000,
                observed_geometry=mapping(arc), modeled_geometry=mapping(closure),
                model_center_wgs84=list(CITADEL),
                model_anchor_endpoints_wgs84=[list(unproject(Point(p)).coords[0])
                                               for p in (arc.coords[-1], arc.coords[0])],
            )
            description = ('Use one continuous mapped 150 Meter Street carriageway for the observed arc. '
                           'Close the missing azimuths with a hypothetical arc about Erbil Citadel, '
                           'smoothly interpolating between the two endpoint distances. The dashed closure '
                           'defines area only; it is not a mapped or approved road and adds zero road length.')
        else:
            raise ValueError(f'The mapped {width} m route does not enclose the Citadel; review the source.')
        if area_id == 'ring150' and not actual_150:
            actual_150 = [project(line) for line in lines]
        if not polygon.is_valid or not polygon.contains(center):
            raise ValueError(f'Invalid ring boundary for {area_id}.')
        if not box(*extent).contains(unproject(polygon)):
            raise ValueError(f'{area_id} boundary reaches outside the source extract.')
        if active and not polygon.contains(active[-1].polygon):
            raise ValueError(f'{area_id} does not contain the preceding ring; review the research boundary.')
        active.append(Study(area_id, polygon, en, ckb, description, info))
    inner120 = next(study.polygon for study in active if study.id == 'erbil')
    citadel_zone = center.buffer(2500, quad_segs=64).intersection(inner120)
    active.append(Study(
        'central', citadel_zone,
        'Central Erbil within 2.5 km of the Citadel',
        'ناوەندی هەولێر لە دووریی ٢.٥ کم لە قەڵا',
        '2.5 km straight-line radius around Erbil Citadel, clipped to the 120 m Ring Road interior. Supplemental reference, not a ring road or an administrative district.',
        {'kind':'reference','method':'citadel_radius_clipped_to_ring120','modeled_km':0.0,'modeled_counts_as_road':False}
    ))
    return active, actual_150, center


def boundary_metadata(info):
    """Compact provenance suitable for table rows and exports."""
    return {k: v for k, v in info.items() if k not in ('modeled_geometry', 'observed_geometry')}
