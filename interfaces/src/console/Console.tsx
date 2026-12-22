import { useEffect, useMemo, useState } from 'react';
import { ModuleIcon, type ModuleIconName } from '../icons/ModuleIcon';
import { sourceUrl, cellPath, SNAPSHOT, type Compiler, type Cell } from '../evidence';
import { cellKey, LAYOUTS, QUERIES, type SampleSet, type Layout, type Query } from '../records';
import { loaded, STUDIES, fixed, compilerName, DIR_002, REPORT_002, REPORT_E2, events002, eventsE2, clock, fmt, compact, duration,
  type ExperimentId, type NamedRun, type E2Run, type EventRecord, type Severity } from './model';
import { LineChart, Bars, LimitPlot, Histogram, RunOrder } from './charts';
import './console.css';

const C = { B1: '#8b9095', B2: '#00a888', E1: '#338ced', M: '#338ced', R: '#e76624', T: '#8b9095' };
const QUERY_NAME: Record<Query, string> = { S1: 'S1 · filtro e contagem', S2: 'S2 · filtro e soma', S3: 'S3 · max(occurred_at)', P1: 'P1 · busca de uma linha' };
const NS = [64, 1024, 4096, 16384, 65536, 262144, 1048576, 4194304, 16777216];
const KS = [1, 2, 3, 4, 6, 8];
const REGIMES = [['arena_warm', 'Arena aquecida'], ['arena_cold', 'Arena fria'], ['glibc_default_fresh', 'glibc padrão']];

const VIEWS = [
  ['overview', 'Visão geral', 'overview'], ['experiments', 'Experimentos', 'experiments'], ['datasets', 'Dados', 'memory'],
  ['telemetry', 'Telemetria', 'thermal'], ['results', 'Resultados', 'compute'], ['docs', 'Documentação', 'docs'], ['settings', 'Ajustes', 'settings'],
] as const satisfies readonly (readonly [string, string, ModuleIconName | 'docs' | 'settings'])[];
type View = typeof VIEWS[number][0];

// Links published before the redesign keep opening the equivalent view.
const OLD_HASHES: Record<string, [View, ExperimentId?]> = {
  compute: ['overview', 'E2'], memory: ['overview', '002'], energy: ['telemetry'], water: ['telemetry'], thermal: ['telemetry'], hardware: ['experiments'],
};
function readHash(): [View, ExperimentId?] {
  const value = location.hash.slice(1);
  return VIEWS.some(v => v[0] === value) ? [value as View] : OLD_HASHES[value] ?? ['overview'];
}

type Settings = { log: boolean; tables: boolean };
function readSettings(): Settings {
  try { const s = JSON.parse(localStorage.getItem('lume.console') ?? '{}'); return { log: s.log !== false, tables: s.tables === true }; }
  catch { return { log: true, tables: false }; }
}

type Selection = { compiler: Compiler; dtype: Cell['dtype']; k: number; regime: string; n: number };

function Icon({ name }: { name: ModuleIconName | 'docs' | 'settings' }) {
  if (name === 'docs') return <svg className="rail-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7" /></svg>;
  if (name === 'settings') return <svg className="rail-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>;
  return <ModuleIcon name={name} />;
}
function Panel({ title, note, children, wide }: { title: string; note?: string; children: React.ReactNode; wide?: boolean }) {
  return <section className={'panel' + (wide ? ' wide' : '')}><header><h2>{title}</h2>{note && <p>{note}</p>}</header>{children}</section>;
}
const Source = ({ path, children }: { path: string; children: React.ReactNode }) => <a href={sourceUrl(path)} target="_blank" rel="noreferrer">{children}</a>;
type Kind = 'medido' | 'calculado' | 'não se aplica';
function Readout({ label, value, unit, kind, detail, tone }: { label: string; value: string; unit?: string; kind: Kind; detail: string; tone?: 'good' | 'bad' }) {
  return <div className="readout-cell"><dt>{label}</dt><dd className={tone}>{value}{unit && <small>{unit}</small>}</dd><p>{detail}</p><span className="kind">{kind}</span></div>;
}

/* ---------------- experiment 002 ---------------- */

