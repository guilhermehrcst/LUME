import gccCells from '../../../docs/experiments/e2-results/gcc_main/derived/cells.csv?raw';
import clangCells from '../../../docs/experiments/e2-results/clang_main/derived/cells.csv?raw';
import gccSummary from '../../../docs/experiments/e2-results/gcc_main/derived/summary.json';
import clangSummary from '../../../docs/experiments/e2-results/clang_main/derived/summary.json';
import gccMeta from '../../../docs/experiments/e2-results/gcc_main/run_meta.txt?raw';
import clangMeta from '../../../docs/experiments/e2-results/clang_main/run_meta.txt?raw';
import gccDone from '../../../docs/experiments/e2-results/gcc_main/DONE?raw';
import clangDone from '../../../docs/experiments/e2-results/clang_main/DONE?raw';
import gcc1 from '../../../experiments/002-columnar-encodings/results/gcc_rows1000000_seed42_run1.txt?raw';
import gcc2 from '../../../experiments/002-columnar-encodings/results/gcc_rows1000000_seed42_run2.txt?raw';
import clang1 from '../../../experiments/002-columnar-encodings/results/clang_rows1000000_seed42_run1.txt?raw';
import clang2 from '../../../experiments/002-columnar-encodings/results/clang_rows1000000_seed42_run2.txt?raw';
import gccSmall from '../../../experiments/002-columnar-encodings/results/gcc_rows200000_seed7_run1.txt?raw';
import gccLarge from '../../../experiments/002-columnar-encodings/results/gcc_rows3000000_seed11_run1.txt?raw';
import { parseCells, type Compiler, type Cell } from '../evidence';
import { parseRun002, parseRunWindow, type Run002, type RunWindow } from '../records';

export const DIR_002 = 'experiments/002-columnar-encodings/results/';
export const REPORT_002 = 'experiments/002-columnar-encodings/README.md';
export const REPORT_E2 = 'docs/experiments/e2-report.md';

const RUN_FILES = [
  ['gcc-1', 'GCC · 1M · seed 42 · execução 1', 'gcc_rows1000000_seed42_run1.txt', gcc1],
  ['gcc-2', 'GCC · 1M · seed 42 · execução 2', 'gcc_rows1000000_seed42_run2.txt', gcc2],
  ['clang-1', 'Clang · 1M · seed 42 · execução 1', 'clang_rows1000000_seed42_run1.txt', clang1],
  ['clang-2', 'Clang · 1M · seed 42 · execução 2', 'clang_rows1000000_seed42_run2.txt', clang2],
  ['gcc-200k', 'GCC · 200k · seed 7', 'gcc_rows200000_seed7_run1.txt', gccSmall],
  ['gcc-3m', 'GCC · 3M · seed 11', 'gcc_rows3000000_seed11_run1.txt', gccLarge],
] as const;

export type NamedRun = Run002 & { id: string; label: string; file: string };
type Gates = { opportunity_rate: number; S3_p95: number; stable_flips: number; gate_A: boolean; gate_B: boolean; gate_C: boolean };
type Summary = { cells: number; samples: number; incorrect_samples: number; gates: { 'all cells': Gates } };
export type E2Run = { cells: Cell[]; window: RunWindow; gates: Gates; samples: number };

function load() {
  const runs: NamedRun[] = RUN_FILES.map(([id, label, file, raw]) => ({ id, label, file, ...parseRun002(raw) }));
  const e2One = (csv: string, meta: string, done: string, summary: Summary): E2Run => {
    const cells = parseCells(csv);
    if (cells.length !== 324 || summary.cells !== 324 || summary.incorrect_samples !== 0) throw new Error('Matriz E2 incompleta');
    return { cells, window: parseRunWindow(meta, done), gates: summary.gates['all cells'], samples: summary.samples };
  };
  const e2: Record<Compiler, E2Run> = {
    gcc: e2One(gccCells, gccMeta, gccDone, gccSummary),
    clang: e2One(clangCells, clangMeta, clangDone, clangSummary),
  };
  return { runs, e2 };
}

export const loaded: { data: ReturnType<typeof load> | null; error: string | null } = (() => {
  try { return { data: load(), error: null }; }
  catch (e) { return { data: null, error: e instanceof Error ? e.message : 'Falha na validação' }; }
})();

