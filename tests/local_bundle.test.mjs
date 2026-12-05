import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import test from 'node:test';

const file = path => new URL('../' + path, import.meta.url);
const study = 'https://lezan-erbil-roads.pages.dev/study/';
test('the engine-only bundle links to the public paper without shipping the atlas', async () => {
  for (const path of ['dist/index.html','dist/study/index.html','dist/app.js','dist/downloads','dist/data/map/inventory']) {
    await assert.rejects(stat(file(path)), { code: 'ENOENT' });
  }
  for (const path of ['dist/detailed.html','dist/detailed.js','dist/data/map/catalog.json',
    'dist/data/atlas.json','data/erbil_raw_osm.json','agent.md','DATA_LICENSE.md','README.md']) {
    assert.ok((await stat(file(path))).size > 0);
  }
  for (const path of ['dist/detailed.html','dist/detailed.js','README.md']) {
    assert.ok((await readFile(file(path), 'utf8')).includes(study), path);
  }
});
