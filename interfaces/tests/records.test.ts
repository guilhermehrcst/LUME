import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { aggregateSamples, parseRun002, parseRunWindow } from '../src/records.ts';

const root = new URL('../../', import.meta.url);
const read = (p: string) => readFileSync(new URL(p, root), 'utf8');
const results = 'experiments/002-columnar-encodings/results/';

test('all six recorded runs of 002 parse; T1 passes and T2 fails in every one', () => {
  const files = readdirSync(new URL(results, root)).filter(f => f.endsWith('.txt'));
  assert.equal(files.length, 6);
  for (const file of files) {
    const run = parseRun002(read(results + file));
    assert.equal(run.t1.pass, true, file);
    assert.equal(run.t2.pass, false, file);
    const sum = run.columns.reduce((s, c) => s + c.perRow.E1, 0);
    assert.ok(Math.abs(sum - run.perRow.E1) < 0.01, 'columns add up to the total: ' + file);
  }
});

test('a damaged 002 record is rejected', () => {
  const raw = read(results + 'gcc_rows1000000_seed42_run1.txt');
  assert.throws(() => parseRun002(raw.replace('correctness=exact', 'correctness=MISMATCH')));
  assert.throws(() => parseRun002(raw.replace(/^time query=S3 layout=E1.*$/m, '')));
  assert.throws(() => parseRun002(raw + '\nverdict T1 threshold=0.50 observed=0.1 PASS'));
});

test('E2 run windows come from the recorded timestamps', () => {
  const dir = 'docs/experiments/e2-results/gcc_main/';
  const w = parseRunWindow(read(dir + 'run_meta.txt'), read(dir + 'DONE'));
  assert.equal(w.start, '2026-10-06T00:36:26Z');
  assert.equal(w.end, '2026-10-06T01:17:21Z');
  assert.throws(() => parseRunWindow('x', 'y'));
});

test('raw E2 samples aggregate to the published medians and fail closed', () => {
  const dir = 'docs/experiments/e2-results/gcc_main/';
  const files = readdirSync(new URL(dir, root)).filter(f => /^raw_.*\.csv$/.test(f)).map(f => read(dir + f));
  const set = aggregateSamples(files);
  assert.equal(set.samples, 43740);
  assert.equal(Object.keys(set.cells).length, 324);
  const median = (v: number[]) => [...v].sort((a, b) => a - b)[22];
  for (const line of read(dir + 'derived/cells.csv').trim().split('\n').slice(1)) {
    const [dtype, k, n, regime, m, r] = line.split(',');
    const cell = set.cells[`${dtype}:${k}:${n}:${regime}`];
    assert.ok(Math.abs(median(cell.ns.M) - Number(m)) <= 0.06 && Math.abs(median(cell.ns.R) - Number(r)) <= 0.06, line);
  }
  const [header, row] = files[0].split('\n');
  assert.throws(() => aggregateSamples([`${header}\n${row.replace(/,1$/, ',0')}`], 1));
  assert.throws(() => aggregateSamples([`${header}\n${row}`]));
});
