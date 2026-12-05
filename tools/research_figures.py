"""Print and web figures from the same projected release data (no live tiles)."""
from __future__ import annotations

from html import escape
from math import fsum

from shapely.geometry import LineString, shape

INK, MUTED, PAPER = '#182e2e', '#536461', '#ffffff'
TEAL, RUST, GRAY = '#235c57', '#9f482a', '#8c9895'
BANDS = ['#f0ebd8', '#d9dfbd', '#a6c7a5', '#74a88b', '#387b6b', '#28544d', '#163330']
CUTS = [0, 5, 10, 15, 20, 30, 40]


class Figure:
    def __init__(self, width=840, height=520):
        self.w, self.h = width, height
        self.body = [f'<rect width="{width}" height="{height}" fill="{PAPER}"/>']

    def label(self, x, y, caption, size=22, *, color=INK, bold=False, align='start'):
        self.body.append(f'<text x="{x}" y="{y}" text-anchor="{align}" fill="{color}" '
                         f'font-size="{size}" font-weight="{700 if bold else 400}">{escape(str(caption))}</text>')

    def line(self, xa, ya, xb, yb, color=INK, width=2, dash=''):
        self.body.append(f'<line x1="{xa:.2f}" y1="{ya:.2f}" x2="{xb:.2f}" y2="{yb:.2f}" stroke="{color}" '
                         f'stroke-width="{width}" stroke-dasharray="{dash or "none"}"/>')

    def rectangle(self, x, y, w, h, fill, stroke='none'):
        self.body.append(f'<rect x="{x:.2f}" y="{y:.2f}" width="{w:.2f}" height="{h:.2f}" fill="{fill}" stroke="{stroke}"/>')

    def point(self, x, y):
        self.body.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="5" fill="{RUST}" stroke="white" stroke-width="1.5"/>')

    def geom(self, geom, xy, *, fill='none', stroke='none', width=1, dash=''):
        def coords(seq, close=False):
            return 'M' + 'L'.join(f'{a:.1f},{b:.1f}' for a, b in (xy(x, y) for x, y in seq)) + ('Z' if close else '')
        if geom.is_empty:
            return
        if geom.geom_type == 'Polygon':
            data = coords(geom.exterior.coords, True) + ''.join(coords(r.coords, True) for r in geom.interiors)
        elif geom.geom_type in ('LineString', 'LinearRing'):
            data = coords(geom.coords, geom.geom_type == 'LinearRing')
        elif hasattr(geom, 'geoms'):
            for g in geom.geoms:
                self.geom(g, xy, fill=fill, stroke=stroke, width=width, dash=dash)
            return
        else:
            return
        self.body.append(f'<path d="{data}" fill-rule="evenodd" fill="{fill}" stroke="{stroke}" '
                         f'stroke-width="{width}" stroke-linejoin="round" stroke-dasharray="{dash or "none"}"/>')

    def save(self, out, key, title):
        (out / (key + '.svg')).write_text(f'<svg xmlns="http://www.w3.org/2000/svg" role="img" '
            f'width="{self.w}" height="{self.h}" viewBox="0 0 {self.w} {self.h}" '
            'font-family="Times New Roman, Liberation Serif, serif">\n'
            f'<title>{escape(title)}</title>\n' + '\n'.join(self.body) + '\n</svg>\n', encoding='utf-8', newline='\n')


def view(bounds, frame):
    a, b, c, d = bounds
    x, y, w, h = frame
    scale = min(w / (c - a), h / (d - b))
    return lambda xx, yy: (x + w/2 + (xx - (a+c)/2) * scale, y + h/2 - (yy - (b+d)/2) * scale), scale


def scale_bar(fig, x, y, meters, px):
    fig.line(x, y, x + px, y, width=3)
    fig.line(x, y - 5, x, y + 5)
    fig.line(x + px, y - 5, x + px, y + 5)
    fig.label(x, y + 23, '0', 16)
    fig.label(x + px + 7, y + 7, f'{meters / 1000:g} km' if meters >= 1000 else f'{meters} m', 19)


