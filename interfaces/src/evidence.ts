export const SNAPSHOT = 'b204b351ebc357c6cbaf43287580c9661a0ab0aa';
export const sourceUrl = (path: string) => 'https://github.com/guilhermehrcst/LUME/blob/' + SNAPSHOT + '/' + path;
export type Compiler = 'gcc' | 'clang';
export type Cell = { dtype: 'f32' | 'i32'; k: number; n: number; regime: string; m: number; r: number; units: number; decisive: string };
export const cellPath = (compiler: Compiler) => 'docs/experiments/e2-results/' + compiler + '_main/derived/cells.csv';
export const memoryPath = 'experiments/002-columnar-encodings/results/gcc_rows1000000_seed42_run1.txt';
const headers = 'dtype,k,n,regime,med_M_ns,med_R_ns,med_TWIN_ns,M_over_R,winner,decisive,byte_model,S3_choice,S3_regret,S1a_regret,S1b_regret,S2_regret,units';
export function parseCells(raw: string): Cell[] {
  const [header, ...lines] = raw.trim().split(/\r?\n/);
  if (header !== headers) throw new Error('Cabeçalho E2 incompatível');
  const keys = new Set<string>();
  return lines.map(line => {
    const parts = line.split(',');
    const [dtype, k0, n0, regime, m0, r0,,,, decisive] = parts;
    const [k,n,m,r,units] = [k0,n0,m0,r0,parts[16]].map(Number);
    const key = [dtype,k,n,regime].join(':');
    if (parts.length !== 17 || ![k,n,m,r,units].every(v=> Number.isFinite(v) && v > 0) ||
      ![1,2,3,4,6,8].includes(k) || ![64,1024,4096,16384,65536,262144,1048576,4194304,16777216].includes(n) || units !== 45 ||
      !['f32','i32'].includes(dtype) || !['arena_warm','arena_cold','glibc_default_fresh'].includes(regime) ||
      !['','M','R'].includes(decisive) || keys.has(key)) throw new Error('Registro E2 inválido');
    keys.add(key);
    return {dtype: dtype as Cell['dtype'], k,n,regime,m,r,units,decisive};
  });
}
export function parseFootprint(raw:string) {
  const result = [...raw.matchAll(/^footprint layout=(B1|B2|E1) bytes=(\d+) bytes_per_row=(\d+(?:\.\d+)?)$/gm)].map(m=>({layout:m[1],bytes:Number(m[2]),perRow:Number(m[3])}));
  if(result.length!==3 || new Set(result.map(x=>x.layout)).size!==3 || result.some(x=>!Number.isSafeInteger(x.bytes)||x.bytes<=0||!Number.isFinite(x.perRow)||x.perRow<=0)) throw new Error('Contagem de memória inválida');
  return result;
}
