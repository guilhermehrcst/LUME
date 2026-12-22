// Pure parsers for the recorded experiment files. They fail closed: anything
// missing or unexpected throws, and the console then shows no numbers.

export const LAYOUTS = ['B1', 'B2', 'E1'] as const;
export const QUERIES = ['S1', 'S2', 'S3', 'P1'] as const;
export type Layout = typeof LAYOUTS[number];
export type Query = typeof QUERIES[number];
export type Timing = { median: number; min: number; max: number };
export type Run002 = {
  cpu: string; compiler: string; commit: string; buildConfig: string;
  rows: number; seed: number; rounds: number; generateMs: number;
  buildMs: Record<Layout, number>;
  bytes: Record<Layout, number>;
  perRow: Record<Layout, number>;
  columns: { name: string; perRow: Record<Layout, number> }[];
  time: Record<Query, Record<Layout, Timing>>;
  ratioB1: Record<'bytes' | Query, number>;
  t1: { threshold: number; observed: number; pass: boolean };
  t2: { threshold: number; observed: number; pass: boolean };
  correctness: string;
};

function one(raw: string, re: RegExp, what: string): RegExpMatchArray {
  const found = [...raw.matchAll(new RegExp(re.source, 'gm'))];
  if (found.length !== 1) throw new Error(`Registro 002: ${what} ausente ou duplicado`);
  return found[0];
}
function num(value: string, what: string): number {
  const n = Number(value);
  if (value === '' || !Number.isFinite(n) || n < 0) throw new Error(`Registro 002: ${what} inválido`);
  return n;
}
function perLayout<T>(make: (layout: Layout) => T): Record<Layout, T> {
  return { B1: make('B1'), B2: make('B2'), E1: make('E1') };
}

export function parseRun002(raw: string): Run002 {
  const env = one(raw, /^environment cpu="([^"]*)" ram_kb="[^"]*" compiler="([^"]*)" build_config=(\S+) commit=(\S+)$/, 'ambiente');
  const params = one(raw, /^params rows=(\d+) seed=(\d+) rounds=(\d+)$/, 'parâmetros');
  const footprint = perLayout(l => one(raw, new RegExp(`^footprint layout=${l} bytes=(\\d+) bytes_per_row=([\\d.]+)$`), `footprint ${l}`));
  const names = [...raw.matchAll(/^footprint_part layout=B1 column=(\S+) /gm)].map(m => m[1]);
  if (!names.length) throw new Error('Registro 002: colunas ausentes');
  const columns = names.map(name => ({
    name,
    perRow: perLayout(l => num(one(raw, new RegExp(`^footprint_part layout=${l} column=${name} bytes_per_row=([\\d.]+)$`), `coluna ${name}/${l}`)[1], name)),
  }));
  const time = Object.fromEntries(QUERIES.map(q => [q, perLayout(l => {
    const m = one(raw, new RegExp(`^time query=${q} layout=${l} median_ns=([\\d.]+) min_ns=([\\d.]+) max_ns=([\\d.]+)$`), `tempo ${q}/${l}`);
    const t = { median: num(m[1], q), min: num(m[2], q), max: num(m[3], q) };
    if (!(t.min > 0 && t.min <= t.median && t.median <= t.max)) throw new Error(`Registro 002: tempo ${q}/${l} incoerente`);
    return t;
  })])) as Run002['time'];
  const ratio = one(raw, /^ratio_vs_B1 bytes=([\d.]+) S1=([\d.]+) S2=([\d.]+) S3=([\d.]+) P1=([\d.]+)$/, 'razões');
  const t1 = one(raw, /^verdict T1 threshold=([\d.]+) observed=([\d.]+) (PASS|FAIL)$/, 'T1');
  const t2 = one(raw, /^verdict T2 threshold=([\d.]+) observed_worst=([\d.]+) (PASS|FAIL)$/, 'T2');
  const correctness = one(raw, /^correctness=(\S+)$/, 'correção')[1];
  if (correctness !== 'exact') throw new Error('Registro 002: gate de correção não passou');
  const verdict = (m: RegExpMatchArray) => ({ threshold: num(m[1], 'limiar'), observed: num(m[2], 'observado'), pass: m[3] === 'PASS' });
  return {
    cpu: env[1], compiler: env[2], buildConfig: env[3], commit: env[4],
    rows: num(params[1], 'linhas'), seed: num(params[2], 'seed'), rounds: num(params[3], 'rodadas'),
    generateMs: num(one(raw, /^generate ms=([\d.]+)$/, 'geração')[1], 'geração'),
    buildMs: perLayout(l => num(one(raw, new RegExp(`^build layout=${l} ms=([\\d.]+)$`), `build ${l}`)[1], 'build')),
    bytes: perLayout(l => num(footprint[l][1], 'bytes')),
    perRow: perLayout(l => num(footprint[l][2], 'bytes/linha')),
    columns, time,
    ratioB1: { bytes: num(ratio[1], 'r'), S1: num(ratio[2], 'r'), S2: num(ratio[3], 'r'), S3: num(ratio[4], 'r'), P1: num(ratio[5], 'r') },
    t1: verdict(t1), t2: verdict(t2), correctness,
  };
}

