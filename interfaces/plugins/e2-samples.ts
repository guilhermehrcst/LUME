import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { aggregateSamples } from '../src/records.ts';

// `virtual:e2-samples/<compiler>` is computed at build time from the committed
// raw CSVs, so no derived copy of the measurements is stored in the repository.
export function e2Samples(): Plugin {
  const prefix = 'virtual:e2-samples/';
  return {
    name: 'lume-e2-samples',
    resolveId: id => id.startsWith(prefix) ? '\0' + id : undefined,
    load(id) {
      if (!id.startsWith('\0' + prefix)) return;
      const compiler = id.slice(prefix.length + 1);
      if (compiler !== 'gcc' && compiler !== 'clang') throw new Error('Compilador E2 desconhecido');
      const dir = fileURLToPath(new URL(`../../docs/experiments/e2-results/${compiler}_main/`, import.meta.url));
      const files = readdirSync(dir).filter(f => /^raw_r\d_(arena|fresh)\.csv$/.test(f)).sort();
      if (files.length !== 6) throw new Error('E2: esperados 6 arquivos brutos');
      for (const file of files) this.addWatchFile(dir + file);
      const set = aggregateSamples(files.map(f => readFileSync(dir + f, 'utf8')));
      if (Object.keys(set.cells).length !== 324 || set.samples !== 43740) throw new Error('E2: matriz bruta incompleta');
      return `export default JSON.parse(${JSON.stringify(JSON.stringify(set))});`;
    },
  };
}
