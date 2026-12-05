import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { analyze, GROUPS } from '../dist/engine.js';
import { tileKeys, zoomAround } from '../dist/map_layers.js';
import { UI_TEXT } from '../dist/research_ui.js';

const read = path => JSON.parse(fs.readFileSync(new URL('../dist/data/' + path, import.meta.url), 'utf8'));
const archive = read('atlas.json');
const catalog = read('map/catalog.json');

test('all browser grids preserve the archived research geometry and numbers', () => {
  assert.deepEqual(catalog.meta, archive.meta);
  assert.deepEqual(catalog.landmarks, archive.landmarks);
  for (const [id, zone] of Object.entries(archive.areas)) {
    const { grids, ...header } = zone;
    assert.deepEqual(catalog.areas[id], header);
    const lite = { ...catalog, areas: { [id]: { ...catalog.areas[id], grids: {} } } };
    for (const size of Object.keys(grids)) {
      const browser = read('map/grid/' + id + '-' + size + '.json');
      assert.deepEqual(browser, grids[size].map(({ way_ids, ways, ...measure }) => measure));
      lite.areas[id].grids[size] = browser;
      for (const groups of [GROUPS, ['major', 'local'], []]) {
        assert.deepEqual(analyze(lite, id, Number(size), groups), analyze(archive, id, Number(size), groups));
      }
    }
  }
});

test('the atlas can open with less than 550 kB of map JSON before any road tiles', () => {
  for (const path of ['map/catalog.json', 'map/grid/erbil-500.json', 'map/roads-overview.json']) {
    assert.ok(fs.statSync(new URL('../dist/data/' + path, import.meta.url)).size > 0);
  }
  const bytes = ['map/catalog.json', 'map/grid/erbil-500.json', 'map/roads-overview.json']
    .reduce((size, path) => size + fs.statSync(new URL('../dist/data/' + path, import.meta.url)).size, 0);
  assert.ok(bytes < 550_000, String(bytes));
});

test('the lazy OSM inventory matches exact selected way counts and first names', () => {
  const roadsByWay = new Map();
  for (const road of archive.roads) if (!roadsByWay.has(road.way)) roadsByWay.set(road.way, road);
  for (const [area, zone] of Object.entries(archive.areas)) for (const [grid, cells] of Object.entries(zone.grids)) {
    for (const raw of [cells[0], cells[Math.floor(cells.length / 2)], cells.at(-1)]) {
      const col = Math.floor(raw.col / catalog.inventory_block), row = Math.floor(raw.row / catalog.inventory_block);
      const [counts, names] = read('map/inventory/' + [area, grid, col, row].join('-') + '.json')[raw.id];
      const ways = new Set(raw.way_ids);
      GROUPS.forEach((g, i) => {
        const original = [...roadsByWay.values()].filter(r => ways.has(r.way) && r.group === g);
        assert.equal(counts[i], original.length);
        assert.deepEqual(names[i].map(n => n[0]), original.slice(0, 12).map(r => r.way));
      });
    }
  }
});

test('tile selection excludes out-of-view and absent tiles', () => {
  const known = new Set(['0-0', '0-1', '1-0', '1-2', '4-1']);
  assert.deepEqual(tileKeys([400, 600, 3700, 2200], [0, 0], 2000, known).sort(), ['0-0', '0-1', '1-0']);
  assert.deepEqual(tileKeys([8200, 2200, 8400, 2500], [0, 0], 2000, known), ['4-1']);
});

test('two-finger zoom keeps the original world position under the moving midpoint', () => {
  const view = { cx: 410500, cy: 4012000, scale: .05 };
  const size = { w: 360, h: 440 };
  const world = ([x, y]) => [view.cx + (x - size.w / 2) / view.scale, view.cy - (y - size.h / 2) / view.scale];
  const before = world([160, 210]);
  zoomAround(view, size, [160, 210], 2, [175, 197]);
  assert.deepEqual(world([175, 197]), before);
  assert.equal(view.scale, .1);
});

test('shared English and Sorani controls have translation parity', () => {
  assert.deepEqual(Object.keys(UI_TEXT.en).sort(), Object.keys(UI_TEXT.ckb).sort());
  assert.ok(Object.values(UI_TEXT.ckb).every(value => value.length > 0));
});