export type ExperimentId = '002' | 'E2';
export const STUDIES = [
  { id: '002', title: 'Codificação colunar de um log de eventos', state: 'Hipótese não sustentada', instrumented: true, path: REPORT_002 },
  { id: 'E2', title: 'Materializar ou recalcular', state: 'Restrito a uma máquina virtual', instrumented: true, path: REPORT_E2 },
  { id: 'E2-R1', title: 'Replicação física do E2', state: 'Sem dados físicos', instrumented: false, path: 'docs/experiments/e2-r1-cross-machine-replication.md' },
  { id: 'E1', title: 'O planejamento de execução é necessário?', state: 'Hipótese não sustentada', instrumented: false, path: 'docs/experiments/e1-report.md' },
  { id: '001', title: 'Inteiros de largura fixa', state: 'Linha de base', instrumented: false, path: 'experiments/001-data-types/README.md' },
  { id: 'M7', title: 'Fusão de intermediários de uso único', state: 'Relatório experimental', instrumented: false, path: 'docs/m7-single-use-intermediate-fusion.md' },
] as const;

export type Severity = 'info' | 'aviso' | 'falha';
export type EventRecord = { time: string | null; category: 'Execução' | 'Ambiente' | 'Validação' | 'Resultado'; message: string; severity: Severity };

export const clock = (iso: string) => iso.slice(11, 19);
export const fmt = (n: number, d = 2) => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: d }).format(n);
export const fixed = (n: number, d: number) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
export const compilerName = (run: NamedRun) => run.compiler.includes('Clang') ? run.compiler : `GCC ${run.compiler}`;
export const compact = (n: number) => n >= 1048576 ? `${fmt(n / 1048576, 1)} Mi` : n >= 1024 ? `${fmt(n / 1024, 1)} Ki` : fmt(n, 0);
export const duration = (ns: number) => ns >= 1e6 ? `${fmt(ns / 1e6, 2)} ms` : ns >= 1e3 ? `${fmt(ns / 1e3, 2)} µs` : `${fmt(ns, ns < 10 ? 3 : 1)} ns`;

// Events are read out of the recorded files. Where a file has no timestamp the
// event has none: order is the order the program wrote its lines.
export function events002(run: NamedRun): EventRecord[] {
  const at = (category: EventRecord['category'], message: string, severity: Severity = 'info'): EventRecord => ({ time: null, category, message, severity });
  return [
    at('Ambiente', `${compilerName(run)}, ${run.buildConfig}, ${run.cpu}`),
    ...(run.commit.endsWith('-dirty') ? [at('Ambiente', `Árvore de trabalho com alterações no commit ${run.commit}`, 'aviso')] : []),
    at('Execução', `Carga sintética gerada em ${fmt(run.generateMs, 1)} ms: ${fmt(run.rows, 0)} linhas, seed ${run.seed}`),
    at('Execução', `Layouts construídos: B1 ${fmt(run.buildMs.B1, 1)} ms, B2 ${fmt(run.buildMs.B2, 1)} ms, E1 ${fmt(run.buildMs.E1, 1)} ms`),
    at('Validação', 'Gate de correção: todos os layouts devolvem os mesmos resultados (exact)'),
    at('Resultado', `T1 memória: ${fmt(run.t1.observed, 3)}× de B1, limite ${fmt(run.t1.threshold)}×`, run.t1.pass ? 'info' : 'falha'),
    at('Resultado', `T2 pior varredura: ${fmt(run.t2.observed, 3)}× de B1, limite ${fmt(run.t2.threshold)}×`, run.t2.pass ? 'info' : 'falha'),
  ];
}

export function eventsE2(run: E2Run): EventRecord[] {
  const { window: w, gates: g } = run;
  const at = (time: string | null, category: EventRecord['category'], message: string, severity: Severity = 'info'): EventRecord => ({ time, category, message, severity });
  return [
    at(w.start, 'Execução', `Início da matriz no commit ${w.commit.slice(0, 8)}`),
    at(w.start, 'Ambiente', `Swap configurado: ${w.swapTotalKb} kB`),
    at(w.end, 'Execução', 'Fim da matriz (marcador DONE)'),
    at(null, 'Validação', `${fmt(run.samples, 0)} amostras conferidas contra o oráculo independente`),
    at(null, 'Resultado', `Gate A, oportunidades: ${fmt(g.opportunity_rate * 100, 1)}% das células, mínimo 20%`, g.gate_A ? 'info' : 'aviso'),
    at(null, 'Resultado', `Gate B, p95 do arrependimento: ${fmt(g.S3_p95, 3)}, mínimo 1,15`, g.gate_B ? 'info' : 'aviso'),
    at(null, 'Resultado', `Gate C, trocas estáveis de vencedor: ${g.stable_flips} pares`, g.gate_C ? 'info' : 'aviso'),
    at(null, 'Validação', 'Replicação física (E2-R1) ainda sem dados', 'aviso'),
  ];
}