function Overview002({ run, runs, setRun }: { run: NamedRun; runs: NamedRun[]; setRun: (id: string) => void }) {
  const worst = Math.max(run.ratioB1.S1, run.ratioB1.S2, run.ratioB1.S3);
  return <>
    <dl className="readouts">
      <Readout label="Redução de dados" value={fmt((1 - run.bytes.E1 / run.bytes.B1) * 100, 1)} unit="%" kind="calculado" detail={`E1 ${fmt(run.perRow.E1, 2)} contra B1 ${fmt(run.perRow.B1, 2)} B/linha`} tone="good" />
      <Readout label="Pior varredura" value={fixed(worst, 2)} unit="× B1" kind="medido" detail={`limite do estudo ${fmt(run.t2.threshold)}×`} tone={run.t2.pass ? 'good' : 'bad'} />
      <Readout label="Memória E1" value={fmt(run.bytes.E1 / 1e6, 2)} unit="MB" kind="calculado" detail="bytes dos buffers, não RSS" />
      <Readout label="Vazão em S3" value={fmt(1000 / run.time.S3.E1.median, 0)} unit="M linhas/s" kind="calculado" detail={`B1: ${fmt(1000 / run.time.S3.B1.median, 0)} M linhas/s`} />
      <Readout label="Integridade" value={run.correctness} kind="medido" detail="três layouts, mesmos resultados" tone="good" />
    </dl>
    <div className="panels">
      <Panel wide title="Transformação dos dados" note={`B/linha por coluna. ${fmt(run.rows, 0)} linhas sintéticas. A largura de cada barra usa a mesma escala.`}>
        <ol className="flow"><li>Gerador<b>{fmt(run.generateMs, 0)} ms</b></li><li>Codificação E1<b>{fmt(run.buildMs.E1, 0)} ms</b></li><li>Consultas<b>{run.rounds} rodadas</b></li><li>Conferência<b>{run.correctness}</b></li></ol>
        <table className="ledger">
          <thead><tr><th>Coluna</th><th>Original B1</th><th>Codificado E1</th></tr></thead>
          <tbody>{run.columns.map(c => {
            const top = Math.max(...run.columns.flatMap(x => [x.perRow.B1, x.perRow.E1]));
            return <tr key={c.name}><th scope="row">{c.name}</th>{(['B1', 'E1'] as const).map(l => <td key={l}><span className="track"><i style={{ width: `${c.perRow[l] / top * 100}%`, background: C[l] }} /></span><span className="num">{fmt(c.perRow[l], 3)}</span></td>)}</tr>;
          })}</tbody>
          <tfoot><tr><th scope="row">Total</th><td className="num">{fmt(run.perRow.B1, 3)} B/linha</td><td className="num">{fmt(run.perRow.E1, 3)} B/linha</td></tr></tfoot>
        </table>
      </Panel>
      <Panel title="Ocupação por layout" note="bytes por linha, calculado">
        <Bars title="Bytes por linha" bars={LAYOUTS.map(l => ({ id: l, label: l, color: C[l], value: run.perRow[l], text: `${fmt(run.perRow[l], 2)} B` }))} />
        <p className="legend-note">B1 colunar tipado (original) · B2 com dicionários · E1 dicionário, bits empacotados e deltas</p>
      </Panel>
      {QUERIES.map(q => <Panel key={q} title={QUERY_NAME[q]} note={`${q === 'P1' ? 'ns por busca' : 'ns por linha'}, mediana e faixa mínimo–máximo, medido`}>
        <Bars title={QUERY_NAME[q]} bars={LAYOUTS.map((l: Layout) => { const t = run.time[q][l]; return { id: l, label: l, color: C[l], value: t.median, min: t.min, max: t.max, text: duration(t.median) }; })} />
        <p className="legend-note">E1 / B1: <b>{fmt(run.ratioB1[q], 3)}×</b></p>
      </Panel>)}
      <Panel wide title="Entre execuções: pior varredura de E1 sobre B1" note="Limite T2 marcado em 1,25×. Clique para carregar a execução.">
        <LimitPlot limit={run.t2.threshold} max={5} rows={runs.map(r => ({ id: r.id, label: r.label, value: r.t2.observed, selected: r.id === run.id, onSelect: () => setRun(r.id) }))} />
      </Panel>
      <Panel wide title="Entre execuções: memória de E1 sobre B1" note="Limite T1 marcado em 0,50×.">
        <LimitPlot limit={run.t1.threshold} max={1} rows={runs.map(r => ({ id: r.id, label: r.label, value: r.t1.observed, selected: r.id === run.id, onSelect: () => setRun(r.id) }))} />
      </Panel>
    </div>
  </>;
}

/* ---------------- experiment E2 ---------------- */

