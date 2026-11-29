// Página de um componente: pré-visualização, ajustes ao vivo (estilo React Bits), e abas Instalação · Uso · Props.
// O código da aba "Uso" é gerado a partir dos ajustes: só entra o que difere do padrão.
import { useState } from 'react';
import { Barra, Interruptor, Segmentado } from '../kit/kit';
import docsJson from '../docs.json';
import type { Controle, Item, Playground, Valores } from './registro';

export type Docs = { nome: string; categoria: string; descricao: string; importar: string; uso: string; props: string[][] };
export const DOCS = docsJson as Record<string, Docs>;

const inicial = (cs: Controle[]): Valores => Object.fromEntries(cs.map((c) => [c.chave, c.tipo === 'acao' ? 0 : c.padrao]));

export function gerarJsx(pg: Playground, v: Valores): string {
  const linhas = [...(pg.fixos?.(v) ?? [])];
  for (const c of pg.controles) {
    if (c.tipo === 'acao' || pg.fora?.includes(c.chave) || v[c.chave] === c.padrao) continue;
    const x = v[c.chave];
    linhas.push(typeof x === 'string' ? `${c.chave}="${x}"` : x === true ? c.chave : `${c.chave}={${x}}`);
  }
  return linhas.length <= 2 ? `<${pg.tag} ${linhas.join(' ')} />` : `<${pg.tag}\n${linhas.map((l) => '  ' + l).join('\n')}\n/>`;
}

function Codigo({ texto, titulo }: { texto: string; titulo?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <figure className="d-codigo">
      <figcaption>
        <span>{titulo}</span>
        <button type="button" className="kw-texto-botao" onClick={() => { navigator.clipboard?.writeText(texto).then(() => { setOk(true); setTimeout(() => setOk(false), 1500); }).catch(() => {}); }}>{ok ? 'Copiado' : 'Copiar'}</button>
      </figcaption>
      <pre tabIndex={0}><code>{texto}</code></pre>
    </figure>
  );
}

function Ajustes({ controles, v, onChange, onAcao }: { controles: Controle[]; v: Valores; onChange: (chave: string, x: number | boolean | string) => void; onAcao: (chave: string) => void }) {
  return (
    <div className="d-ajustes-lista">
      {controles.map((c) => {
        switch (c.tipo) {
          case 'numero':
            return <Barra key={c.chave} tamanho="p" rotulo={c.rotulo} valor={Number(v[c.chave])} min={c.min} max={c.max} passo={c.passo} onChange={(x) => onChange(c.chave, x)} formatar={(n) => String(n).replace('.', ',')} />;
          case 'booleano':
            return <Interruptor key={c.chave} rotulo={c.rotulo} tamanho="p" ligado={!!v[c.chave]} onChange={(x) => onChange(c.chave, x)} />;
          case 'opcao':
            return c.opcoes.length <= 4
              ? <Segmentado key={c.chave} rotulo={c.rotulo} valor={String(v[c.chave])} onChange={(x) => onChange(c.chave, x)} opcoes={c.opcoes.map((o) => ({ valor: o, texto: o }))} />
              : (
                <label key={c.chave} className="kw-campo"><span className="kw-rotulo">{c.rotulo}</span>
                  <select className="d-select" value={String(v[c.chave])} onChange={(e) => onChange(c.chave, e.target.value)}>{c.opcoes.map((o) => <option key={o}>{o}</option>)}</select>
                </label>
              );
          case 'cor':
            return (
              <label key={c.chave} className="d-cor"><span className="kw-rotulo">{c.rotulo}</span>
                <input type="color" value={String(v[c.chave])} onChange={(e) => onChange(c.chave, e.target.value)} /><code>{String(v[c.chave])}</code>
              </label>
            );
          case 'acao':
            return <button key={c.chave} type="button" className="d-botao" onClick={() => onAcao(c.chave)}>{c.rotulo}</button>;
        }
      })}
    </div>
  );
}

type Aba = 'Instalação' | 'Uso' | 'Props';

export function Detalhe({ item }: { item: Item }) {
  const docs = DOCS[item.id];
  const pg = item.playground;
  const [valores, setValores] = useState<Valores>(() => inicial(pg?.controles ?? []));
  const [aba, setAba] = useState<Aba>('Uso');
  const [i, setI] = useState(0);
  const { Demo } = item.variacoes[i];
  const muda = (chave: string, x: number | boolean | string) => setValores((a) => ({ ...a, [chave]: x }));

  return (
    <article className="d-pagina">
      <header className="d-cab">
        <span className="d-cat">{docs?.categoria ?? item.categoria}</span>
        <h1>{item.nome}</h1>
        {docs && <p>{docs.descricao}</p>}
      </header>
      <div className="d-grade" data-ajustes={pg ? '' : undefined}>
        <div className="d-coluna">
          <section className="d-palco" aria-label="Pré-visualização">
            {pg ? <pg.Render v={valores} /> : <Demo key={i} />}
          </section>
          {!pg && item.variacoes.length > 1 && (
            <div className="g-variacoes d-variacoes" role="group" aria-label="Variações">
              {item.variacoes.map((x, n) => <button key={x.nome} type="button" className="g-var" aria-pressed={n === i} onClick={() => setI(n)}>{x.nome}</button>)}
            </div>
          )}
          {docs && (
            <>
              <Segmentado className="d-abas" rotulo="Documentação" valor={aba} onChange={setAba} opcoes={(['Instalação', 'Uso', 'Props'] as Aba[]).map((a) => ({ valor: a, texto: a }))} />
              {aba === 'Instalação' && (
                <div className="d-doc">
                  <ol className="d-passos">
                    <li><b>Copie o kit para o app</b> (uma vez; repetir atualiza):<Codigo texto="python kitweb.py componentes --copiar web/src" /></li>
                    <li><b>Importe o CSS</b> uma vez, na entrada do app:<Codigo texto={"import './kit/kit.css'"} /></li>
                    <li><b>Use o componente:</b><Codigo texto={docs.importar} /></li>
                  </ol>
                  <p className="d-nota">React 18+, sem outra dependência. A cor da marca entra em <code>--kw-acento</code> no <code>:root</code>; o tema claro/escuro é automático (ou <code>data-tema="claro|escuro"</code> no <code>html</code>).</p>
                </div>
              )}
              {aba === 'Uso' && (
                <div className="d-doc">
                  {pg && <Codigo titulo="Com os seus ajustes" texto={gerarJsx(pg, valores)} />}
                  <Codigo titulo="Exemplo" texto={`${docs.importar}\n\n${docs.uso}`} />
                </div>
              )}
              {aba === 'Props' && (
                <div className="d-doc d-tabela-caixa">
                  <table className="d-tabela">
                    <thead><tr><th>Prop</th><th>Tipo</th><th>Padrão</th><th>Descrição</th></tr></thead>
                    <tbody>{docs.props.map(([n, t, p, d]) => <tr key={n}><td><code>{n}</code></td><td><code>{t}</code></td><td><code>{p}</code></td><td>{d}</td></tr>)}</tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
        {pg && (
          <aside className="d-ajustes" aria-label="Ajustes">
            <div className="d-ajustes-topo"><h2>Ajustes</h2><button type="button" className="kw-texto-botao" onClick={() => setValores(inicial(pg.controles))}>Restaurar</button></div>
            <Ajustes controles={pg.controles} v={valores} onChange={muda} onAcao={(k) => setValores((a) => ({ ...a, [k]: Number(a[k]) + 1 }))} />
          </aside>
        )}
      </div>
    </article>
  );
}
