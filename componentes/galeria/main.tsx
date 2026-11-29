import { StrictMode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../kit/kit.css';
import './galeria.css';
import { Segmentado } from '../kit/kit';
import { REGISTRO, type Item } from './registro';
import { Detalhe, DOCS } from './detalhe';
// A pasta extraidos/ é local (fora do repositório): sem ela a galeria abre só com os componentes.
import.meta.glob('../extraidos/extraidos.css', { eager: true });
type Extraido = any;
const EXTRAIDOS: Extraido[] = (Object.values(import.meta.glob('../extraidos/registro.tsx', { eager: true }))[0] as any)?.EXTRAIDOS ?? [];

/** Card de uma peça extraída: de onde veio, o que faz, o mockup funcionando e o que mudou na recriação. */
function CartaoExtraido({ e }: { e: Extraido }) {
  const { Demo } = e;
  return (
    <section className="g-cartao g-ext" aria-label={e.nome} style={{ '--p': e.cor } as React.CSSProperties}>
      <div className="g-ext-cab">
        <span className="g-ext-proj"><i />{e.projeto}</span>
        <span className="g-ext-tela">{e.tela}</span>
      </div>
      <h2 className="g-ext-nome">{e.nome}</h2>
      <p className="g-ext-funcao">{e.funcao}</p>
      <div className="g-ext-palco"><Demo /></div>
      <dl className="g-ext-origem">
        <dt>Veio de</dt><dd>{e.arquivos.map((a: Extraido) => <code key={a}>{a}</code>)}</dd>
        <dt>No mockup</dt><dd>{e.mudou}</dd>
      </dl>
    </section>
  );
}

const sem = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const alvoDe = (h: string) => (h.startsWith('#/c/') ? decodeURIComponent(h.slice(4)) : null);
const textoDe = (it: Item) => sem(`${it.nome} ${it.categoria} ${it.busca ?? ''} ${it.variacoes.map((x) => x.nome).join(' ')}`);

/** Mural em massa: cada slot ocupa tantas linhas de 8 px quanto o card pede, então cards de alturas diferentes se encaixam. */
function Slot({ grande, children }: { grande?: boolean; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [span, setSpan] = useState(24);
  useLayoutEffect(() => {
    const el = ref.current?.firstElementChild as HTMLElement | null;
    if (!el) return;
    const ro = new ResizeObserver(() => setSpan(Math.ceil((el.offsetHeight + 14) / 8)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return <div ref={ref} className="g-slot" data-grande={grande || undefined} style={{ gridRowEnd: `span ${span}` }}>{children}</div>;
}

function Cartao({ item }: { item: Item }) {
  const [i, setI] = useState(0);
  const { Demo } = item.variacoes[i];
  return (
    <section className="g-cartao" aria-label={item.nome}>
      <div className="g-cab">
        <h2 className="g-nome">{item.nome}</h2>
        <a className="g-abrir" href={`#/c/${item.id}`} aria-label={`Abrir ${item.nome}: documentação e ajustes`} title="Documentação e ajustes">
          <svg viewBox="0 0 24 24"><path d="M7 17L17 7M9 7h8v8" /></svg>
        </a>
      </div>
      <div className="g-palco"><Demo key={i} /></div>
      {item.variacoes.length > 1 && (
        <div className="g-variacoes" role="group" aria-label={`Variações de ${item.nome}`}>
          {item.variacoes.map((x, n) => <button key={x.nome} type="button" className="g-var" aria-pressed={n === i} onClick={() => setI(n)}>{x.nome}</button>)}
        </div>
      )}
    </section>
  );
}

/** Botão "Componentes": abre a lista organizada por categoria, com busca. */
function ListaComponentes({ atual }: { atual: string | null }) {
  const [aberto, setAberto] = useState(false);
  const [q, setQ] = useState('');
  const raiz = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => { if (!raiz.current?.contains(e.target as Node)) setAberto(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(false); };
    document.addEventListener('pointerdown', fora); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', fora); document.removeEventListener('keydown', esc); };
  }, [aberto]);
  useEffect(() => setAberto(false), [atual]);
  const categorias = [...new Set(REGISTRO.map((it) => it.categoria))];
  const achados = REGISTRO.filter((it) => textoDe(it).includes(sem(q)));
  return (
    <div className="g-lista" ref={raiz}>
      <button type="button" className="g-botao-lista" aria-expanded={aberto} aria-haspopup="true" onClick={() => setAberto((a) => !a)}>
        <svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h10" /></svg>Componentes<span>{REGISTRO.length}</span>
      </button>
      {aberto && (
        <nav className="g-painel kw-vidro" aria-label="Componentes">
          <input className="g-busca" type="search" placeholder="Buscar componente" aria-label="Buscar componente" autoFocus value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="g-painel-rolagem">
            {categorias.map((c) => {
              const itens = achados.filter((it) => it.categoria === c);
              return itens.length > 0 && (
                <div key={c}>
                  <h3>{c}</h3>
                  {itens.map((it) => <a key={it.id} href={`#/c/${it.id}`} aria-current={it.id === atual ? 'page' : undefined}>{it.nome}{DOCS[it.id] ? '' : ' ·'}</a>)}
                </div>
              );
            })}
            {achados.length === 0 && <p className="g-vazio">Nada com “{q}”.</p>}
          </div>
        </nav>
      )}
    </div>
  );
}

function Galeria() {
  const [hash, setHash] = useState(location.hash);
  const [tema, setTema] = useState<'auto' | 'claro' | 'escuro'>('auto');
  const [q, setQ] = useState('');
  useEffect(() => { const f = () => { setHash(location.hash); window.scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => {
    const r = document.documentElement;
    if (tema === 'auto') r.removeAttribute('data-tema'); else r.dataset.tema = tema;
  }, [tema]);

  const id = alvoDe(hash);
  const item = id ? REGISTRO.find((it) => it.id === id) : undefined;
  const extraidos = hash.startsWith('#/extraidos');
  const itens = REGISTRO.filter((it) => textoDe(it).includes(sem(q)));
  const ext = EXTRAIDOS.filter((e) => sem(`${e.nome} ${e.projeto} ${e.funcao} ${e.tela}`).includes(sem(q)));
  return (
    <>
      <header className="g-topo">
        <a className="g-marca" href="#/">Kit Web</a>
        <nav className="g-abas" aria-label="Seções">
          <a href="#/" aria-current={!extraidos || undefined}>Componentes</a>
          <a href="#/extraidos" aria-current={extraidos || undefined}>Extraídos <span>{EXTRAIDOS.length}</span></a>
        </nav>
        {!extraidos && <ListaComponentes atual={item?.id ?? null} />}
        {!item && <input className="g-busca" type="search" placeholder={extraidos ? 'Buscar por projeto ou função' : 'Buscar componente'} aria-label="Filtrar o mural" value={q} onChange={(e) => setQ(e.target.value)} />}
        <Segmentado className="g-tema" rotulo="Tema" valor={tema} onChange={setTema}
          opcoes={[{ valor: 'auto', texto: 'Auto' }, { valor: 'claro', texto: 'Claro' }, { valor: 'escuro', texto: 'Escuro' }]} />
      </header>
      {extraidos ? (
        <>
          <p className="g-intro-ext">Peças tiradas de projetos prontos e recriadas como <b>mockup</b>: dados inventados, sem servidor, sem dependência além do kit. Cada card diz de onde veio, o que faz e o que mudou.</p>
          <main className="g-mural g-mural-ext">{ext.map((e) => <Slot key={e.id} grande={e.grande}><CartaoExtraido e={e} /></Slot>)}</main>
          {ext.length === 0 && <p className="g-vazio">Nada com “{q}”.</p>}
        </>
      ) : item ? <Detalhe key={item.id} item={item} /> : (
        <>
          <main className="g-mural">{itens.map((it) => <Slot key={it.id} grande={it.grande}><Cartao item={it} /></Slot>)}</main>
          {itens.length === 0 && <p className="g-vazio">Nenhum componente com “{q}”.</p>}
        </>
      )}
    </>
  );
}

createRoot(document.getElementById('raiz')!).render(<StrictMode><Galeria /></StrictMode>);
