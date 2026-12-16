import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

test('eight distinct monochrome SVG icons use the Lume 24px grid', () => {
  const folder = new URL('../src/icons/', import.meta.url);
  const names = readdirSync(folder).filter(name => name.endsWith('.svg')).sort();
  assert.deepEqual(names, ['compute.svg','energy.svg','experiments.svg','hardware.svg','memory.svg','overview.svg','thermal.svg','water.svg']);
  const bodies = names.map(name => readFileSync(new URL(name, folder), 'utf8'));
  assert.equal(new Set(bodies).size, 8);
  for (const body of bodies) {
    assert.match(body, /viewBox="0 0 24 24"/);
    assert.match(body, /stroke-width="1\.5"/);
    assert.match(body, /stroke="currentColor"/);
    assert.doesNotMatch(body, /<script|<text|<image|<foreignObject|on[a-z]+\s*=/i);
  }
});
