"""Build web-only layers from the frozen atlas without changing any measurements."""
import json
import math
from collections import defaultdict
from pathlib import Path

from shapely import clip_by_rect
from shapely.geometry import LineString

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "dist/data/atlas.json"
OUTPUT = ROOT / "dist/data/map"
TILE_M = 2000
INVENTORY_BLOCK = 8
GROUPS = ("major", "secondary", "local", "service")
LIMIT = 12


def write_json(root, name, obj):
    file = root / name
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def packet():
    return {"lines": [[] for _ in GROUPS], "labels": []}


def names(road):
    tags = road["names"]
    return (tags["en"] or road["name"] or tags["native"],
            tags["ckb"] or tags["ku"] or tags["native"] or road["name"])


def line_parts(g):
    if g.is_empty:
        return
    if g.geom_type == "LineString":
        yield g
    elif g.geom_type in ("MultiLineString", "GeometryCollection"):
        for part in g.geoms:
            yield from line_parts(part)


def bake_road_geometry(roads, origin):
    overview, tiles, overview_labels = packet(), defaultdict(packet), []
    ox, oy = origin
    for road in roads:
        n = GROUPS.index(road["group"])
        geom = LineString(road["points"])
        label = names(road)
        if geom.length == 0:
            continue
        middle = geom.interpolate(0.5, normalized=True)
        anchor = [n, round(middle.x - ox), round(middle.y - oy), round(geom.length), *label]

        def append_line(target, line):
            points = []
            for x, y in line.coords:
                xy = [round(x - ox), round(y - oy)]
                if points[-2:] != xy:
                    points.extend(xy)
            if len(points) >= 4:
                target["lines"][n].append(points)

        if n < 2:
            append_line(overview, geom.simplify(28, preserve_topology=False))
            if any(label) and geom.length >= 75:
                overview_labels.append(anchor)
        fine = geom.simplify(1.5, preserve_topology=False)
        x1, y1, x2, y2 = fine.bounds
        for col in range(math.floor((x1 - ox) / TILE_M), math.floor((x2 - ox) / TILE_M) + 1):
            for row in range(math.floor((y1 - oy) / TILE_M), math.floor((y2 - oy) / TILE_M) + 1):
                x, y = ox + col * TILE_M, oy + row * TILE_M
                parts = list(line_parts(clip_by_rect(fine, x, y, x + TILE_M, y + TILE_M)))
                if parts:
                    tile = tiles[col, row]
                    for part in parts:
                        append_line(tile, part)
                    if any(label) and x <= middle.x < x + TILE_M and y <= middle.y < y + TILE_M:
                        tile["labels"].append(anchor)
    overview["labels"] = sorted(overview_labels, key=lambda r: (r[0], -r[3]))
    for tile in tiles.values():
        tile["labels"].sort(key=lambda r: (r[0], -r[3]))
    return overview, tiles


