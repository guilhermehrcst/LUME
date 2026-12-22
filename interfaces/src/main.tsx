import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {sourceUrl} from './evidence';
import './styles.css';
import './home.css';

const homePath = import.meta.env.BASE_URL;
const consolePath = homePath + 'console/';
const report = 'docs/experiments/e2-report.md';
const memoryReport = 'experiments/002-columnar-encodings/README.md';
const pubs=[
  {id:'E2',title:'Materializar ou recalcular?',area:'Computação',desc:'Uma investigação sobre como o tamanho e as dependências dos dados afetam a estratégia de execução.',path:report,status:'Resultado restrito ao ambiente'},
  {id:'M7',title:'Fusão de intermediários de uso único',area:'Computação',desc:'Eliminação de buffers intermediários em pares de operações elegíveis.',path:'docs/m7-single-use-intermediate-fusion.md',status:'Relatório experimental'},
  {id:'002',title:'Representações colunares compactas',area:'Memória',desc:'Menor ocupação de memória, com custo de consulta que invalida a hipótese pré-registrada.',path:memoryReport,status:'Hipótese não sustentada'},
  {id:'E2-R1',title:'Replicação em máquinas físicas',area:'Hardware',desc:'Protocolo para replicação em x86-64 e ARM64. Sem resultados físicos publicados na revisão consultada.',path:'docs/experiments/e2-r1-cross-machine-replication.md',status:'Replicação pendente'},
];
function Brand({wordmark=false}:{wordmark?:boolean}){return <a href={homePath} className={wordmark?"brand brand-wordmark":"brand"} aria-label="Lume, início">{!wordmark&&<span className="brand-mark" aria-hidden="true"><i/><i/><i/><i/></span>}lume{!wordmark&&<span className="brand-dot">.</span>}</a>}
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
const isConsole=location.pathname.replace(/\/+$/, '') === consolePath.replace(/\/+$/, '');
document.title=isConsole?'Console de pesquisa | Lume':'Lume — Pesquisa em computação';
const Console = React.lazy(()=>import('./console/Console.tsx'));
createRoot(document.getElementById('root')!).render(isConsole?<React.Suspense fallback={null}><Console/></React.Suspense>:<Home/>);
