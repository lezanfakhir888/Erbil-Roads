import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { UI_TEXT } from '../dist/research_ui.js';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const repo = 'https://github.com/lezanfakhir888/Erbil-Roads';
const zip = repo + '/archive/refs/tags/v1.0.0.zip';

test('the hosted detail page links to the public project and both setup routes', async () => {
  const html = await read('../dist/detailed.html');
  const guide = html.match(/<section[^>]+id="engineHelp"[\s\S]+?(?=<div id="pageStatus")/)?.[0];
  assert.ok(guide, 'setup guide is present in the HTML even before JavaScript');
  for (const link of [repo, zip, repo + '/blob/main/agent.md', repo + '/blob/main/START_HERE.md']) {
    assert.ok(guide.includes(`href="${link}"`), link);
  }
  for (const key of [...guide.matchAll(/data-t="([^"]+)"/g)].map(m => m[1])) {
    assert.ok(UI_TEXT.en[key], `English: ${key}`);
    assert.ok(UI_TEXT.ckb[key], `Sorani: ${key}`);
  }
  assert.doesNotMatch(html, /mailto:|privateEngine|privateContact/i);
  assert.match(html, /<section[^>]+id="selectionWorkspace" hidden inert/);
});

test('the atlas and research evidence retain a route to the setup instructions', async () => {
  for (const path of ['../dist/index.html', '../dist/study/v1/index.html']) {
    assert.match(await read(path), /href="(?:\.\.\/\.\.\/)?detailed\.html#engineHelp"/);
  }
  for (const path of ['../README.md', '../START_HERE.md', '../agent.md']) {
    assert.ok((await read(path)).includes(zip), path);
  }
  assert.match(await read('../AGENTS.md'), /EPSG:32638/);
});
