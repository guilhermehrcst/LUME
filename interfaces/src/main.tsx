import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {data} from './data';
import {cellPath,memoryPath,sourceUrl,SNAPSHOT,type Compiler,type Cell} from './evidence';
import {ModuleIcon, type ModuleIconName} from './icons/ModuleIcon';
import './styles.css';
import './home.css';

const homePath = import.meta.env.BASE_URL;
const consolePath = homePath + 'console/';
const fmt = (n:number,d=2)=>new Intl.NumberFormat('pt-BR',{maximumFractionDigits:d}).format(n);
const report = 'docs/experiments/e2-report.md';
const memoryReport = 'experiments/002-columnar-encodings/README.md';
const source=(p:string,label='Consultar fonte ↗')=><a className="source" href={sourceUrl(p)} target="_blank" rel="noreferrer">{label}</a>;
const modules = [
  {id:'overview',name:'Visão geral',desc:'Acervo de pesquisa e evidências'},
  {id:'compute',name:'Computação',desc:'Execução e estratégias de cálculo'},
  {id:'memory',name:'Memória',desc:'Representação e ocupação de dados'},
  {id:'energy',name:'Energia',desc:'Potência e energia por operação'},
  {id:'water',name:'Água',desc:'Consumo hídrico e refrigeração'},
  {id:'thermal',name:'Térmica',desc:'Temperatura e dissipação'},
  {id:'experiments',name:'Experimentos',desc:'Hipóteses, resultados e replicação'},
  {id:'hardware',name:'Hardware',desc:'Contexto das máquinas de pesquisa'},
] as const satisfies readonly {id: ModuleIconName; name: string; desc: string}[];
type ModuleId=typeof modules[number]['id'];
const pubs=[
  {id:'E2',title:'Materializar ou recalcular?',area:'Computação',desc:'Uma investigação sobre como o tamanho e as dependências dos dados afetam a estratégia de execução.',path:report,status:'Resultado restrito ao ambiente'},
  {id:'M7',title:'Fusão de intermediários de uso único',area:'Computação',desc:'Eliminação de buffers intermediários em pares de operações elegíveis.',path:'docs/m7-single-use-intermediate-fusion.md',status:'Relatório experimental'},
  {id:'002',title:'Representações colunares compactas',area:'Memória',desc:'Menor ocupação de memória, com custo de consulta que invalida a hipótese pré-registrada.',path:memoryReport,status:'Hipótese não sustentada'},
  {id:'E2-R1',title:'Replicação em máquinas físicas',area:'Hardware',desc:'Protocolo para replicação em x86-64 e ARM64. Sem resultados físicos publicados na revisão consultada.',path:'docs/experiments/e2-r1-cross-machine-replication.md',status:'Replicação pendente'},
];
function Brand({wordmark=false}:{wordmark?:boolean}){return <a href={homePath} className={wordmark?"brand brand-wordmark":"brand"} aria-label="Lume, início">{!wordmark&&<span className="brand-mark" aria-hidden="true"><i/><i/><i/><i/></span>}lume{!wordmark&&<span className="brand-dot">.</span>}</a>}
function Badge({children,kind='neutral'}:{children:React.ReactNode;kind?:string}){return <span className={'badge '+kind}>{children}</span>}
const imageCredits = 'https://github.com/guilhermehrcst/LUME/blob/main/interfaces/IMAGE-PROVENANCE.md';

