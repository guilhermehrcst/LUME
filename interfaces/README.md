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

- Experimento 002: os seis registros em `experiments/002-columnar-encodings/results/` são lidos no build. Bytes são contabilização da representação, não RSS. A carga é sintética e os logs registram um commit com estado dirty. Não há amostras por rodada nem horários.
- Experimento E2: medianas de `derived/cells.csv`, gates de `derived/summary.json`, janelas de execução de `run_meta.txt`/`DONE` e distribuições agregadas, no build, a partir dos CSVs brutos (43.740 amostras). A agregação fica em fragmentos carregados sob demanda (um por compilador, cerca de 160 kB gzip).
- Cada leitura é rotulada como medida ou calculada. Nenhum valor é estimado ou simulado. Um registro incompleto ou reprovado no oráculo impede o build ou a exibição.
- Energia, Água e Temperatura: sem dado, sem simulação e sem conexão a sensores (seção Telemetria).
- Endereços antigos do console (`#compute`, `#memory`, `#energy`, `#water`, `#thermal`, `#hardware`) continuam abrindo a seção equivalente.
- Os links de proveniência fixam a revisão de referência (b204b351ebc357c6cbaf43287580c9661a0ab0aa). Atualizar conscientemente o identificador se os dados curados mudarem de revisão. Não há backend, execução de benchmarks ou coleta de telemetria iniciada pela interface.
- As imagens editoriais são ilustrativas e não comprovam a propriedade dos equipamentos pelo Lume. Consulte [origem e licenciamento](IMAGE-PROVENANCE.md). A Home usa `public/media/home/`; os assets anteriores em `public/media/` foram preservados, mas não são exibidos.

## Estrutura

- `src/evidence.ts`: validadores das células e referências de proveniência.
- `src/records.ts`: parsers puros do 002, dos metadados do E2 e agregação das amostras brutas.
- `plugins/e2-samples.ts`: módulo virtual do Vite que calcula as distribuições no build.
- `src/console/`: modelo, gráficos SVG, telas e tema do console (carregado sob demanda, separado da Home).
- `src/main.tsx` e `src/styles.css`: entrada e Home.
- `tests/`: validadores, parsers, rejeição de registros danificados e ícones.

A fonte IBM Plex Mono é distribuída em `public/fonts/` sob a licença OFL (`IBMPlexMono-OFL.txt`).

O workflow separado de Pages não altera o CI existente, as fontes C++, os experimentos ou os dados científicos.

## GitHub Pages

Build de teste com o caminho do projeto:

```sh
npm run build -- --base=/LUME/
npm run preview -- --base=/LUME/
```

O artefato contém `index.html` e `console/index.html`, com recursos relativos à base do projeto. O Console mantém os módulos em fragmentos (por exemplo, `/LUME/console/#results`).

A publicação usa `.github/workflows/pages.yml` (somente main): disparo automático para modificações em interfaces, no workflow e nos diretórios de resultados do E2 e do 002; disparo manual também disponível. O workflow bloqueia a publicação quando os artefatos divergem da revisão de proveniência declarada em `src/evidence.ts`. A fonte de publicação no GitHub deve ser **Settings → Pages → Build and deployment → Source: GitHub Actions**. O CI CMake continua independente. Apenas `interfaces/dist` é publicado. A URL esperada, se não houver domínio personalizado, é https://guilhermehrcst.github.io/LUME/.