export type RunWindow = { start: string; end: string; commit: string; swapTotalKb: number };
export function parseRunWindow(meta: string, done: string): RunWindow {
  const pick = (re: RegExp, text: string) => { const m = text.match(re); if (!m) throw new Error('Metadados de execução incompletos'); return m[1]; };
  const window = {
    start: pick(/^date_utc=(\S+)$/m, meta),
    end: pick(/^ALL DONE (\S+)$/m, done),
    commit: pick(/^commit=([0-9a-f]{40})$/m, meta),
    swapTotalKb: Number(pick(/^SwapTotal:\s+(\d+) kB$/m, meta)),
  };
  if (!(Date.parse(window.end) > Date.parse(window.start))) throw new Error('Janela de execução incoerente');
  return window;
}

export type Series = 'M' | 'R' | 'T';
export type CellSamples = {
  ns: Record<Series, number[]>;           // in execution order (replicate, repetition)
  faults: Record<'M' | 'R', number>;      // mean minor page faults per call
  cpuNs: Record<'M' | 'R', number>;       // mean user + system CPU time per call
  peakBytes: Record<'M' | 'R', number>;   // peak live result bytes per call
};
export type SampleSet = { samples: number; correct: number; cells: Record<string, CellSamples> };

export const cellKey = (dtype: string, k: number, n: number, regime: string) => `${dtype}:${k}:${n}:${regime}`;

const SERIES: Record<string, Series> = { M: 'M', R: 'R', M_TWIN: 'T' };

// Aggregates the raw E2 CSVs. Every cell must hold `perSeries` samples of each
// series and every sample must have been checked correct.
export function aggregateSamples(files: string[], perSeries = 45): SampleSet {
  type Row = { replicate: number; rep: number; ns: number; faults: number; cpu: number; peak: number };
  const groups = new Map<string, Record<Series, Row[]>>();
  let samples = 0;
  for (const file of files) {
    const [header, ...lines] = file.trim().split(/\r?\n/);
    const names = header.split(',');
    const col = (name: string) => { const i = names.indexOf(name); if (i < 0) throw new Error(`Coluna bruta ausente: ${name}`); return i; };
    const c = Object.fromEntries(['replicate', 'dtype', 'fanout', 'n', 'regime', 'strategy', 'rep', 'calls', 'ns_per_call', 'minflt_per_call',
      'utime_ns_per_call', 'stime_ns_per_call', 'peak_live_bytes_interval', 'correct'].map(n => [n, col(n)]));
    for (const line of lines) {
      const p = line.split(',');
      const series = SERIES[p[c.strategy]];
      const value = (name: string) => { const v = Number(p[c[name]]); if (!Number.isFinite(v) || v < 0) throw new Error(`Amostra inválida: ${name}`); return v; };
      if (p.length !== names.length || !series) throw new Error('Linha bruta incompatível');
      if (p[c.correct] !== '1') throw new Error('Amostra reprovada no oráculo');
      const key = cellKey(p[c.dtype], value('fanout'), value('n'), p[c.regime]);
      let group = groups.get(key);
      if (!group) groups.set(key, group = { M: [], R: [], T: [] });
      group[series].push({ replicate: value('replicate'), rep: value('rep'), ns: value('ns_per_call'), faults: value('minflt_per_call'),
        cpu: value('utime_ns_per_call') + value('stime_ns_per_call'), peak: value('peak_live_bytes_interval') / value('calls') });
      samples++;
    }
  }
  const cells: SampleSet['cells'] = {};
  const mean = (rows: Row[], pick: (r: Row) => number) => Math.round(rows.reduce((s, r) => s + pick(r), 0) / rows.length * 100) / 100;
  for (const [key, group] of groups) {
    for (const rows of Object.values(group)) {
      if (rows.length !== perSeries) throw new Error(`Célula incompleta: ${key}`);
      rows.sort((a, b) => a.replicate - b.replicate || a.rep - b.rep);
    }
    const both = (pick: (r: Row) => number) => ({ M: mean(group.M, pick), R: mean(group.R, pick) });
    cells[key] = {
      ns: { M: group.M.map(r => r.ns), R: group.R.map(r => r.ns), T: group.T.map(r => r.ns) },
      faults: both(r => r.faults), cpuNs: both(r => r.cpu), peakBytes: both(r => r.peak),
    };
  }
  return { samples, correct: samples, cells };
}