def north(fig, x, y):
    fig.label(x, y, 'Grid N', 18, bold=True, align='middle')
    fig.line(x, y + 12, x, y + 53, width=2)
    fig.line(x - 7, y + 23, x, y + 12)
    fig.line(x + 7, y + 23, x, y + 12)


def source(fig):
    fig.label(23, fig.h - 19, '© OpenStreetMap contributors (ODbL) via Geofabrik, 11 Nov 2026.  UTM 38N.', 16, color=MUTED)


def samples(fig, entries, x, y, spacing=36):
    for i, (color, dash, caption) in enumerate(entries):
        yy = y + i * spacing
        fig.line(x, yy - 6, x + 42, yy - 6, color, 3, dash)
        fig.label(x + 53, yy, caption, 20)


def density_legend(fig, x, y, width=75):
    boxes = ['0–<5', '5–<10', '10–<15', '15–<20', '20–<30', '30–<40', '≥40']
    fig.label(x, y - 9, 'km/km²', 19, bold=True)
    for i, (color, label) in enumerate(zip(BANDS, boxes)):
        xx = x + i * width
        fig.rectangle(xx, y, width - 2, 17, color)
        fig.label(xx + (width-2)/2, y + 40, label, 18, align='middle')


def draw_grid(fig, cells, boundary, xy, stroke=0.42):
    for c in cells:
        density = fsum(c['lengths'].values()) / c['area']
        band = max(i for i, cutoff in enumerate(CUTS) if density >= cutoff)
        fig.geom(shape(c['geometry']), xy, fill=BANDS[band], stroke='#4e6158', width=stroke)
    fig.geom(boundary, xy, stroke=INK, width=1.3)