function seriesFor(cells: Cell[], sel: Selection) {
  return cells.filter(c => c.dtype === sel.dtype && c.k === sel.k && c.regime === sel.regime).sort((a, b) => a.n - b.n);
}

function useSamples(compiler: Compiler) {
  const [state, setState] = useState<{ compiler: Compiler; set?: SampleSet; error?: string }>({ compiler });
  useEffect(() => {
    let live = true;
    (compiler === 'gcc' ? import('virtual:e2-samples/gcc') : import('virtual:e2-samples/clang'))
      .then(m => live && setState({ compiler, set: m.default }), () => live && setState({ compiler, error: 'Falha ao carregar as amostras brutas' }));
    return () => { live = false; };
  }, [compiler]);
  return state.compiler === compiler ? state : { compiler };
}

function CellControls({ sel, set }: { sel: Selection; set: (s: Partial<Selection>) => void }) {
  return <div className="cell-controls">
    <label>Tipo<select value={sel.dtype} onChange={e => set({ dtype: e.target.value as Cell['dtype'] })}><option>f32</option><option>i32</option></select></label>
    <label>Fan-out k<select value={sel.k} onChange={e => set({ k: +e.target.value })}>{KS.map(k => <option key={k}>{k}</option>)}</select></label>
    <label>Regime de memória<select value={sel.regime} onChange={e => set({ regime: e.target.value })}>{REGIMES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
    <label>N<select value={sel.n} onChange={e => set({ n: +e.target.value })}>{NS.map(n => <option key={n} value={n}>{compact(n)}</option>)}</select></label>
  </div>;
}

function Overview2({ run, sel, set, settings }: { run: E2Run; sel: Selection; set: (s: Partial<Selection>) => void; settings: Settings }) {
  const cells = seriesFor(run.cells, sel);
  const cursor = Math.max(0, cells.findIndex(c => c.n === sel.n));
  const cell = cells[cursor];
  const samples = useSamples(sel.compiler);
  const raw = samples.set?.cells[cellKey(sel.dtype, sel.k, sel.n, sel.regime)];
  const move = (i: number) => set({ n: cells[i].n });
  const strategy = [{ id: 'M', label: 'Materializar', color: C.M }, { id: 'R', label: 'Recalcular', color: C.R }] as const;
  return <>
    <CellControls sel={sel} set={set} />
    <dl className="readouts">
      <Readout label="Materializar" value={duration(cell.m)} kind="medido" detail="mediana de 45 amostras" />
      <Readout label="Recalcular" value={duration(cell.r)} kind="medido" detail="mediana de 45 amostras" />
      <Readout label="Razão M / R" value={fmt(cell.m / cell.r, 3)} unit="×" kind="calculado" detail={cell.decisive ? `decisivo: ${cell.decisive === 'M' ? 'materializar' : 'recalcular'}` : 'sem vencedor decisivo'} />
      <Readout label="Vazão do melhor" value={fmt(cell.n * cell.k / Math.min(cell.m, cell.r) * 1000, 0)} unit="M elem/s" kind="calculado" detail={`${compact(cell.n)} elementos × ${cell.k} ${cell.k > 1 ? 'saídas' : 'saída'}`} />
      <Readout label="Integridade" value={samples.set ? fixed(samples.set.correct / samples.set.samples * 100, 0) : '…'} unit="%" kind="medido" detail={`${fmt(run.samples, 0)} amostras iguais ao oráculo`} tone="good" />
    </dl>
    <div className="panels">
      <Panel wide title="Tempo por chamada conforme N" note="Arraste sobre o gráfico ou use as setas. Os dois gráficos compartilham o cursor.">
        <LineChart label="Tempo mediano por estratégia" x={cells.map(c => c.n)} cursor={cursor} onCursor={move} log={settings.log} unit="tempo por chamada" format={duration}
          lines={[{ ...strategy[0], values: cells.map(c => c.m) }, { ...strategy[1], values: cells.map(c => c.r), dash: true }]} />
        <LineChart label="Razão entre materializar e recalcular" x={cells.map(c => c.n)} cursor={cursor} onCursor={move} log={false} height={130} reference={1} unit="M / R (acima de 1, recalcular é mais rápido)" format={v => fmt(v, 2)}
          lines={[{ id: 'ratio', label: 'M / R', color: '#e6e7e8', values: cells.map(c => c.m / c.r) }]} />
        {settings.tables && <table className="data"><thead><tr><th>N</th><th>M (ns)</th><th>R (ns)</th><th>Decisivo</th></tr></thead><tbody>{cells.map(c => <tr key={c.n} className={c.n === sel.n ? 'on' : ''}><td><button type="button" onClick={() => set({ n: c.n })}>{compact(c.n)}</button></td><td>{fmt(c.m, 1)}</td><td>{fmt(c.r, 1)}</td><td>{c.decisive || 'não'}</td></tr>)}</tbody></table>}
      </Panel>
      <Panel title="Distribuição dos tempos" note={`N ${compact(sel.n)}, 45 amostras por estratégia, medido`}>
        {samples.error ? <p role="alert" className="empty">{samples.error}</p> : raw ? <Histogram series={[{ ...strategy[0], values: raw.ns.M }, { ...strategy[1], values: raw.ns.R }, { id: 'T', label: 'M repetido (ruído)', color: C.T, values: raw.ns.T }]} /> : <p className="empty">Carregando amostras…</p>}
      </Panel>
      <Panel title="Ordem de execução" note="Deriva e outliers ao longo das três réplicas">
        {raw ? <RunOrder series={[{ ...strategy[0], values: raw.ns.M }, { ...strategy[1], values: raw.ns.R }]} /> : <p className="empty">Carregando amostras…</p>}
      </Panel>
      <Panel wide title="Fluxo de cada estratégia" note="D = A + B alimenta k consumidores. Bytes por elemento pelo modelo de carga, não tráfego de memória medido.">
        <div className="plans">
          <p><b style={{ color: C.M }}>Materializar</b><span>A + B → D</span><span>D + Cⱼ → Rⱼ, {sel.k} {sel.k > 1 ? 'vezes' : 'vez'}</span><em>{12 + 12 * sel.k} B/elemento</em></p>
          <p><b style={{ color: C.R }}>Recalcular</b><span>D não é armazenado</span><span>(A + B) + Cⱼ → Rⱼ, {sel.k} {sel.k > 1 ? 'vezes' : 'vez'}</span><em>{16 * sel.k} B/elemento</em></p>
        </div>
        {raw && <p className="legend-note">Pico de bytes de resultado: M {fmt(raw.peakBytes.M, 0)} · R {fmt(raw.peakBytes.R, 0)} (medido pelo gancho de alocação)</p>}
      </Panel>
    </div>
  </>;
}

/* ---------------- shared views ---------------- */

function Experiments({ experiment, choose }: { experiment: ExperimentId; choose: (id: ExperimentId) => void }) {
  const [search, setSearch] = useState('');
  const rows = STUDIES.filter(s => `${s.id} ${s.title} ${s.state}`.toLowerCase().includes(search.toLowerCase()));
  return <div className="panels">
    <Panel wide title="Estudos do repositório">
      <label className="search">Buscar estudo<input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="E2, memória, fusão" /></label>
      <table className="data"><thead><tr><th>Id</th><th>Estudo</th><th>Situação</th><th>Registro</th></tr></thead><tbody>
        {rows.map(s => <tr key={s.id} className={s.id === experiment ? 'on' : ''}><td>{s.id}</td><td>{s.title}</td><td>{s.state}</td>
          <td>{s.instrumented ? <button type="button" onClick={() => choose(s.id as ExperimentId)}>Abrir no console</button> : <Source path={s.path}>Ler relatório</Source>}</td></tr>)}
      </tbody></table>
      {!rows.length && <p className="empty">Nenhum estudo com esse termo. Limpe a busca para ver todos.</p>}
    </Panel>
    <Panel title="Máquina do E2" note="registrada em 2026-10-06, não é a máquina atual"><dl className="kv"><dt>CPU</dt><dd>Intel Xeon @ 2,10 GHz, KVM</dd><dt>Sistema</dt><dd>Linux 6.18.44, glibc 2.39</dd><dt>Memória</dt><dd>16 GiB, sem swap</dd><dt>PMU</dt><dd>indisponível</dd></dl></Panel>
    <Panel title="Máquina do 002"><dl className="kv"><dt>CPU</dt><dd>Intel Xeon @ 2,10 GHz, 2 vCPUs virtuais</dd><dt>Memória</dt><dd>8 GB</dd><dt>Compiladores</dt><dd>GCC 13.3.0, Clang 18.1.3</dd></dl></Panel>
  </div>;
}

function Datasets({ run, runs }: { run: NamedRun; runs: NamedRun[] }) {
  return <div className="panels">
    <Panel wide title="Arquivos que alimentam o console" note="Lidos no build. Nenhum valor é digitado na interface.">
      <table className="data"><thead><tr><th>Conjunto</th><th>Volume</th><th>Origem</th></tr></thead><tbody>
        {runs.map(r => <tr key={r.id}><td>002 · {r.label}</td><td>{fmt(r.rows, 0)} linhas</td><td><Source path={DIR_002 + r.file}>{r.file}</Source></td></tr>)}
        {(['gcc', 'clang'] as const).map(c => <tr key={c}><td>E2 · células {c.toUpperCase()}</td><td>324 células</td><td><Source path={cellPath(c)}>derived/cells.csv</Source></td></tr>)}
        {(['gcc', 'clang'] as const).map(c => <tr key={c + 'raw'}><td>E2 · amostras {c.toUpperCase()}</td><td>43.740 amostras</td><td><Source path={`docs/experiments/e2-results/${c}_main`}>raw_r*.csv</Source></td></tr>)}
      </tbody></table>
    </Panel>
    <Panel wide title="Esquema da carga do 002" note="Sintética e determinística, calibrada por estatísticas agregadas de um log pequeno. Colunas sorteadas de forma independente.">
      <p className="columns">{run.columns.map(c => <code key={c.name}>{c.name}</code>)}</p>
      <p className="legend-note"><Source path={REPORT_002}>Método, layouts e limitações</Source></p>
    </Panel>
  </div>;
}

function Telemetry({ experiment, sel, set }: { experiment: ExperimentId; sel: Selection; set: (s: Partial<Selection>) => void }) {
  const samples = useSamples(sel.compiler);
  const cells = NS.map(n => samples.set?.cells[cellKey(sel.dtype, sel.k, n, sel.regime)]);
  const cursor = NS.indexOf(sel.n);
  return <div className="panels">
    <Panel wide title="Sem telemetria ao vivo"><p className="empty">O console não está conectado a máquinas nem a sensores. Abaixo há apenas contadores gravados durante as execuções do E2.</p></Panel>
    {experiment === '002' && <Panel wide title="O 002 não gravou contadores"><p className="empty">Os registros do 002 têm tempos e bytes, sem page faults nem tempo de CPU. Selecione o E2 no topo.</p></Panel>}
    {experiment === 'E2' && <Panel wide title="Page faults por chamada" note="contador getrusage, média das 45 amostras, medido. Zero significa que nenhuma página nova foi tocada na chamada; o regime de memória muda esse número.">
      <CellControls sel={sel} set={set} />
      {cells.every(Boolean) ? <>
        <LineChart label="Page faults por chamada" x={NS} cursor={cursor} onCursor={i => set({ n: NS[i] })} log={false} unit="faults por chamada" format={v => fmt(v, 1)}
          lines={[{ id: 'M', label: 'Materializar', color: C.M, values: cells.map(c => c!.faults.M) }, { id: 'R', label: 'Recalcular', color: C.R, dash: true, values: cells.map(c => c!.faults.R) }]} />
        <LineChart label="Tempo de CPU por chamada" x={NS} cursor={cursor} onCursor={i => set({ n: NS[i] })} log unit="tempo de CPU (usuário e sistema, resolução grosseira)" format={duration}
          lines={[{ id: 'M', label: 'Materializar', color: C.M, values: cells.map(c => Math.max(1, c!.cpuNs.M)) }, { id: 'R', label: 'Recalcular', color: C.R, dash: true, values: cells.map(c => Math.max(1, c!.cpuNs.R)) }]} />
      </> : <p className="empty">{samples.error ?? 'Carregando contadores…'}</p>}
    </Panel>}
    {[['Energia', 'J, W, J por operação', 'Falta medir um domínio de energia em máquina física, com incerteza.'], ['Água', 'L, L/kWh', 'Falta medir o consumo de um local e sua refrigeração.'], ['Temperatura', '°C', 'Falta identificar sensor, posição e condições.']].map(([name, unit, why]) =>
      <Panel key={name} title={name} note={unit}><p className="empty"><b>Sem medição.</b> {why}</p></Panel>)}
  </div>;
}

function Results({ runs, e2, experiment }: { runs: NamedRun[]; e2: Record<Compiler, E2Run>; experiment: ExperimentId }) {
  if (experiment === '002') return <div className="panels"><Panel wide title="Razão E1 / B1 em cada execução" note="Abaixo de 1, E1 usa menos bytes ou menos tempo que B1.">
    <table className="data"><thead><tr><th>Execução</th><th>Bytes</th><th>S1</th><th>S2</th><th>S3</th><th>P1</th><th>T1</th><th>T2</th></tr></thead><tbody>
      {runs.map(r => <tr key={r.id}><td><Source path={DIR_002 + r.file}>{r.label}</Source></td><td>{fmt(r.ratioB1.bytes, 3)}</td>{QUERIES.map(q => <td key={q}>{fmt(r.ratioB1[q], 3)}</td>)}<td className="good">✓ passou</td><td className="bad">✕ falhou</td></tr>)}
    </tbody></table>
    <p className="legend-note">A hipótese exigia os dois limites. Só o de memória foi atingido. <Source path={REPORT_002}>Relatório</Source></p>
  </Panel></div>;
  return <div className="panels"><Panel wide title="Gates pré-registrados do E2" note="Sobrevive se pelo menos um gate valer. Valores de derived/summary.json.">
    <table className="data"><thead><tr><th>Critério</th><th>Limite</th><th>GCC</th><th>Clang</th></tr></thead><tbody>
      <tr><td>A · células com oportunidade</td><td>≥ 20%</td>{(['gcc', 'clang'] as const).map(c => <td key={c} className="bad">{fmt(e2[c].gates.opportunity_rate * 100, 1)}% ✕</td>)}</tr>
      <tr><td>B · p95 da melhor regra estática</td><td>≥ 1,15</td>{(['gcc', 'clang'] as const).map(c => <td key={c} className="bad">{fmt(e2[c].gates.S3_p95, 3)} ✕</td>)}</tr>
      <tr><td>C · trocas estáveis de vencedor</td><td>≥ 1</td>{(['gcc', 'clang'] as const).map(c => <td key={c} className="good">{e2[c].gates.stable_flips} ✓</td>)}</tr>
    </tbody></table>
    <p className="legend-note">Uma máquina virtual e só adições. A auditoria posterior reduz o gate C a 7 (GCC) e 10 (Clang) fronteiras adjacentes. <Source path={REPORT_E2}>Relatório</Source> · <Source path="docs/experiments/e2-audit.md">Auditoria</Source></p>
  </Panel></div>;
}

const DOCS = [
  ['README.md', 'Visão geral do projeto'], ['docs/research.md', 'Pergunta, hipóteses e critérios de falsificação'], ['docs/benchmark-methodology.md', 'Regras de medição'],
  ['docs/m0-core-ir.md', 'Representação intermediária e verificador'], [REPORT_002, 'Experimento 002'], [REPORT_E2, 'Relatório E2'],
  ['docs/experiments/e2-r1-cross-machine-replication.md', 'Protocolo de replicação física'],
];
function Docs() {
  return <div className="panels"><Panel wide title="Documentos" note={`Revisão ${SNAPSHOT.slice(0, 8)}, em inglês`}><ul className="docs">{DOCS.map(([path, title]) => <li key={path}><Source path={path}>{title}</Source><code>{path}</code></li>)}</ul></Panel></div>;
}

function SettingsView({ settings, update }: { settings: Settings; update: (s: Settings) => void }) {
  return <div className="panels"><Panel title="Exibição" note="Salvo neste navegador">
    <label className="check"><input type="checkbox" checked={settings.log} onChange={e => update({ ...settings, log: e.target.checked })} />Escala logarítmica no tempo por chamada</label>
    <label className="check"><input type="checkbox" checked={settings.tables} onChange={e => update({ ...settings, tables: e.target.checked })} />Mostrar a tabela junto do gráfico do E2</label>
  </Panel><Panel title="Como ler os rótulos"><dl className="kv"><dt>medido</dt><dd>cronômetro, contador ou gate de correção</dd><dt>calculado</dt><dd>derivado de medidas ou de contagem de bytes</dd><dt>estimado</dt><dd>nenhum valor do console é estimado ou simulado</dd></dl></Panel></div>;
}

function EventLog({ events }: { events: EventRecord[] }) {
  const [query, setQuery] = useState('');
  const [severity, setSeverity] = useState<'todas' | Severity>('todas');
  const shown = events.filter(e => (severity === 'todas' || e.severity === severity) && `${e.category} ${e.message}`.toLowerCase().includes(query.toLowerCase()));
  return <section className="events" aria-labelledby="events-title">
    <header><h2 id="events-title">Registro de eventos</h2><span className="num">{shown.length}/{events.length}</span></header>
    <div className="event-filters">
      <input type="search" aria-label="Buscar eventos" placeholder="Buscar" value={query} onChange={e => setQuery(e.target.value)} />
      <select aria-label="Severidade" value={severity} onChange={e => setSeverity(e.target.value as Severity | 'todas')}><option value="todas">Todas</option><option value="info">Info</option><option value="aviso">Aviso</option><option value="falha">Falha</option></select>
    </div>
    <table><thead><tr><th>Hora UTC</th><th>Categoria</th><th>Evento</th></tr></thead><tbody>
      {shown.map((e, i) => <tr key={i} className={e.severity}><td className="num">{e.time ? clock(e.time) : '—'}</td><td>{e.category}</td><td><span className="sev">{e.severity === 'info' ? '·' : e.severity === 'aviso' ? '▲' : '✕'}<span className="sr"> {e.severity}: </span></span>{e.message}</td></tr>)}
    </tbody></table>
    {!shown.length && <p className="empty">Nenhum evento com esse filtro.</p>}
  </section>;
}

function Timeline({ experiment, run, e2 }: { experiment: ExperimentId; run: NamedRun; e2: Record<Compiler, E2Run> }) {
  if (experiment === 'E2') {
    const windows = (['gcc', 'clang'] as const).map(c => ({ c, ...e2[c].window }));
    const from = Math.min(...windows.map(w => Date.parse(w.start))), to = Math.max(...windows.map(w => Date.parse(w.end)));
    return <footer className="timeline" aria-label="Linha do tempo"><h2>Execução em 2026-10-06 (UTC)</h2><div className="lanes">
      {windows.map(w => <div className="lane" key={w.c}><span>{w.c.toUpperCase()}</span><span className="rail-line"><i style={{ left: `${(Date.parse(w.start) - from) / (to - from) * 100}%`, width: `${(Date.parse(w.end) - Date.parse(w.start)) / (to - from) * 100}%` }}><b>{clock(w.start)}</b><em>processamento e conferência, {Math.round((Date.parse(w.end) - Date.parse(w.start)) / 60000)} min</em><b>{clock(w.end)}</b></i></span></div>)}
    </div></footer>;
  }
  const stages: [string, number | null][] = [['Gerar', run.generateMs], ['Construir B1', run.buildMs.B1], ['Construir B2', run.buildMs.B2], ['Construir E1', run.buildMs.E1], ['Medir consultas', null], ['Conferir', null]];
  return <footer className="timeline" aria-label="Linha do tempo"><h2>Etapas da execução</h2><ol className="stages">
    {stages.map(([name, ms]) => <li key={name} className={ms === null ? 'untimed' : ''} style={{ flexGrow: ms === null ? 80 : ms }}><span>{name}</span><b>{ms === null ? 'duração não registrada' : `${fmt(ms, 0)} ms`}</b></li>)}
  </ol></footer>;
}

export default function Console() {
  const [[view, forced], setRoute] = useState(readHash);
  const [experiment, setExperiment] = useState<ExperimentId>(forced ?? '002');
  const [runId, setRunId] = useState('gcc-1');
  const [sel, setSel] = useState<Selection>({ compiler: 'gcc', dtype: 'f32', k: 1, regime: 'arena_warm', n: 1048576 });
  const [settings, setSettings] = useState(readSettings);
  const set = (part: Partial<Selection>) => setSel(s => ({ ...s, ...part }));
  useEffect(() => {
    document.body.classList.add('console-body');
    const onHash = () => { const next = readHash(); setRoute(next); if (next[1]) setExperiment(next[1]); };
    window.addEventListener('hashchange', onHash);
    return () => { document.body.classList.remove('console-body'); window.removeEventListener('hashchange', onHash); };
  }, []);
  const update = (s: Settings) => { setSettings(s); try { localStorage.setItem('lume.console', JSON.stringify(s)); } catch { /* storage unavailable: keep for this session */ } };
  const go = (v: View) => { location.hash = v; window.scrollTo(0, 0); };
  const data = loaded.data;
  const run = data?.runs.find(r => r.id === runId);
  const events = useMemo(() => !data || !run ? [] : experiment === '002' ? events002(run) : eventsE2(data.e2[sel.compiler]), [data, run, experiment, sel.compiler]);

  if (!data || !run) return <main className="ws-error" role="alert"><h1>Resultados indisponíveis</h1><p>Um arquivo de evidência não passou na validação: {loaded.error}. Nenhum número é exibido.</p></main>;
  const e2run = data.e2[sel.compiler];
  const choose = (id: ExperimentId) => { setExperiment(id); go('overview'); };
  const title = VIEWS.find(v => v[0] === view)![1];
  const perExperiment = view === 'overview' || view === 'results' || view === 'telemetry';

  return <div className="ws">
    <a className="skip" href="#ws-main" onClick={e => { e.preventDefault(); document.getElementById('ws-main')!.focus(); }}>Ir para os instrumentos</a>
    <nav className="rail" aria-label="Seções do console">
      {VIEWS.map(([id, name, icon]) => <button type="button" key={id} className={view === id ? 'on' : ''} aria-current={view === id ? 'page' : undefined} onClick={() => go(id)}><Icon name={icon} /><span>{name}</span></button>)}
    </nav>
    <header className="opbar">
      <a className="ws-brand" href={import.meta.env.BASE_URL} aria-label="Lume, início">lume</a>
      <label>Experimento<select value={experiment} onChange={e => setExperiment(e.target.value as ExperimentId)}><option value="002">002 · codificação colunar</option><option value="E2">E2 · materializar ou recalcular</option></select></label>
      {experiment === '002'
        ? <label>Execução<select value={runId} onChange={e => setRunId(e.target.value)}>{data.runs.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}</select></label>
        : <label>Compilador<select value={sel.compiler} onChange={e => set({ compiler: e.target.value as Compiler })}><option value="gcc">GCC 13.3</option><option value="clang">Clang 18.1</option></select></label>}
      <p className="env"><span>Ambiente</span>VM x86-64, Xeon 2,10 GHz</p>
      <p className="state"><span>Estado</span><i />Concluído, registro histórico</p>
    </header>
    <main id="ws-main" className="ws-main" tabIndex={-1}>
      <h1>{title}{perExperiment && <small>{STUDIES.find(s => s.id === experiment)!.title}</small>}</h1>
      {view === 'overview' && (experiment === '002' ? <Overview002 run={run} runs={data.runs} setRun={setRunId} /> : <Overview2 run={e2run} sel={sel} set={set} settings={settings} />)}
      {view === 'experiments' && <Experiments experiment={experiment} choose={choose} />}
      {view === 'datasets' && <Datasets run={run} runs={data.runs} />}
      {view === 'telemetry' && <Telemetry experiment={experiment} sel={sel} set={set} />}
      {view === 'results' && <Results runs={data.runs} e2={data.e2} experiment={experiment} />}
      {view === 'docs' && <Docs />}
      {view === 'settings' && <SettingsView settings={settings} update={update} />}
    </main>
    <aside className="side">
      <section className="execution" aria-labelledby="execution-title">
        <header><h2 id="execution-title">Execução</h2><span className="num">{experiment === '002' ? `002 · ${run.id}` : `E2 · ${sel.compiler}`}</span></header>
        <dl className="kv">{experiment === '002' ? <>
          <dt>Algoritmo</dt><dd>dicionário, bit packing, delta</dd><dt>Registros</dt><dd>{fmt(run.rows, 0)} linhas</dd><dt>Compilador</dt><dd>{compilerName(run)}</dd><dt>Build</dt><dd>{run.buildConfig}</dd>
          <dt>Seed</dt><dd>{run.seed}</dd><dt>Rodadas</dt><dd>{run.rounds}</dd><dt>Commit</dt><dd>{run.commit}</dd><dt>Estado</dt><dd>concluído, T1 passou, T2 falhou</dd>
        </> : <>
          <dt>Algoritmo</dt><dd>materializar × recalcular</dd><dt>Registros</dt><dd>{compact(sel.n)} elementos</dd><dt>Compilador</dt><dd>{sel.compiler === 'gcc' ? 'GCC 13.3' : 'Clang 18.1'}, -O3</dd>
          <dt>Parâmetros</dt><dd>{sel.dtype}, k={sel.k}, {sel.regime}</dd><dt>Rodadas</dt><dd>3 réplicas × 15</dd><dt>Seed</dt><dd>42</dd><dt>Commit</dt><dd>{e2run.window.commit.slice(0, 12)}</dd><dt>Estado</dt><dd>concluído, sobrevive só pelo gate C</dd>
        </>}</dl>
      </section>
      <EventLog events={events} />
    </aside>
    <Timeline experiment={experiment} run={run} e2={data.e2} />
  </div>;
}
