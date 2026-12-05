import { fileURLToPath } from 'node:url';
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import{execFileSync}from'node:child_process';
import{analyze,GROUPS,compareCells}from'../dist/engine.js';import{TEXT}from'../dist/i18n.js';
const data=JSON.parse(fs.readFileSync(new URL('../dist/data/atlas.json',import.meta.url),'utf8'));
test('English and Sorani have the same complete translation keys',()=>{assert.deepEqual(Object.keys(TEXT.en).sort(),Object.keys(TEXT.ckb).sort());for(const s of Object.values(TEXT.ckb))assert.ok(typeof s==='string'&&s.length>0);});
test('browser calculations agree with the Python backend',()=>{const root=fileURLToPath(new URL('..', import.meta.url));const python=process.env.PYTHON||(process.platform==='win32'?'python.exe':'python3');const code="from analysis import Atlas;import json;a=Atlas();print(json.dumps([a.analyze('erbil',500),a.analyze('central',250,['local','service']),a.analyze('erbil',1000,[])]))";const expected=JSON.parse(execFileSync(python,['-c',code],{cwd:root,encoding:'utf8'}));const options=[['erbil',500,GROUPS],['central',250,['local','service']],['erbil',1000,[]]];options.forEach(([area,size,groups],i)=>{const actual=analyze(data,area,size,groups);for(const key of ['road_km','area_km2','density','cell_count','threshold_area_km2'])assert.ok(Math.abs(actual.metrics[key]-expected[i].metrics[key])<1e-7,key);assert.deepEqual(actual.top_cells.map(c=>c.id),expected[i].top_cells.map(c=>c.id));});});

test('comparison handles distinct cells, equal selection, missing cells, and zero baseline',()=>{
 const cells=[{id:'A',density:30},{id:'B',density:20},{id:'zero',density:0}];
 assert.equal(compareCells(cells,'A','B').percent,50);
 assert.equal(compareCells(cells,'B','A').difference,-10);
 assert.equal(compareCells(cells,'A','A').same,true);
 assert.equal(compareCells(cells,'A','zero').percent,null);
 assert.equal(compareCells(cells,'A',null),null);
});
test('modeled 150 m interior browser results agree with Python',()=>{
 const root=fileURLToPath(new URL('..', import.meta.url));
 const expected=JSON.parse(execFileSync(process.env.PYTHON||(process.platform==='win32'?'python.exe':'python3'),['-c',"from analysis import Atlas;import json;print(json.dumps(Atlas().analyze('ring150',500)))"],{cwd:root,encoding:'utf8'}));
 const actual=analyze(data,'ring150',500,GROUPS);assert.ok(Math.abs(actual.metrics.density-expected.metrics.density)<1e-9);assert.deepEqual(actual.top_cells.map(c=>c.id),expected.top_cells.map(c=>c.id));
});