function Home(){
 const [menu,setMenu]=useState(false);
 const links = [
  {label:'Pesquisa', href:'#pesquisa'},
  {label:'Publicações', href:'#publicacoes'},
  {label:'Tecnologia', href:'#tecnologia'},
  {label:'Sobre', href:'#sobre'},
  {label:'Documentação', href:sourceUrl('README.md')},
 ];
 return <>
  <header className="home-header lume-nav">
   <Brand wordmark/>
   <button className="mobile-menu" onClick={()=>setMenu(!menu)} aria-expanded={menu} aria-controls="home-navigation">Menu</button>
   <nav id="home-navigation" className={menu?'open':''} aria-label="Navegação institucional">
    {links.map(({label,href})=><a key={href} href={href} onClick={()=>setMenu(false)}>{label}</a>)}
   </nav>
   <a className="lume-nav-console" href={consolePath}>Console <span aria-hidden="true">↗</span></a>
  </header>
  <main className="lume-home">
   <section className="lume-scene lume-hero" aria-labelledby="mission-title">
    <img className="lume-scene-image" src={homePath+'media/energia-recursos.webp'} alt="" width={1536} height={800} fetchPriority="high"/>
    <div className="lume-scene-copy">
     <h1 id="mission-title">Computação que exige menos recursos</h1>
     <p>O Lume investiga como reduzir o custo de representar, mover e processar dados, preservando a correção dos resultados.</p>
     <a className="lume-action" href="#pesquisa">Conheça a pesquisa <span aria-hidden="true">↓</span></a>
    </div>
   </section>
   <section className="lume-scene lume-data" id="tecnologia" aria-labelledby="data-title">
    <img src={homePath+'media/dados-f32.png'} alt="" width={1672} height={941} loading="lazy" decoding="async"/>
    <div className="lume-scene-copy">
     <h2 id="data-title">Armazenar menos, preservar os dados</h2>
     <p>O Lume Core torna explícitos os tipos, as dimensões e as dependências dos dados para comparar estratégias de execução em CPU.</p>
     <a className="lume-action" href={sourceUrl('README.md')}>Conheça a arquitetura</a>
    </div>
   </section>
   <section className="lume-scene lume-experiment" id="pesquisa" aria-labelledby="experiment-title">
    <img className="lume-scene-image" src={homePath+'media/pesquisa-experimental.webp'} alt="" width={1536} height={800} loading="lazy" decoding="async"/>
    <div className="lume-scene-copy">
     <h2 id="experiment-title">Experimento 002</h2>
     <p>A codificação colunar sem perdas reduziu a ocupação de memória. A varredura mais lenta excedeu o limite definido no estudo.</p>
     <a className="lume-action" href={sourceUrl(memoryReport)}>Ver método e resultados</a>
    </div>
    <figure className="lume-layout-example">
     <figcaption>Os mesmos dados em linhas e em colunas</figcaption>
     <dl>
      <div><dt>Por linha</dt><dd><code>42, 8h</code><code>43, 9h</code><code>44, 9h</code></dd></div>
      <div><dt>Por coluna</dt><dd><code>42, 43, 44</code><code>8h, 9h, 9h</code></dd></div>
     </dl>
    </figure>
   </section>
   <section className="lume-scene lume-energy" id="energia" aria-labelledby="energy-title">
    <img className="lume-scene-image" src={homePath+'media/computacao.webp'} alt="" width={1536} height={800} loading="lazy" decoding="async"/>
    <div className="lume-scene-copy">
     <h2 id="energy-title">Energia para computar</h2>
     <p>Quantos joules custa executar a mesma tarefa com diferentes representações dos dados? Queremos medir o custo completo, incluindo codificação e decodificação.</p>
    </div>
   </section>
   <section className="lume-scene lume-water" id="agua" aria-labelledby="water-title">
    <img className="lume-scene-image" src={homePath+'media/agua-refrigeracao.webp'} alt="" width={1536} height={768} loading="lazy" decoding="async"/>
    <div className="lume-scene-copy">
     <h2 id="water-title">Água para resfriar</h2>
     <p>Quanto de água a refrigeração da infraestrutura consome? Queremos investigar esse uso onde houver medição direta e dados sobre as condições de operação.</p>
    </div>
   </section>
   <div className="lume-research-index">
    <section id="publicacoes" aria-labelledby="publications-title">
     <h2 id="publications-title">Publicações</h2>
     <ul>{pubs.map(p=><li key={p.id}><a href={sourceUrl(p.path)}>{p.title}</a></li>)}</ul>
    </section>
    <section id="sobre" aria-labelledby="about-title">
     <h2 id="about-title">Sobre o Lume</h2>
     <p>O Lume é um projeto aberto de pesquisa em sistemas. Publicamos o método, os resultados e os limites de cada experimento.</p>
     <a href={sourceUrl('docs/benchmark-methodology.md')}>Nossa metodologia</a>
     <a href={imageCredits}>Procedência das imagens</a>
    </section>
   </div>
  </main>
  <footer className="home-footer lume-footer">
   <Brand wordmark/>
   <nav aria-label="Rodapé institucional">
    <a href="#publicacoes">Publicações</a>
    <a href={sourceUrl('README.md')}>Documentação</a>
    <a href="https://github.com/guilhermehrcst/LUME">GitHub</a>
    <a href={sourceUrl('LICENSE')}>Apache 2.0</a>
   </nav>
  </footer>
 </>
}
function Panel({title,subtitle,children}:{title:string;subtitle?:string;children:React.ReactNode}){return <section className="panel"><div className="panel-heading"><h2>{title}</h2>{subtitle&&<p>{subtitle}</p>}</div>{children}</section>}
function Missing({id}:{id:string}){const config:Record<string,{title:string;metrics:string[];details:string}>={energy:{title:'Medição de energia',metrics:['Energia (J)','Potência (W)','Energia por operação (J/op)'],details:'É necessária instrumentação com domínio de medição, intervalo, carga de trabalho, método e calibração.'},water:{title:'Recursos hídricos',metrics:['Consumo (L)','Retirada (L)','Intensidade hídrica (L/kWh)'],details:'Consumo e retirada são grandezas distintas. Nenhum valor deve ser inferido de energia sem um modelo documentado.'},thermal:{title:'Caracterização térmica',metrics:['Temperatura (°C)','Potência térmica (W)','Temperatura ambiente (°C)'],details:'O registro precisa identificar sensor, posição, intervalo, hardware e condições ambientais.'}};
 const item=config[id];return <><div className="metrics">{item.metrics.map(label=><div className="metric" key={label}><span>{label}</span><strong>—</strong><Badge>Indisponível</Badge></div>)}</div><Panel title={item.title} subtitle="Linha de pesquisa proposta"><div className="empty"><span aria-hidden="true">◎</span><h3>Nenhuma fonte validada</h3><p>{item.details}</p><p>O console não realiza coleta ao vivo nem contém dados simulados.</p></div></Panel></>
}
function Compute(){
 const [compiler,setCompiler]=useState<Compiler>('gcc'),[dtype,setDtype]=useState<Cell['dtype']>('f32'),[k,setK]=useState(1),[regime,setRegime]=useState('arena_warm'),[selected,setSelected]=useState(1048576);
 const cells=data.cells[compiler].filter(c=>c.dtype===dtype&&c.k===k&&c.regime===regime).sort((a,b)=>a.n-b.n);
 const cell=cells.find(c=>c.n===selected),max=Math.max(1,...cells.flatMap(c=>[c.m,c.r]));
 return <><div className="filters"><label>Compilador<select value={compiler} onChange={e=>setCompiler(e.target.value as Compiler)}><option value="gcc">GCC 13.3</option><option value="clang">Clang 18.1</option></select></label><label>Tipo<select value={dtype} onChange={e=>setDtype(e.target.value as Cell['dtype'])}><option>f32</option><option>i32</option></select></label><label>Fan-out<select value={k} onChange={e=>setK(+e.target.value)}>{[1,2,3,4,6,8].map(n=><option key={n}>{n}</option>)}</select></label><label>Regime<select value={regime} onChange={e=>setRegime(e.target.value)}><option value="arena_warm">Arena aquecida</option><option value="arena_cold">Arena fria</option><option value="glibc_default_fresh">glibc padrão</option></select></label></div>
 <div className="metrics"><div className="metric"><span>Materializar • mediana</span><strong>{cell?fmt(cell.m/1000):'—'} <small>µs</small></strong><Badge kind="derived">Derivado de medições</Badge></div><div className="metric"><span>Recalcular • mediana</span><strong>{cell?fmt(cell.r/1000):'—'} <small>µs</small></strong><Badge kind="derived">Derivado de medições</Badge></div><div className="metric"><span>Amostras por série • N = {fmt(selected,0)}</span><strong>{cell?cell.units:'—'}</strong><Badge kind="historical">Histórico E2</Badge></div></div>
 <Panel title="Comparação por tamanho" subtitle="Medianas de latência (µs) • escala linear • E2 histórico, em VM KVM"><div className="chart-legend"><span><i className="swatch m"/>Materializar</span><span><i className="swatch r"/>Recalcular</span></div><div className="bar-chart">{cells.map(c=><button type="button" className={'bar-row '+(c.n===selected?'selected':'')} key={c.n} onClick={()=>setSelected(c.n)} aria-pressed={c.n===selected} title={'Selecionar N = '+fmt(c.n)}><span className="bar-label">{fmt(c.n,0)}</span><span className="bar-pair"><i className="bar m" style={{width:(c.m/max*100)+'%'}}/><i className="bar r" style={{width:(c.r/max*100)+'%'}}/></span><span className="bar-values"><span>{fmt(c.m/1000)}</span><span>{fmt(c.r/1000)}</span></span></button>)}</div></Panel>
 <Panel title="Células experimentais" subtitle="Selecione uma linha para inspecionar o recorte."><div className="table-scroll"><table><thead><tr><th>N</th><th>M (µs)</th><th>R (µs)</th><th>Resultado decisivo</th></tr></thead><tbody>{cells.map(c=><tr key={c.n} className={c.n===selected?'selected':''}><td><button className="text-button" onClick={()=>setSelected(c.n)}>{fmt(c.n,0)}</button></td><td>{fmt(c.m/1000,3)}</td><td>{fmt(c.r/1000,3)}</td><td>{c.decisive==='M'?'Materializar':c.decisive==='R'?'Recalcular':'Não decisivo'}</td></tr>)}</tbody></table></div></Panel>
 <Panel title="Proveniência e limitações"><dl className="details"><dt>Fonte</dt><dd>{source(cellPath(compiler),'cells.csv ↗')}</dd><dt>Experimento</dt><dd>E2 • {source(report,'Relatório ↗')}</dd><dt>Recorte</dt><dd>{dtype} · k={k} · N={fmt(selected,0)} · {regime}</dd><dt>Limite</dt><dd>Uma máquina virtual, uma família de programas. A replicação física não foi estabelecida.</dd></dl></Panel></>
}
function Memory(){const max=Math.max(1,...data.footprints.map(f=>f.perRow));return <><div className="metrics">{data.footprints.map(f=><div className="metric" key={f.layout}><span>Layout {f.layout}</span><strong>{fmt(f.perRow,3)} <small>B/linha</small></strong><Badge kind="derived">Contagem calculada</Badge></div>)}</div><Panel title="Ocupação da representação" subtitle="Experimento 002 • 1.000.000 linhas, semente 42, GCC • carga sintética medida"><div className="footprints">{data.footprints.map(f=><div key={f.layout} className="footprint-row"><b>{f.layout}</b><div className="footprint-track"><i style={{width:f.perRow/max*100+'%'}}/></div><span>{fmt(f.bytes,0)} B</span></div>)}</div></Panel><Panel title="Conclusão documentada"><div className="notice"><b>Hipótese não sustentada</b><p>O limiar de ocupação foi atingido, mas o limiar de custo de varredura falhou. A representação troca espaço por tempo; não é uma melhoria universal.</p></div><dl className="details"><dt>Fonte</dt><dd>{source(memoryPath,'Registro original ↗')}</dd><dt>Relatório</dt><dd>{source(memoryReport,'Metodologia e resultados ↗')}</dd><dt>Nota</dt><dd>Contagem de bytes de buffers, não RSS. Workload sintético; execução registrada historicamente, não simulação de telemetria. O log informa commit bd338ba-dirty.</dd></dl></Panel></>}
function Experiments(){const [search,setSearch]=useState('');const [chosen,setChosen]=useState('E2');const picked=pubs.find(p=>p.id===chosen)!;const items=pubs.filter(p=>(p.title+' '+p.id+' '+p.area+' '+p.status).toLowerCase().includes(search.toLowerCase()));return <><Panel title="Registro de experimentos" subtitle="Seleção de estudos documentados na revisão de referência."><label className="search-label">Buscar experimento<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Ex.: E2, memória…" type="search"/></label><div className="table-scroll"><table><thead><tr><th>Identificador</th><th>Pesquisa</th><th>Situação</th></tr></thead><tbody>{items.map(p=><tr key={p.id} className={p.id===chosen?'selected':''}><td><button className="text-button" onClick={()=>setChosen(p.id)}>{p.id}</button></td><td>{p.title}</td><td>{p.status}</td></tr>)}</tbody></table>{!items.length&&<p className="empty-small">Nenhum experimento encontrado.</p>}</div></Panel><Panel title={picked.id+' • '+picked.title}><div className="notice"><Badge>{picked.status}</Badge><p>{picked.desc}</p>{source(picked.path,'Abrir registro original ↗')}</div></Panel></>}
function Hardware(){return <><Panel title="Ambiente registrado — E2" subtitle="Perfil histórico; não representa a máquina atual."><dl className="details"><dt>CPU</dt><dd>Intel Xeon @ 2,10 GHz</dd><dt>Ambiente</dt><dd>Máquina virtual KVM · x86-64</dd><dt>Sistema</dt><dd>Linux 6.18.44 · glibc 2.39</dd><dt>Memória</dt><dd>16 GiB</dd><dt>Compiladores</dt><dd>GCC 13.3 / Clang 18.1</dd><dt>PMU</dt><dd>Não disponível neste ambiente</dd><dt>Fonte</dt><dd>{source(report,'Relatório E2 ↗')}</dd></dl></Panel><Panel title="Replicação física"><div className="notice"><Badge>Pendente</Badge><p>O protocolo E2-R1 exige máquinas físicas x86-64 e ARM64. Nenhuma medição física verificada foi identificada na revisão de referência.</p>{source('docs/experiments/e2-r1-cross-machine-replication.md','Abrir protocolo ↗')}</div></Panel></>}
function Overview({navigate}:{navigate:(id:ModuleId)=>void}){return <><div className="overview-lead"><div><p className="eyebrow">Acervo científico</p><h2>Evidências, não estimativas.</h2><p>Explore estudos documentados, compare estratégias e consulte a origem dos resultados.</p></div><button className="pill primary" onClick={()=>navigate('experiments')}>Explorar experimentos →</button></div><div className="metrics"><div className="metric"><span>Células E2 disponíveis</span><strong>{data.error?'—':data.cells.gcc.length+data.cells.clang.length}</strong><Badge kind="historical">Histórico</Badge></div><div className="metric"><span>Energia</span><strong>—</strong><Badge>Indisponível</Badge></div><div className="metric"><span>Água</span><strong>—</strong><Badge>Indisponível</Badge></div></div><Panel title="Áreas de pesquisa"><div className="module-grid">{modules.slice(1).map(m=><button className="module-card" key={m.id} onClick={()=>navigate(m.id)}><span className="module-symbol"><ModuleIcon name={m.id}/></span><div><b>{m.name}</b><p>{m.desc}</p></div><span>→</span></button>)}</div></Panel><Panel title="Método e proveniência"><div className="notice"><p>Os resultados provêm dos arquivos incluídos no repositório. Não há coleta em tempo real, integração de sensores ou simulação nesta versão.</p>{source('docs/benchmark-methodology.md','Metodologia de benchmark ↗')}</div></Panel></>}
function readHash():ModuleId{const value=location.hash.slice(1);return modules.some(m=>m.id===value)?value as ModuleId:'overview'}
function Console(){
 const [active,setActive]=useState<ModuleId>(readHash);const [nav,setNav]=useState(false);
 React.useEffect(()=>{const cb=()=>setActive(readHash());window.addEventListener('hashchange',cb);return()=>window.removeEventListener('hashchange',cb)},[]);
 function navigate(id:ModuleId){location.hash=id;setActive(id);setNav(false);window.scrollTo(0,0)}
 const current=modules.find(m=>m.id===active)!;
 return <div className="console-shell"><header className="console-header"><Brand/><span className="header-divider"/><b>Console de pesquisa</b><span className="header-space"/><Badge kind="historical">Acervo local</Badge><a href={homePath} className="text-link">Site institucional ↗</a><button className="mobile-menu" onClick={()=>setNav(!nav)} aria-expanded={nav}>Módulos</button></header>
 <aside className={'sidebar '+(nav?'open':'')}><p className="sidebar-label">Área de trabalho</p><nav aria-label="Módulos de pesquisa">{modules.map(m=><button key={m.id} onClick={()=>navigate(m.id)} className={active===m.id?'active':''} aria-current={active===m.id?'page':undefined}><ModuleIcon name={m.id}/>{m.name}</button>)}</nav><div className="sidebar-foot"><span className="status-dot"/> Sem conexão a sensores<br/><small>Revisão {SNAPSHOT.slice(0,8)}</small></div></aside>
 <main className="console-main"><div className="crumb">Pesquisa <span> / </span> {current.name}</div><div className="console-title"><div><h1>{current.name}</h1><p>{current.desc}</p></div><Badge>Dados históricos</Badge></div>{data.error&&<div role="alert" className="error">Falha de validação: {data.error}. Resultados indisponíveis.</div>}
 {active==='overview'?<Overview navigate={navigate}/>:active==='compute'?<Compute/>:active==='memory'?<Memory/>:active==='experiments'?<Experiments/>:active==='hardware'?<Hardware/>:<Missing id={active}/>}
 <footer className="console-footer">Lume Research Console · evidência histórica e proveniência <span>{SNAPSHOT.slice(0,8)}</span></footer></main></div>
}
const isConsole=location.pathname.replace(/\/+$/, '') === consolePath.replace(/\/+$/, '');
document.title=isConsole?'Console de pesquisa | Lume':'Lume — Pesquisa em computação';
createRoot(document.getElementById('root')!).render(isConsole?<Console/>:<Home/>);
