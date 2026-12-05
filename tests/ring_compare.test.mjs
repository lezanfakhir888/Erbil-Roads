import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GROUPS } from '../dist/engine.js';
import { comparisonRows, comparisonCsv, matchesRelease, studyLink } from '../dist/ring_compare.js';

const read = async url => JSON.parse(await readFile(new URL(url, import.meta.url), 'utf8'));
const atlas = await read('../dist/data/map/catalog.json');
const data = await read('../dist/study/v1/data.json');
const near = (a, b) => assert.ok(Math.abs(a - b) <= 1e-8, `${a} vs ${b}`);

test('ring rows agree with the archived results for both modes', () => {
  for (const key of ['interiors', 'belts']) {
    comparisonRows(atlas.areas, GROUPS, key).forEach((row, i) => {
      assert.equal(row.id, data[key][i].area_id);
      near(row.km2, data[key][i].area_km2);
      near(row.km, data[key][i].road_km);
      near(row.density, data[key][i].density_km_km2);
    });
  }
});

test('belts conserve area and selected categories, including when no category is selected', () => {
  for (const groups of [GROUPS, ['major', 'local'], ['service'], []]) {
    const rows = comparisonRows(atlas.areas, groups, 'belts');
    const total = comparisonRows(atlas.areas, groups, 'interiors').at(-1);
    near(rows.reduce((s, r) => s + r.km, 0), total.km);
    near(rows.reduce((s, r) => s + r.km2, 0), total.km2);
    rows.forEach(r => assert.ok(r.km2 > 0 && r.density >= 0));
  }
  const csv = comparisonCsv(comparisonRows(atlas.areas, ['major'], 'belts'), ['major'], 'belts', atlas.meta);
  assert.match(csv, /"ring150","belts",.*"major","modeled","2026-11-11T21:22:47Z"/);
  assert.match(csv, /OpenStreetMap contributors/);
  assert.equal(csv.split('\r\n').length, 5);
});

test('figure links pin only supported settings and reject a changed release', () => {
  assert.ok(matchesRelease(atlas.meta));
  assert.deepEqual(studyLink('?study=v1&area=erbil&grid=500&cell=500-08-01&groups=major,local&compare=belts', atlas, GROUPS),
    { area: 'erbil', grid: 500, cell: '500-08-01', groups: ['major', 'local'], compare: 'belts', roadView: false });
  assert.deepEqual(studyLink('?study=v1&area=__proto__&grid=250&cell=500-13-11&groups=other&view=roads', atlas, GROUPS),
    { area: undefined, grid: 250, cell: undefined, groups: undefined, compare: 'interiors', roadView: true });
  assert.deepEqual(studyLink('?study=v1', { ...atlas, meta: {} }, GROUPS), { archived: true });
  assert.deepEqual(studyLink('?study=unknown', atlas, GROUPS), {});
});

test('release checks use current archived data', () => {
  assert.equal(data.snapshot_utc, atlas.meta.osm_timestamp);
  assert.equal(data.raw_sha256, atlas.meta.raw_sha256);
  assert.equal(data.conservation_checks.length, 15);
  const [edge, full] = data.worked_cells;
  assert.ok(edge.area_km2 < edge.full_square_km2);
  near(full.area_km2, full.full_square_km2);
  near(full.road_km, full.independent_road_km);
  const [inside, central, outside] = data.boundary_sensitivity_150;
  assert.ok(inside.area_km2 < central.area_km2 && central.area_km2 < outside.area_km2);
  near(central.road_km, data.interiors.at(-1).road_km);
});