def bake_inventory(cells, indexed_roads):
    blocks = defaultdict(dict)
    for cell in cells:
        counts, picks = [0] * len(GROUPS), [[] for _ in GROUPS]
        # Input membership is already unique; retain the original road ordering.
        for _, road in sorted(indexed_roads[way] for way in set(cell["way_ids"]) if way in indexed_roads):
            i = GROUPS.index(road["group"])
            counts[i] += 1
            if len(picks[i]) < LIMIT:
                picks[i].append([road["way"], road["class"], *names(road)])
        blocks[cell["col"] // INVENTORY_BLOCK, cell["row"] // INVENTORY_BLOCK][cell["id"]] = [counts, picks]
    return blocks


def draw_cover(atlas, root):
    """Draw a small atlas plate using the archived boundary and road positions."""
    zone = atlas["areas"]["erbil"]
    x1, y1, x2, y2 = zone["bounds"]
    w, h = 510, 505
    scale = min((w - 62) / (x2 - x1), (h - 64) / (y2 - y1))
    cx, cy = (x1 + x2) / 2, (y1 + y2) / 2

    def xy(x, y):
        return f"{w/2+(x-cx)*scale:.0f},{h/2-(y-cy)*scale:.0f}"

    def path(line):
        return "M" + " ".join(xy(x, y) for x, y in line)

    geom = zone["geometry"]
    polys = [geom["coordinates"]] if geom["type"] == "Polygon" else geom["coordinates"]
    boundary = "".join(path(ring) + "Z" for poly in polys for ring in poly)
    streets = [[] for _ in GROUPS]
    for road in atlas["roads"]:
        line = LineString(road["points"])
        if road["group"] == "service" or line.length < (175 if road["group"] == "local" else 65):
            continue
        streets[GROUPS.index(road["group"])].append(path(line.simplify(24, preserve_topology=False).coords))
    guides = "".join(f"M{x} 13v479" for x in range(31, 500, 36)) + "".join(f"M15 {y}h480" for y in range(35, 490, 36))
    citadel = xy(*atlas["landmarks"][0]["xy"]).split(",")
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">'
        '<title>Erbil roads within the mapped 120 m Ring Road</title><desc>© OpenStreetMap contributors · ODbL</desc>'
        f'<defs><clipPath id="study"><path d="{boundary}" clip-rule="evenodd"/></clipPath></defs>'
        '<rect width="510" height="505" fill="#193238"/>'
        f'<path d="{guides}" fill="none" stroke="#779693" stroke-width=".45" opacity=".40"/>'
        f'<path d="{boundary}" fill="#24454a" fill-rule="evenodd"/>'
        '<g fill="none" clip-path="url(#study)" stroke-linecap="round">'
        f'<path d="{"".join(streets[2])}" stroke="#8ba59e" opacity=".61" stroke-width=".54"/>'
        f'<path d="{"".join(streets[1])}" stroke="#a4bbb0" opacity=".82" stroke-width=".78"/>'
        f'<path d="{"".join(streets[0])}" stroke="#e1d2a2" stroke-width="1.21"/>'
        '</g>'
        f'<path d="{boundary}" fill="none" stroke="#d1b478" stroke-width="1.2" stroke-dasharray="3 3"/>'
        f'<circle cx="{citadel[0]}" cy="{citadel[1]}" r="6" fill="#dfae66" stroke="#193238" stroke-width="2"/>'
        '<g fill="#e5dfce" font-family="system-ui,sans-serif" font-size="12"><text x="462" y="31">N</text>'
        '<path d="M467 37l-6 15 6-3 6 3z"/><text x="26" y="479">36° 11′ N</text><text x="423" y="479">44° 00′ E</text></g></svg>'
    )
    (root / "dist/assets/erbil-study-plate.svg").write_text(svg, encoding="utf-8")


def build(root=ROOT):
    atlas = json.loads((root / SOURCE.relative_to(ROOT)).read_bytes())
    out = root / OUTPUT.relative_to(ROOT)
    roads = atlas["roads"]
    indexed = {}
    for i, road in enumerate(roads):
        indexed.setdefault(road["way"], (i, road))
    origin = [math.floor(min(a["bounds"][i] for a in atlas["areas"].values()) / TILE_M) * TILE_M for i in range(2)]
    catalog = {
        "meta": atlas["meta"],
        "landmarks": atlas["landmarks"],
        "road_origin": origin,
        "tile_m": TILE_M,
        "inventory_block": INVENTORY_BLOCK,
        "areas": {k: {key: value for key, value in a.items() if key != "grids"} for k, a in atlas["areas"].items()},
    }
    overview, tiles = bake_road_geometry(roads, origin)
    catalog["road_tiles"] = [f"{x}-{y}" for x, y in sorted(tiles)]
    write_json(out, "catalog.json", catalog)
    write_json(out, "roads-overview.json", overview)
    generated = set()
    for (x, y), tile in sorted(tiles.items()):
        file = f"roads/{x}-{y}.json"
        write_json(out, file, tile)
        generated.add(file)
    for area, a in atlas["areas"].items():
        for size, cells in a["grids"].items():
            file = f"grid/{area}-{size}.json"
            generated.add(file)
            write_json(out, file,
                       [{k: v for k, v in c.items() if k not in {"way_ids", "ways"}} for c in cells])
            for (x, y), block in sorted(bake_inventory(cells, indexed).items()):
                file = f"inventory/{area}-{size}-{x}-{y}.json"
                write_json(out, file, block)
                generated.add(file)
    # All JSONs in these directories are generated; remove former zone/tile shards only after a successful rebuild.
    for category in ("grid", "inventory", "roads"):
        for old in (out / category).glob("*.json"):
            if old.relative_to(out).as_posix() not in generated:
                old.unlink()
    draw_cover(atlas, root)
    grids = sum(len(area["grids"]) for area in atlas["areas"].values())
    print(f"Built {len(tiles)} road tiles and {grids} analysis grids.")


if __name__ == "__main__":
    build()
