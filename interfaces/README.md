# Lume — interfaces de pesquisa

Primeira implementação local, em português brasileiro: Home institucional (`/`) e Console de pesquisa (`/console/`). As duas interfaces usam React, TypeScript e Vite. O CMake e o núcleo C/C++ não dependem do frontend.

## Executar localmente

Requer Node.js 22.18+ ou 24 para a execução dos testes TypeScript sem transpilar.

```sh
cd interfaces
npm ci
npm test
npm run build
npm run dev
```

Abra http://127.0.0.1:5173. Para inspecionar o build: `npm run preview` (por padrão, porta 4173). Home e Console são entradas HTML independentes; não dependem de fallback SPA.

## Dados e limites

- Computação: lê diretamente os dois arquivos `docs/experiments/e2-results/*_main/derived/cells.csv` no build. São as medianas do experimento E2 histórico, convertido de ns para µs; não são telemetria.
- Memória: lê diretamente o log do experimento 002 `experiments/002-columnar-encodings/results/gcc_rows1000000_seed42_run1.txt`. Os bytes representam contabilização da representação, não RSS. O workload é sintético e o log registra um commit com estado dirty.
- Hardware: contexto histórico documentado no relatório E2; não se confunde com hardware disponível nesta sessão.
- Energia, Água e Térmica: sem dado, sem simulação e sem conexão a sensores. O módulo descreve evidências necessárias.
- Os links de proveniência fixam a revisão de referência (b204b351ebc357c6cbaf43287580c9661a0ab0aa). Atualizar conscientemente o identificador se os dados curados mudarem de revisão. Não há backend, execução de benchmarks ou coleta de telemetria iniciada pela interface.
- As imagens editoriais são ilustrativas e não comprovam a propriedade dos equipamentos pelo Lume. Consulte [origem e licenciamento](IMAGE-PROVENANCE.md). O asset anterior `public/media/silicon.webp` (gerado por IA) foi preservado, mas não é mais exibido na home.

## Estrutura

- `src/evidence.ts`: validadores de artefatos e referências.
- `src/data.ts`: ingestão em tempo de build, falha explícita quando a matriz não é válida.
- `src/main.tsx`: navegação, páginas e componentes analíticos.
- `src/styles.css`: sistema visual e layouts responsivos.
- `tests/evidence.test.ts`: validação dos dois conjuntos E2, rejeição de registros inválidos e leitura de footprint.

O workflow separado de Pages não altera o CI existente, as fontes C++, os experimentos ou os dados científicos.

## GitHub Pages

Build de teste com o caminho do projeto:

```sh
npm run build -- --base=/LUME/
npm run preview -- --base=/LUME/
```

O artefato contém `index.html` e `console/index.html`, com recursos relativos à base do projeto. O Console mantém os módulos em fragmentos (por exemplo, `/LUME/console/#compute`).

A publicação usa `.github/workflows/pages.yml` (somente main): disparo automático para modificações em interfaces, no workflow e nos três artefatos de dados importados; disparo manual também disponível. O workflow bloqueia a publicação quando os artefatos divergem da revisão de proveniência declarada em `src/evidence.ts`. A fonte de publicação no GitHub deve ser **Settings → Pages → Build and deployment → Source: GitHub Actions**. O CI CMake continua independente. Apenas `interfaces/dist` é publicado. A URL esperada, se não houver domínio personalizado, é https://guilhermehrcst.github.io/LUME/.
