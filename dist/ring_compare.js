export const RINGS = ['ring60', 'ring100', 'erbil', 'ring150'];
export const RELEASE = {
  id: 'v1',
  raw: 'd4b71855376a17c9b9a5550eb4dfe878c9590e68e84fc8087909e929b67be29a',
  boundaries: 'f2b7377e8252c93776ed3cb5735a166faa5c8b1f72744eb833443f4f8a088ef3'
};

export function matchesRelease(meta) {
  return meta?.raw_sha256 === RELEASE.raw && meta?.boundary_set_sha256 === RELEASE.boundaries;
}

export function comparisonRows(areas, groups, mode) {
  return RINGS.map((id, i) => {
    const area = areas[id];
    const previous = mode === 'belts' && i > 0 ? areas[RINGS[i - 1]] : null;
    const km2 = area.area - (previous?.area ?? 0);
    const km = groups.reduce((v, g) => v + area.totals[g] - (previous?.totals[g] ?? 0), 0);
    return { id, km2, km, density: km / km2 };
  });
}

export function comparisonCsv(rows, groups, mode, meta) {
  const header = ['area_id', 'comparison', 'area_km2', 'road_km', 'density_km_km2', 'road_groups',
    'boundary_kind', 'snapshot_utc', 'attribution', 'license_url'];
  const records = rows.map(r => [r.id, mode, r.km2.toFixed(8), r.km.toFixed(8), r.density.toFixed(8),
    groups.join(';'), r.id === 'ring150' ? 'modeled' : 'mapped', meta.osm_timestamp,
    '© OpenStreetMap contributors, Geofabrik Iraq extract', 'https://opendatacommons.org/licenses/odbl/1-0/']);
  return '\ufeff' + [header, ...records].map(row => row.map(x => '"' + String(x).replaceAll('"', '""') + '"').join(',')).join('\r\n');
}

export function studyLink(search, atlas, allowedGroups) {
  const p = new URLSearchParams(search);
  const release = p.get('study');
  if (release !== RELEASE.id) return {};
  if (!matchesRelease(atlas.meta)) return { archived: true };
  const area = p.get('area');
  const grid = Number(p.get('grid'));
  const cell = p.get('cell') ?? '';
  const requested = p.get('groups')?.split(',');
  const groups = requested && allowedGroups.filter(g => requested.includes(g));
  return {
    area: area && Object.hasOwn(atlas.areas, area) ? area : undefined,
    grid: [250, 500, 1000].includes(grid) ? grid : undefined,
    cell: /^\d{3,4}-\d{2,3}-\d{2,3}$/.test(cell) && cell.startsWith(grid + '-') ? cell : undefined,
    groups: groups?.length ? groups : undefined,
    compare: p.get('compare') === 'belts' ? 'belts' : 'interiors',
    roadView: p.get('view') === 'roads'
  };
}