def build_figures(out, atlas, boundaries, examples, closures, data):
    marks = atlas['landmarks'][0]['xy']
    outer_info = atlas['areas']['ring150']['boundary_info']
    observed = shape(outer_info['observed_geometry'])
    area120 = atlas['areas']['erbil']

    f = Figure(height=530)
    xy, s = view(boundaries[-1].bounds, (10, 21, 532, 438))
    f.geom(boundaries[3], xy, fill='#f5f1e6')
    f.geom(boundaries[2], xy, fill='#e4eee7', stroke=TEAL, width=2.5)
    f.geom(boundaries[1], xy, fill='#c5ddcc', stroke='#3c746a', width=2.5)
    f.geom(boundaries[0], xy, fill='#a0c3ae', stroke='#22443f', width=2.5)
    for record in atlas['roads']:
        if record['class'] in ('motorway', 'trunk', 'primary'):
            f.geom(LineString(record['points']).simplify(17), xy, stroke='#8a9387', width=.47)
    for polygon, color in zip(boundaries, ['#22443f', '#3c746a', TEAL]):
        f.geom(polygon, xy, stroke=color, width=2)
    f.geom(observed, xy, stroke=INK, width=3)
    f.geom(closures[1], xy, stroke=RUST, width=3, dash='10 6')
    f.point(*xy(*marks))
    f.label(552, 122, 'Study boundaries', 25, bold=True)
    samples(f, [('#22443f', '', '60 m: Kurdistan Street'), ('#3c746a', '', '100 m: Peshawa Qazi'),
                (TEAL, '', '120 m Ring Road'), (INK, '', '150 m: mapped arc'), (RUST, '10 6', '150 m: modeled closure')], 552, 159)
    f.point(570, 346); f.label(605, 352, 'Erbil Citadel', 21)
    scale_bar(f, 36, 457, 5000, s * 5000)
    north(f, 498, 69)
    source(f)
    f.save(out, 'fig-boundaries', 'Erbil study boundaries and the modeled 150 m closure')

    f = Figure(height=417)
    steps = [('1', 'Archive and select', 'Dated OSM ways; filter motor-road classes'),
             ('2', 'Project and bound', 'UTM 38N; reconstruct rings and outer closure'),
             ('3', 'Clip and allocate', 'Intersect lines with polygons; split at grid edges'),
             ('4', 'Calculate and check', 'Divide kilometres by square kilometres; reconcile totals'),
             ('5', 'Publish the evidence', 'Release maps, settings, tables and source identifiers')]
    for i, (n, title, detail) in enumerate(steps):
        y = 14 + 77 * i
        f.rectangle(27, y, 786, 64, '#f0f4ef', '#d1dbd1')
        f.label(47, y + 41, n, 31, color=TEAL, bold=True)
        f.label(97, y + 27, title, 24, bold=True)
        f.label(97, y + 51, detail, 21, color=MUTED)
        if i < 4:
            f.line(63, y + 64, 63, y + 77, GRAY)
    f.save(out, 'fig-method', 'Sequence of operations used to measure mapped road density')

    f = Figure(height=528)
    xy, s = view(boundaries[-1].bounds, (20, 16, 519, 435))
    f.geom(boundaries[-1], xy, fill='#f3f0e6')
    f.geom(boundaries[2], xy, fill='#e5eee7', stroke=TEAL, width=2.1)
    f.geom(observed, xy, stroke=INK, width=3.4)
    f.geom(closures[1], xy, stroke=RUST, width=3.4, dash='10 6')
    x, y = xy(*marks); f.point(x, y)
    for i, p in enumerate((observed.coords[0], observed.coords[-1]), 1):
        a, b = xy(*p)
        f.line(x, y, a, b, GRAY, 1.5, '5 5'); f.point(a, b)
        f.label(a + (12 if a >= x else -12), b - 8, str(i), 22, bold=True, align='start' if a >= x else 'end')
    f.label(551, 127, 'Construction of the boundary', 22, bold=True)
    samples(f, [(INK, '', 'Observed OSM carriageway'), (RUST, '10 6', 'Hypothetical closure'), (GRAY, '5 5', 'Endpoint radius'),
                (TEAL, '', '120 m study boundary')], 551, 167, 43)
    f.point(570, 350); f.label(604, 356, 'Erbil Citadel', 21)
    north(f, 495, 57)
    scale_bar(f, 36, 457, 5000, s * 5000); source(f)
    f.save(out, 'fig-closure', 'The observed and modeled parts of the 150 m study boundary')

    for row in data['worked_cells']:
        key = row['example']
        square, exact, road = examples[key]
        f = Figure(height=480)
        xy, s = view(square.bounds, (28, 24, 409, 379))
        f.geom(square, xy, fill='#f0f0e9')
        f.geom(exact, xy, fill='#dceee3', stroke=TEAL, width=2.5)
        for _, g, line, _ in road:
            f.geom(line, xy, stroke={'major': RUST, 'secondary': '#805d39', 'local': '#2b5e55', 'service': '#596977'}[g], width=2)
        f.geom(square, xy, stroke=INK, width=2, dash='8 4')
        f.label(468, 59, f'Cell {row["cell_id"]}', 30, bold=True)
        f.label(468, 101, 'Inside the 120 m Ring Road', 22)
        f.label(468, 158, 'Full square', 20, color=MUTED)
        f.label(468, 182, '0.250000 km²', 24)
        f.label(468, 225, 'Area used in the calculation', 20, color=MUTED)
        f.label(468, 250, f'{row["area_km2"]:.6f} km²', 24)
        f.label(468, 293, 'Length of counted road lines', 20, color=MUTED)
        f.label(468, 319, f'{row["road_km"]:.6f} km', 24)
        f.label(468, 375, f'{row["density_km_km2"]:.2f} km/km²', 31, color=TEAL, bold=True)
        north(f, 777, 107)
        scale_bar(f, 42, 423, 100, s * 100)
        source(f)
        f.save(out, 'fig-' + key, f'Counted road lines and measured area for cell {row["cell_id"]}')

    f = Figure(height=495)
    xzero, xscale = 218, 16.1
    for n in (0, 5, 10, 15, 20, 25, 30):
        x = xzero + n*xscale
        f.line(x, 43, x, 376, '#c6d0c8', 1)
        f.label(x, 406, n, 20, align='middle')
    for i, (inside, belt) in enumerate(zip(data['interiors'], data['belts'])):
        y = 59 + 79 * i
        label = ('60 m', '100 m', '120 m', '150 m*')[i]
        f.label(35, y + 27, label, 26, bold=True)
        for j, (row, color) in enumerate(((inside, '#528579'), (belt, '#9b6549'))):
            value = row['density_km_km2']
            f.rectangle(xzero, y + 24*j, value * xscale, 18, color)
            f.label(xzero + value*xscale + 9, y + 15 + 24*j, f'{value:.2f}', 20)
    f.label(763, 406, 'km/km²', 18, align='end')
    f.rectangle(35, 432, 24, 13, '#528579'); f.label(67, 445, 'Cumulative interior', 20)
    f.rectangle(288, 432, 24, 13, '#9b6549'); f.label(320, 445, 'Exclusive belt', 20)
    f.label(35, 477, '* Outer boundary includes a hypothetical closure.', 18, color=MUTED)
    f.save(out, 'fig-belts', 'Cumulative interior and exclusive belt road density')

    f = Figure(height=690)
    xy, s = view(boundaries[2].bounds, (90, 22, 663, 553))
    draw_grid(f, area120['grids']['500'], boundaries[2], xy)
    f.point(*xy(*marks))
    scale_bar(f, 32, 530, 2000, 2000*s); north(f, 752, 72)
    density_legend(f, 109, 602, 87); source(f)
    f.save(out, 'fig-density', 'Road density within the 120 m Ring Road on the 500 m grid')

    f = Figure(height=435)
    for i, n in enumerate(('250', '500', '1000')):
        x = 12 + 275 * i
        f.label(x + 130, 27, f'{n} m grid', 23, bold=True, align='middle')
        xy, s = view(boundaries[2].bounds, (x, 44, 260, 251))
        draw_grid(f, area120['grids'][n], boundaries[2], xy, stroke=.27)
        f.point(*xy(*marks))
    scale_bar(f, 43, 318, 2000, 2000*s)
    density_legend(f, 166, 338, 79); source(f)
    f.save(out, 'fig-grids', 'Same 120 m study area and legend on three grids')

    f = Figure(height=540)
    xy, s = view(boundaries[-1].bounds, (20, 25, 519, 434))
    f.geom(boundaries[-1], xy, fill='#f5f2e8')
    f.geom(boundaries[2], xy, stroke='#7f9390', width=1.4)
    f.geom(observed, xy, stroke=INK, width=3.1)
    styles = (('#285c76', '4 4'), (TEAL, ''), (RUST, '10 5'))
    for line, (color, dash) in zip(closures, styles):
        f.geom(line, xy, stroke=color, width=2.4, dash=dash)
    f.point(*xy(*marks)); north(f, 501, 64)
    f.label(546, 129, 'Trial closure position', 25, bold=True)
    f.label(546, 158, 'Density for the full interior', 20, color=MUTED)
    samples(f, [(col, dash, f'{label}: {r["density_km_km2"]:.2f}') for (col, dash), label, r in zip(
              styles, ('Inward', 'Baseline', 'Outward'), data['boundary_sensitivity_150'])], 546, 204, 41)
    f.label(600, 330, 'Units: km/km²', 20)
    f.label(546, 377, 'Observed arc stays fixed.', 21)
    f.label(546, 404, 'Trial curves are not roads.', 21)
    scale_bar(f, 36, 464, 5000, s*5000); source(f)
    f.save(out, 'fig-scenarios', '150 m scenario sensitivity with a fixed observed arc')
