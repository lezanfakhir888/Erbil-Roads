const fmt = (value, n = 2) => value.toLocaleString('en-US', { minimumFractionDigits: n, maximumFractionDigits: n });
const groupNames = { major: 'Major', secondary: 'Secondary', local: 'Local', service: 'Service' };

function makeTable(target, caption, labels, rows) {
  const wrap = document.createElement('div');
  wrap.className = 'table-scroll';
  const table = document.createElement('table');
  table.createCaption().textContent = caption;
  const header = table.createTHead().insertRow();
  for (const label of labels) {
    const th = document.createElement('th');
    th.textContent = label;
    th.scope = 'col';
    header.append(th);
  }
  const body = table.createTBody();
  for (const row of rows) {
    const tr = body.insertRow();
    row.forEach((value, i) => {
      if (i > 0) tr.insertCell().textContent = value;
      else {
        const th = document.createElement('th');
        th.textContent = value;
        th.scope = 'row';
        tr.append(th);
      }
    });
  }
  wrap.append(table);
  document.getElementById(target).replaceChildren(wrap);
}

try {
  const response = await fetch('data.json');
  if (!response.ok) throw new Error('Missing release data');
  const data = await response.json();
  const values = r => [fmt(r.area_km2), fmt(r.road_km), fmt(r.density_km_km2)];
  const units = ['Area (km²)', 'Road length (km)', 'Density (km/km²)'];
  makeTable('groupTable', 'Road class selection', ['Group', 'Eligible highway values'],
    Object.entries(data.groups).map(([g, classes]) => [groupNames[g], classes.join(', ')]));
  makeTable('workedTable', 'Worked cell values', ['Cell', ...units], data.worked_cells.map(r =>
    [r.cell_id, fmt(r.area_km2, 6), fmt(r.road_km, 6), fmt(r.density_km_km2, 4)]));
  makeTable('beltTable', 'Exclusive ring belts, all four groups', ['Belt', ...units], data.belts.map(r =>
    [(r.inner_ring_m ? `${r.inner_ring_m}–${r.outer_ring_m} m` : 'Inside 60 m') + (r.kind === 'modeled' ? ' (modeled)' : ''), ...values(r)]));
  makeTable('gridTable', 'Grid size, inside 120 m', ['Grid', 'Cells', 'Median cell density (km/km²)', 'Area-wide density (km/km²)'],
    data.grid_sensitivity_120.map(r => [`${fmt(r.grid_m, 0)} m`, fmt(r.cells, 0), fmt(r.median_cell_density), fmt(r.density_km_km2)]));
  makeTable('filterTable', 'Road inclusion, inside 120 m', ['Road group selection', 'Road length (km)', 'Density (km/km²)'],
    data.filter_sensitivity_120.map((r, i) => [i ? 'Without service roads' : 'All groups', fmt(r.road_km), fmt(r.density_km_km2)]));
  makeTable('scenarioTable', '150 m boundary scenarios', ['Closure', ...units], data.boundary_sensitivity_150.map((r, i) =>
    [['Inward 500 m', 'Baseline', 'Outward 500 m'][i], ...values(r)]));
} catch {
  document.getElementById('tableStatus').textContent = 'The tables did not load. The figures and CSV downloads above are still available.';
}
