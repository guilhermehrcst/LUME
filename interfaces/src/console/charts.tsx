import { useEffect, useRef, useState } from 'react';
import { fmt, compact, duration } from './model';

// Charts are drawn in CSS pixels at the measured width, so text never scales.
function useWidth() {
  const ref = useRef<HTMLElement>(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, Math.round(entry.contentRect.width))));
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

export type Line = { id: string; label: string; color: string; values: number[]; dash?: boolean };

// Shared-x line chart. `cursor` is controlled by the parent so that several
// charts over the same axis read out the same position.
export function LineChart({ x, lines, cursor, onCursor, format, unit, log, height = 180, reference, label }: {
  x: number[]; lines: Line[]; cursor: number; onCursor: (i: number) => void; format: (v: number) => string;
  unit: string; log: boolean; height?: number; reference?: number; label: string;
}) {
  const [ref, W] = useWidth();
  const L = 56, R = 22, T = 10, B = 24;
  const every = Math.ceil(x.length / Math.max(2, Math.floor((W - L - R) / 48)));
  const all = lines.flatMap(l => l.values).concat(reference ?? []);
  const min = Math.min(...all), max = Math.max(...all);
  // Linear axes start and step on round numbers (1, 2 or 5 × 10ⁿ).
  const raw = (max - Math.min(0, min) || 1) / 4;
  const unitStep = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map(m => m * unitStep).find(v => v >= raw)!;
  const lo = log ? 10 ** Math.floor(Math.log10(min)) : 0;
  const hi = log ? 10 ** Math.ceil(Math.log10(max)) : Math.max(1, Math.ceil(max / step)) * step;
  const scale = (v: number) => log ? Math.log10(v / lo) / Math.log10(hi / lo) : (v - lo) / (hi - lo);
  const px = (i: number) => L + (W - L - R) * (x.length > 1 ? i / (x.length - 1) : 0.5);
  const py = (v: number) => T + (height - T - B) * (1 - scale(v));
  const ticks = log ? Array.from({ length: Math.round(Math.log10(hi / lo)) + 1 }, (_, i) => lo * 10 ** i)
    : Array.from({ length: Math.round(hi / step) + 1 }, (_, i) => i * step);
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const at = (e.clientX - box.left) / box.width * W;
    onCursor(Math.max(0, Math.min(x.length - 1, Math.round((at - L) / (W - L - R) * (x.length - 1)))));
  };
  const key = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    onCursor(Math.max(0, Math.min(x.length - 1, cursor + (e.key === 'ArrowLeft' ? -1 : 1))));
  };
  return <figure className="chart" ref={ref}>
    <svg viewBox={`0 0 ${W} ${height}`} role="slider" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={x.length - 1}
      aria-valuenow={cursor} aria-valuetext={`N ${compact(x[cursor])}: ${lines.map(l => `${l.label} ${format(l.values[cursor])}`).join(', ')}`}
      onPointerMove={pick} onPointerDown={pick} onKeyDown={key}>
      {ticks.map(t => <g key={t}><line className="grid" x1={L} x2={W - R} y1={py(t)} y2={py(t)} /><text x={L - 6} y={py(t) + 3} textAnchor="end">{format(t)}</text></g>)}
      {x.map((v, i) => i % every === 0 && <text key={v} x={px(i)} y={height - 8} textAnchor="middle">{compact(v)}</text>)}
      {reference !== undefined && <line className="reference" x1={L} x2={W - R} y1={py(reference)} y2={py(reference)} />}
      <line className="cursor" x1={px(cursor)} x2={px(cursor)} y1={T} y2={height - B} />
      {lines.map(l => <g key={l.id}>
        <polyline fill="none" stroke={l.color} strokeWidth={1.5} strokeDasharray={l.dash ? '4 3' : undefined} points={l.values.map((v, i) => `${px(i)},${py(v)}`).join(' ')} />
        <circle cx={px(cursor)} cy={py(l.values[cursor])} r={4} fill={l.color} stroke="var(--panel)" strokeWidth={2} />
      </g>)}
    </svg>
    <figcaption>
      <span className="axis-note">{unit} · {log ? 'escala logarítmica' : 'escala linear'} · N em elementos</span>
      <span className="readout" aria-live="polite">N {compact(x[cursor])}{lines.map(l => <span key={l.id}><i style={{ background: l.color }} />{l.label} <b>{format(l.values[cursor])}</b></span>)}</span>
    </figcaption>
  </figure>;
}

export type Bar = { id: string; label: string; color: string; value: number; min?: number; max?: number; text: string };

// Horizontal bars from zero, with an optional min-max whisker.
export function Bars({ bars, title }: { bars: Bar[]; title: string }) {
  const top = Math.max(...bars.map(b => b.max ?? b.value));
  return <div className="bars" role="table" aria-label={title}>
    {bars.map(b => <div role="row" className="bars-row" key={b.id} title={b.min === undefined ? `${b.label}: ${b.text}` : `${b.label}: mediana ${b.text}; mínimo ${fmt(b.min, 3)} ns; máximo ${fmt(b.max!, 3)} ns`}>
      <span role="rowheader">{b.label}</span>
      <span className="track" role="presentation">
        <i style={{ width: `${b.value / top * 100}%`, background: b.color }} />
        {b.min !== undefined && <em style={{ left: `${b.min / top * 100}%`, width: `${(b.max! - b.min) / top * 100}%` }} />}
      </span>
      <span role="cell" className="num">{b.text}</span>
    </div>)}
  </div>;
}

