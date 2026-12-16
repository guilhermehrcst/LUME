import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCells,parseFootprint,cellPath,memoryPath } from '../src/evidence.ts';
const read=(p:string)=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('both committed E2 matrices have 324 unique valid cells',()=>{for(const c of ['gcc','clang'] as const){const rows=parseCells(read(cellPath(c)));assert.equal(rows.length,324);assert.equal(new Set(rows.map(r=>[r.dtype,r.k,r.n,r.regime].join(':'))).size,324);assert.ok(rows.every(r=>r.units===45));assert.equal(rows.filter(r=>r.dtype==='f32'&&r.k===1&&r.regime==='arena_warm').length,9);}});
test('invalid numeric and duplicate rows rejected',()=>{const [h,r]=read(cellPath('gcc')).trim().split(/\r?\n/);assert.throws(()=>parseCells(h+'\n'+r+'\n'+r));assert.throws(()=>parseCells(h+'\n'+r.replace('332.6','NaN')));assert.throws(()=>parseCells('bad\n'+r));});
test('columnar footprint is parsed from the original recorded file',()=>{const rows=parseFootprint(read(memoryPath));assert.equal(rows.length,3);assert.equal(rows.find(r=>r.layout==='B1')?.perRow,115.173);assert.ok(rows.find(r=>r.layout==='E1')!.bytes<rows.find(r=>r.layout==='B1')!.bytes);assert.throws(()=>parseFootprint('invalid'));});