// Ratio of each run against a pre-registered limit, on a zero-based axis.
export function LimitPlot({ rows, limit, max }: { rows: { id: string; label: string; value: number; selected: boolean; onSelect: () => void }[]; limit: number; max: number }) {
  return <div className="limit">
    {rows.map(r => <button type="button" key={r.id} className={r.selected ? 'on' : ''} aria-pressed={r.selected} onClick={r.onSelect}>
      <span>{r.label}</span>
      <span className="track"><u style={{ left: `${limit / max * 100}%` }} /><i className={r.value > limit ? 'over' : ''} style={{ left: `${r.value / max * 100}%` }} /></span>
      <span className="num">{fmt(r.value, 3)}× {r.value > limit ? '✕ acima' : '✓ dentro'}</span>
    </button>)}
  </div>;
}

export function Histogram({ series }: { series: { id: string; label: string; color: string; values: number[] }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const [ref, W] = useWidth();
  const BINS = 24, H = 150, L = 34, B = 22;
  const all = series.flatMap(s => s.values);
  const lo = Math.min(...all), hi = Math.max(...all), step = (hi - lo) / BINS || 1;
  const counts = series.map(s => { const c = Array<number>(BINS).fill(0); for (const v of s.values) c[Math.min(BINS - 1, Math.floor((v - lo) / step))]++; return c; });
  const top = Math.max(...counts.flat());
  const slot = (W - L) / BINS, bar = (slot - 2) / series.length;
  return <figure className="chart" ref={ref}>
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Distribuição dos tempos por chamada">
      {[0, 0.5, 1].map(f => <g key={f}><line className="grid" x1={L} x2={W} y1={(H - B) * (1 - f) + 6 * f} y2={(H - B) * (1 - f) + 6 * f} /><text x={L - 5} y={(H - B) * (1 - f) + 6 * f + 3} textAnchor="end">{Math.round(top * f)}</text></g>)}
      {Array.from({ length: BINS }, (_, i) => <g key={i} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}>
        <rect x={L + i * slot} y={0} width={slot} height={H - B} fill="transparent" />
        {series.map((s, j) => <rect key={s.id} x={L + i * slot + 1 + j * bar} width={Math.max(1, bar - 1)} y={H - B - counts[j][i] / top * (H - B - 6)} height={counts[j][i] / top * (H - B - 6)} fill={s.color} />)}
      </g>)}
      {(W < 420 ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1]).map(f => <text key={f} x={L + (W - L) * f} y={H - 7} textAnchor={f === 0 ? 'start' : f === 1 ? 'end' : 'middle'}>{duration(lo + (hi - lo) * f)}</text>)}
    </svg>
    <figcaption><span className="axis-note">amostras por faixa · tempo por chamada</span>
      <span className="readout">{hover === null ? 'aponte uma faixa' : <>{duration(lo + hover * step)} a {duration(lo + (hover + 1) * step)}{series.map((s, j) => <span key={s.id}><i style={{ background: s.color }} />{s.label} <b>{counts[j][hover]}</b></span>)}</>}</span>
    </figcaption>
  </figure>;
}

// Samples in the order they were taken: the only time-like axis E2 recorded.
export function RunOrder({ series }: { series: { id: string; label: string; color: string; values: number[] }[] }) {
  const [ref, W] = useWidth();
  const H = 120, L = 56;
  const all = series.flatMap(s => s.values);
  const lo = Math.min(...all) * 0.97, hi = Math.max(...all) * 1.03;
  const n = series[0].values.length;
  const px = (i: number) => L + (W - L - 6) * i / (n - 1), py = (v: number) => 6 + (H - 28) * (1 - (v - lo) / (hi - lo));
  return <figure className="chart" ref={ref}>
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Tempos na ordem de execução">
      {[lo, (lo + hi) / 2, hi].map(t => <g key={t}><line className="grid" x1={L} x2={W} y1={py(t)} y2={py(t)} /><text x={L - 6} y={py(t) + 3} textAnchor="end">{duration(t)}</text></g>)}
      {[15, 30].map(i => <line key={i} className="reference" x1={px(i - 0.5)} x2={px(i - 0.5)} y1={6} y2={H - 22} />)}
      {[0, 1, 2].map(r => <text key={r} x={px(r * 15 + 7)} y={H - 7} textAnchor="middle">réplica {r + 1}</text>)}
      {series.map(s => <polyline key={s.id} fill="none" stroke={s.color} strokeWidth={1.2} points={s.values.map((v, i) => `${px(i)},${py(v)}`).join(' ')} />)}
    </svg>
    <figcaption><span className="axis-note">tempo por chamada · 15 repetições por réplica, na ordem de execução</span></figcaption>
  </figure>;
}
