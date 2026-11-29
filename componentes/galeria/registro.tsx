// Registro dos componentes da galeria. Componente novo = uma entrada aqui + um bloco em docs.json (mesmo id).
// `variacoes` alimentam o card do mural; `playground` (opcional) liga os ajustes ao vivo da página do componente.
import { useEffect, useMemo, useState, type ComponentType } from 'react';
import {
  Barra, BuscaAdicionar, CampoData, CampoHora, CampoIntervalo, CampoMoeda, Carrossel, Contador, GraficoArea, Interruptor,
  MedidorUso, Numero, SeletorCor, Segmentado, Spinner, SPINNERS, type Intervalo, type VarianteInterruptor,
} from '../kit/kit';
import { hojeIso, somarDias } from '../kit/formato';
import { CATEGORIAS_USO, gerarDados } from './dados';

export type Valores = Record<string, number | boolean | string>;
export type Controle =
  | { chave: string; rotulo: string; tipo: 'numero'; min: number; max: number; passo?: number; padrao: number }
  | { chave: string; rotulo: string; tipo: 'booleano'; padrao: boolean }
  | { chave: string; rotulo: string; tipo: 'opcao'; opcoes: string[]; padrao: string }
  | { chave: string; rotulo: string; tipo: 'cor'; padrao: string }
  | { chave: string; rotulo: string; tipo: 'acao' };
export type Playground = {
  /** Nome do componente na linha de código gerada. */
  tag: string; controles: Controle[]; Render: ComponentType<{ v: Valores }>;
  /** Linhas fixas do código (props que não são controles). */
  fixos?: (v: Valores) => string[];
  /** Controles que não são props do componente (não entram no código). */
  fora?: string[];
};
export type Variacao = { nome: string; Demo: ComponentType };
export type Item = { id: string; nome: string; categoria: string; busca?: string; grande?: boolean; variacoes: Variacao[]; playground?: Playground };

const hoje = hojeIso();
const dois = (n: number) => String(n).padStart(2, '0');
const brl = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(v);
const horaMin = (m: number) => `${Math.floor(m / 60)}:${dois(m % 60)}`;
const v = (nome: string, Demo: ComponentType): Variacao => ({ nome, Demo });
const num = (chave: string, rotulo: string, min: number, max: number, padrao: number, passo = 1): Controle => ({ chave, rotulo, tipo: 'numero', min, max, passo, padrao });
const bool = (chave: string, rotulo: string, padrao: boolean): Controle => ({ chave, rotulo, tipo: 'booleano', padrao });
const opc = (chave: string, rotulo: string, opcoes: string[], padrao = opcoes[0]): Controle => ({ chave, rotulo, tipo: 'opcao', opcoes, padrao });

/* ── Contador ─────────────────────────────────────────── */
const FORMATOS: Record<string, { fn: (n: number) => string; codigo: string }> = {
  número: { fn: String, codigo: '' },
  horas: { fn: (n) => `${dois(n)}h`, codigo: '(n) => `${String(n).padStart(2, "0")}h`' },
  tempo: { fn: horaMin, codigo: '(m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`' },
  valor: { fn: brl, codigo: 'brl' },
};

/* ── Dados dos playgrounds de gráfico, medidor e carrossel ── */
const CARDS = ['#3d7bff', '#af52de', '#ff7a1a', '#34c759', '#ff2d55', '#5ac8fa'].map((c, i) => (
  <div key={c} style={{ height: 120, borderRadius: 16, background: `linear-gradient(135deg, ${c}, color-mix(in srgb, ${c} 55%, #000))`, color: '#fff', display: 'grid', placeItems: 'center', fontSize: 28, fontWeight: 700 }}>{i + 1}</div>
));

function Todos({ children }: { children: React.ReactNode }) { return <div className="g-todos">{children}</div>; }

export const REGISTRO: Item[] = [
  {
    id: 'contador', nome: 'Contador', categoria: 'Entrada', busca: 'numero stepper mais menos pessoas horas tempo vezes valor',
    variacoes: [
      v('Pessoas', () => { const [x, s] = useState(2); return <Contador rotulo="Pessoas" valor={x} onChange={s} min={1} max={20} unidade={x === 1 ? 'pessoa' : 'pessoas'} />; }),
      v('Horas', () => { const [x, s] = useState(8); return <Contador rotulo="Horário" valor={x} onChange={s} min={0} max={23} formatar={FORMATOS.horas.fn} />; }),
      v('Tempo', () => { const [x, s] = useState(90); return <Contador rotulo="Duração" valor={x} onChange={s} min={0} max={600} passo={5} formatar={horaMin} unidade="h:min" />; }),
      v('Vezes', () => { const [x, s] = useState(3); return <Contador rotulo="Repetir" valor={x} onChange={s} min={1} max={99} formatar={(n) => `${n}×`} />; }),
      v('Valor', () => { const [x, s] = useState(50); return <Contador rotulo="Valor" valor={x} onChange={s} min={0} max={1000} passo={10} formatar={brl} />; }),
      v('Botão', () => { const [x, s] = useState(0); return <Contador variante="botao" nome="Croissant" max={5} valor={x} onChange={s} />; }),
      v('Em lista', () => {
        const [q, setQ] = useState<Record<string, number>>({ Croissant: 2 });
        return <div className="g-lista-itens">{['Leite de aveia', 'Croissant', 'Cerejas'].map((n) => (
          <div key={n}><span>{n}</span><Contador variante="botao" nome={n} max={6} valor={q[n] ?? 0} onChange={(c) => setQ((a) => ({ ...a, [n]: c }))} /></div>
        ))}</div>;
      }),
    ],
    playground: {
      tag: 'Contador', controles: [opc('variante', 'Variante', ['campo', 'botao'], 'campo'), num('min', 'Mínimo', 0, 50, 0), num('max', 'Máximo', 10, 999, 99), num('passo', 'Passo', 1, 25, 1), opc('formato', 'Formato', Object.keys(FORMATOS))],
      fora: ['formato'],
      fixos: (p) => ['rotulo="Quantidade"', 'valor={valor}', 'onChange={setValor}', ...(p.formato !== 'número' ? [`formatar={${FORMATOS[p.formato as string].codigo}}`] : [])],
      Render: ({ v: p }) => { const [x, s] = useState(8); return <Contador rotulo="Quantidade" nome="item" variante={p.variante as 'campo'} valor={Math.min(Number(p.max), Math.max(Number(p.min), x))} onChange={s} min={Number(p.min)} max={Number(p.max)} passo={Number(p.passo)} formatar={FORMATOS[p.formato as string].fn} />; },
    },
  },
  {
    id: 'moeda', nome: 'Valor em moeda', categoria: 'Entrada', busca: 'dinheiro real dolar caixa registradora',
    variacoes: [
      v('Real', () => { const [x, s] = useState<number | null>(12990); return <CampoMoeda rotulo="Valor" valor={x} onChange={s} dica="caixa registradora" />; }),
      v('Dólar', () => { const [x, s] = useState<number | null>(250000); return <CampoMoeda rotulo="Price" valor={x} onChange={s} moeda="USD" locale="en-US" />; }),
      v('Com erro', () => { const [x, s] = useState<number | null>(null); return <CampoMoeda rotulo="Valor" valor={x} onChange={s} erro={x === null ? 'Informe um valor' : undefined} />; }),
    ],
    playground: {
      tag: 'CampoMoeda', controles: [opc('moeda', 'Moeda', ['BRL', 'USD', 'EUR']), bool('erro', 'Mostrar erro', false)], fora: ['erro'],
      fixos: (p) => ['rotulo="Valor"', 'valor={valor}', 'onChange={setValor}', ...(p.moeda === 'USD' ? ['locale="en-US"'] : p.moeda === 'EUR' ? ['locale="de-DE"'] : []), ...(p.erro ? ['erro="Informe um valor"'] : [])],
      Render: ({ v: p }) => { const [x, s] = useState<number | null>(12990); return <CampoMoeda rotulo="Valor" valor={x} onChange={s} moeda={p.moeda as string} locale={{ BRL: 'pt-BR', USD: 'en-US', EUR: 'de-DE' }[p.moeda as string]} erro={p.erro ? 'Informe um valor' : undefined} />; },
    },
  },
  {
    id: 'data', nome: 'Seletor de data', categoria: 'Entrada', busca: 'calendario dia',
    variacoes: [
      v('Simples', () => { const [x, s] = useState(hoje); return <CampoData rotulo="Data" valor={x} onChange={s} />; }),
      v('Só futuras', () => { const [x, s] = useState(''); return <CampoData rotulo="Vencimento" valor={x} onChange={s} min={hoje} />; }),
      v('Próx. 30 dias', () => { const [x, s] = useState(''); return <CampoData rotulo="Agendar" valor={x} onChange={s} min={hoje} max={somarDias(hoje, 30)} />; }),
    ],
  },
  {
    id: 'hora', nome: 'Campo de hora', categoria: 'Entrada', busca: 'horario relogio time',
    variacoes: [
      v('5 em 5', () => { const [x, s] = useState('08:30'); return <CampoHora rotulo="Começou às" valor={x} onChange={s} />; }),
      v('Em formulário', () => { const [x, s] = useState(''); const [env, setEnv] = useState(''); return <form onSubmit={(e) => { e.preventDefault(); setEnv(String(new FormData(e.currentTarget).get('hora'))); }}><CampoHora rotulo="Horário" name="hora" valor={x} onChange={s} dica={env && `enviou ${env}`} /></form>; }),
    ],
  },
  {
    id: 'intervalo', nome: 'Intervalo de datas', categoria: 'Entrada', busca: 'periodo de ate range',
    variacoes: [
      v('Livre', () => { const [x, s] = useState<Intervalo>({ inicio: '', fim: '' }); return <CampoIntervalo rotulo="Período" valor={x} onChange={s} />; }),
      v('Preenchido', () => { const [x, s] = useState<Intervalo>({ inicio: hoje, fim: somarDias(hoje, 6) }); return <CampoIntervalo rotulo="Estadia" valor={x} onChange={s} min={hoje} />; }),
    ],
  },
  {
    id: 'segmentado', nome: 'Segmentado', categoria: 'Entrada', busca: 'abas opcoes escolha',
    variacoes: [
      v('3 opções', () => { const [x, s] = useState('semana'); return <Segmentado rotulo="Período" valor={x} onChange={s} opcoes={[{ valor: 'dia', texto: 'Dia' }, { valor: 'semana', texto: 'Semana' }, { valor: 'mes', texto: 'Mês' }]} />; }),
      v('2 opções', () => { const [x, s] = useState('rec'); return <Segmentado rotulo="Tipo" valor={x} onChange={s} opcoes={[{ valor: 'uni', texto: 'Único' }, { valor: 'rec', texto: 'Recorrente' }]} />; }),
    ],
  },
  {
    id: 'interruptor', nome: 'Interruptor', categoria: 'Entrada', busca: 'liga desliga switch toggle ios solar',
    variacoes: [
      v('Estilos', () => {
        const [on, set] = useState<Record<string, boolean>>({ ios: true, quadrado: true, contorno: true, solar: true, simnao: true, check: true });
        const nomes: Record<string, string> = { ios: 'iOS', quadrado: 'Quadrado', contorno: 'Contorno', solar: 'Solar', simnao: 'Sim / Não', check: 'Check' };
        return <Todos>{Object.keys(nomes).map((k) => <Interruptor key={k} rotulo={nomes[k]} variante={k as VarianteInterruptor} ligado={on[k]} onChange={(b) => set((a) => ({ ...a, [k]: b }))} />)}</Todos>;
      }),
      v('Tamanhos', () => {
        const [a, sa] = useState(true), [b, sb] = useState(true), [c, sc] = useState(true);
        return <Todos><Interruptor rotulo="Pequeno" tamanho="p" ligado={a} onChange={sa} /><Interruptor rotulo="Médio" tamanho="m" ligado={b} onChange={sb} /><Interruptor rotulo="Grande" tamanho="g" ligado={c} onChange={sc} /></Todos>;
      }),
      v('Estados', () => {
        const [a, sa] = useState(true), [b, sb] = useState(false), [c, sc] = useState(true);
        return <Todos><Interruptor rotulo="Carregando" carregando ligado={a} onChange={sa} /><Interruptor rotulo="Desabilitado" disabled ligado={b} onChange={sb} /><Interruptor lado="esquerda" rotulo="Chave à esquerda" dica="Com dica embaixo" ligado={c} onChange={sc} cor="#af52de" /></Todos>;
      }),
    ],
    playground: {
      tag: 'Interruptor',
      controles: [opc('variante', 'Variante', ['ios', 'quadrado', 'contorno', 'solar', 'simnao', 'check']), opc('tamanho', 'Tamanho', ['p', 'm', 'g'], 'm'), { chave: 'cor', rotulo: 'Cor', tipo: 'cor', padrao: '#34c759' },
        opc('lado', 'Lado da chave', ['direita', 'esquerda']), bool('carregando', 'Carregando', false), bool('disabled', 'Desabilitado', false), bool('comRotulo', 'Com rótulo', true)],
      fora: ['comRotulo'],
      fixos: (p) => [...(p.comRotulo ? ['rotulo="Notificações"'] : []), 'ligado={ligado}', 'onChange={setLigado}'],
      Render: ({ v: p }) => { const [on, s] = useState(true); return <Interruptor rotulo={p.comRotulo ? 'Notificações' : undefined} ligado={on} onChange={s} variante={p.variante as VarianteInterruptor} tamanho={p.tamanho as 'p'} cor={p.cor as string} lado={p.lado as 'direita'} carregando={!!p.carregando} disabled={!!p.disabled} />; },
    },
  },
  {
    id: 'busca-adicionar', nome: 'Busca com adicionar', categoria: 'Entrada', busca: 'pesquisa combobox autocomplete criar novo',
    variacoes: [v('Frutas', () => {
      const [itens, setItens] = useState(['Açaí', 'Banana', 'Caju', 'Damasco', 'Goiaba']);
      const [sel, setSel] = useState('');
      return <BuscaAdicionar rotulo="Fruta" opcoes={itens} valor={sel} onChange={setSel} onAdicionar={(t) => setItens((a) => [...a, t])} placeholder="Busque ou crie" dica={sel ? `Escolhida: ${sel}` : `${itens.length} itens`} />;
    })],
  },
  { id: 'seletor-cor', nome: 'Seletor de cor', categoria: 'Entrada', busca: 'color picker hex matiz paleta salvar',
    variacoes: [v('Padrão', () => { const [c, s] = useState('#3d7bff'); return <SeletorCor valor={c} onChange={s} />; })] },
  {
    id: 'numero', nome: 'Número rolante', categoria: 'Feedback', busca: 'odometro number flow contador animado digitos',
    variacoes: [
      v('Inteiro', () => { const [x, s] = useState(1234); return <><div className="g-grande"><Numero valor={x.toLocaleString('pt-BR')} /></div><button type="button" className="kw-texto-botao" onClick={() => s(Math.floor(Math.random() * 99999))}>Sortear</button></>; }),
      v('Moeda', () => { const [x, s] = useState(1299.9); return <><div className="g-grande"><Numero valor={x.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} /></div><button type="button" className="kw-texto-botao" onClick={() => s(Math.round(Math.random() * 1e6) / 100)}>Sortear</button></>; }),
      v('Tempo', () => { const [x, s] = useState(3725); return <><div className="g-grande"><Numero valor={`${dois(Math.floor(x / 3600))}:${dois(Math.floor((x % 3600) / 60))}:${dois(x % 60)}`} /></div><button type="button" className="kw-texto-botao" onClick={() => s((a) => a + 37)}>+37 s</button></>; }),
    ],
    playground: {
      tag: 'Numero', controles: [num('valor', 'Valor', 0, 99999, 1234), opc('formato', 'Formato', ['inteiro', 'moeda', 'percentual']), { chave: 'sortear', rotulo: 'Sortear', tipo: 'acao' }], fora: ['valor', 'formato', 'sortear'],
      fixos: (p) => [`valor={${JSON.stringify(fmtNumero(Number(p.valor), p.formato as string))}}`],
      Render: ({ v: p }) => <div className="g-grande"><Numero valor={fmtNumero(Number(p.valor), p.formato as string)} /></div>,
    },
  },
  {
    id: 'barra', nome: 'Barra', categoria: 'Entrada', busca: 'progresso deslizante slider progress range controlar volume carregamento circular',
    variacoes: [
      v('Progresso', () => { const [x, s] = useState(62); return <><Barra rotulo="Enviando" valor={x} /><button type="button" className="kw-texto-botao" onClick={() => s((a) => (a >= 100 ? 0 : Math.min(100, a + 17)))}>Avançar</button></>; }),
      v('Controlável', () => { const [x, s] = useState(10); return <Barra rotulo="Gorjeta" valor={x} onChange={s} min={0} max={30} formatar={(n) => `${n}%`} />; }),
      v('Valor', () => { const [x, s] = useState(500); return <Barra rotulo="Orçamento" valor={x} onChange={s} min={0} max={2000} passo={50} formatar={brl} />; }),
      v('Circular', () => <Todos><Barra variante="circular" valor={72} /><Barra variante="circular" tamanho="p" valor={35} cor="#ff9500" /></Todos>),
      v('Listrado', () => <Barra rotulo="Instalando" valor={48} listrado tamanho="g" />),
      v('Indeterminado', () => <Todos><Barra rotulo="Processando" /><Barra variante="circular" /></Todos>),
    ],
    playground: {
      tag: 'Barra',
      controles: [opc('variante', 'Variante', ['barra', 'circular'], 'barra'), num('valor', 'Valor', 0, 100, 62), bool('controlavel', 'Controlável (deslizante)', true), num('passo', 'Passo', 1, 20, 1), bool('indeterminado', 'Indeterminado', false),
        opc('tamanho', 'Tamanho', ['p', 'm', 'g'], 'm'), bool('listrado', 'Listrado', false), { chave: 'cor', rotulo: 'Cor', tipo: 'cor', padrao: '#007aff' }, bool('mostrarValor', 'Mostrar valor', true)],
      fora: ['valor', 'indeterminado', 'controlavel'],
      fixos: (p) => ['rotulo="Volume"', ...(p.indeterminado ? [] : ['valor={valor}']), ...(p.controlavel && !p.indeterminado && p.variante === 'barra' ? ['onChange={setValor}'] : [])],
      Render: ({ v: p }) => {
        const [x, s] = useState(Number(p.valor));
        useEffect(() => s(Number(p.valor)), [p.valor]);
        return <Barra rotulo="Volume" valor={p.indeterminado ? undefined : x} onChange={p.controlavel ? s : undefined} passo={Number(p.passo)} variante={p.variante as 'barra'} tamanho={p.tamanho as 'm'}
          listrado={!!p.listrado} cor={p.cor === '#007aff' ? undefined : (p.cor as string)} mostrarValor={!!p.mostrarValor} />;
      },
    },
  },
  {
    id: 'spinner', nome: 'Spinner', categoria: 'Feedback', busca: 'loader carregando loading esqueleto skeleton',
    variacoes: [
      v('Todos', () => <div className="g-oito">{SPINNERS.map((n) => <div key={n}><Spinner variante={n} tamanho="g" /><span>{n}</span></div>)}</div>),
      v('Em botão', () => { const [c, s] = useState(false); return <button type="button" className="g-botao" onClick={() => { s(true); setTimeout(() => s(false), 1800); }} disabled={c}>{c && <Spinner variante="anel" tamanho="p" cor="currentColor" />}{c ? 'Salvando…' : 'Salvar'}</button>; }),
    ],
    playground: {
      tag: 'Spinner', controles: [opc('variante', 'Variante', SPINNERS), opc('tamanho', 'Tamanho', ['p', 'm', 'g'], 'g'), { chave: 'cor', rotulo: 'Cor', tipo: 'cor', padrao: '#007aff' }],
      Render: ({ v: p }) => <div className="g-grande"><Spinner variante={p.variante as 'anel'} tamanho={p.tamanho as 'g'} cor={p.cor === '#007aff' ? undefined : (p.cor as string)} /></div>,
    },
  },
  {
    id: 'medidor-uso', nome: 'Medidor de uso', categoria: 'Dados', grande: true, busca: 'armazenamento memoria iphone barra anel pontos consumo capacidade',
    variacoes: [
      v('Barra', () => <MedidorUso titulo="Armazenamento" capacidade={200} categorias={CATEGORIAS_USO} compactar={{ categoria: 'msgs', para: 30.4 }} />),
      v('Pontos', () => <MedidorUso titulo="Armazenamento" variante="pontos" capacidade={200} categorias={CATEGORIAS_USO} compactar={{ categoria: 'msgs', para: 30.4 }} />),
      v('Anel', () => <MedidorUso titulo="Armazenamento" variante="anel" capacidade={200} categorias={CATEGORIAS_USO} />),
      v('Mono', () => <MedidorUso titulo="Armazenamento" monocromatico capacidade={200} categorias={CATEGORIAS_USO} compactar={{ categoria: 'msgs', para: 30.4 }} />),
    ],
    playground: {
      tag: 'MedidorUso', controles: [opc('variante', 'Variante', ['barra', 'pontos', 'anel'], 'barra'), num('capacidade', 'Capacidade', 180, 400, 200, 10), bool('monocromatico', 'Monocromático', false), bool('compactar', 'Botão compactar', true)], fora: ['compactar'],
      fixos: (p) => ['titulo="Armazenamento"', 'categorias={categorias}', ...(p.compactar ? ["compactar={{ categoria: 'msgs', para: 30.4 }}"] : [])],
      Render: ({ v: p }) => <MedidorUso key={String(p.variante)} titulo="Armazenamento" variante={p.variante as 'barra'} capacidade={Number(p.capacidade)} monocromatico={!!p.monocromatico} categorias={CATEGORIAS_USO} compactar={p.compactar ? { categoria: 'msgs', para: 30.4 } : undefined} />,
    },
  },
  {
    id: 'carrossel', nome: 'Carrossel', categoria: 'Conteúdo', grande: true, busca: 'carousel slider slides galeria',
    variacoes: [
      v('Simples', () => <Carrossel itens={CARDS} />),
      v('3 por vista', () => <Carrossel itens={CARDS} porVista={3} />),
      v('Autoplay', () => <Carrossel itens={CARDS} autoplay={2500} pontos />),
    ],
    playground: {
      tag: 'Carrossel', controles: [num('porVista', 'Por vista', 1, 4, 1), num('espaco', 'Espaço', 0, 32, 12), bool('setas', 'Setas', true), bool('pontos', 'Pontos', true), num('autoplay', 'Autoplay (ms)', 0, 8000, 0, 500), bool('loop', 'Voltar ao início', true)],
      fixos: () => ['itens={slides}'],
      Render: ({ v: p }) => <Carrossel key={String(p.porVista)} itens={CARDS} porVista={Number(p.porVista)} espaco={Number(p.espaco)} setas={!!p.setas} pontos={!!p.pontos} autoplay={Number(p.autoplay)} loop={!!p.loop} />,
    },
  },
  {
    id: 'grafico-area', nome: 'Gráfico de área', categoria: 'Dados', grande: true, busca: 'chart area linha dados receita tendencia',
    variacoes: [
      v('Duas séries', () => <Grafico2 />),
      v('Degrau', () => <Grafico2 curva="degrau" />),
      v('Marcadores', () => <Grafico2 marcadores grade="ambas" />),
      v('Empilhado', () => <Grafico2 empilhado />),
      v('Bordas suaves', () => <Grafico2 fadeBordas opacidadeTopo={0.5} />),
    ],
    playground: {
      tag: 'GraficoArea',
      controles: [opc('curva', 'Curva', ['suave', 'linear', 'degrau']), bool('empilhado', 'Empilhado', false), bool('serie2', 'Segunda série', true), num('opacidadeTopo', 'Opacidade no topo', 0, 1, 0.4, 0.05), num('opacidadeBase', 'Opacidade na base', 0, 1, 0, 0.05),
        num('espessura', 'Espessura da linha', 0, 6, 2, 0.5), bool('linha', 'Linha', true), bool('marcadores', 'Marcadores', false), opc('grade', 'Grade', ['horizontal', 'vertical', 'ambas', 'nenhuma']), bool('eixoY', 'Eixo Y', true),
        bool('cruzeta', 'Cruzeta e painel', true), bool('fadeBordas', 'Bordas suaves', false), num('animacao', 'Animação (ms)', 0, 3000, 1100, 100), num('razao', 'Proporção (largura ÷ altura)', 1, 4, 2, 0.5),
        { chave: 'cor1', rotulo: 'Cor da 1ª série', tipo: 'cor', padrao: '#007aff' }, { chave: 'semente', rotulo: 'Embaralhar dados', tipo: 'acao' }, { chave: 'replay', rotulo: 'Repetir animação', tipo: 'acao' }],
      fora: ['serie2', 'cor1', 'semente', 'replay'],
      fixos: (p) => ['dados={dados}', `series={[{ chave: "receita"${p.cor1 !== '#007aff' ? `, cor: "${p.cor1}"` : ''} }${p.serie2 ? ', { chave: "custos" }' : ''}]}`],
      Render: ({ v: p }) => {
        const dados = useMemo(() => gerarDados(Number(p.semente) + 1), [p.semente]);
        return <GraficoArea dados={dados} chaveAnimacao={Number(p.replay)}
          series={[{ chave: 'receita', nome: 'Receita', ...(p.cor1 !== '#007aff' ? { cor: p.cor1 as string } : {}) }, ...(p.serie2 ? [{ chave: 'custos', nome: 'Custos' }] : [])]}
          curva={p.curva as 'suave'} empilhado={!!p.empilhado} opacidadeTopo={Number(p.opacidadeTopo)} opacidadeBase={Number(p.opacidadeBase)} espessura={Number(p.espessura)} linha={!!p.linha}
          marcadores={!!p.marcadores} grade={p.grade as 'horizontal'} eixoY={!!p.eixoY} cruzeta={!!p.cruzeta} fadeBordas={!!p.fadeBordas} animacao={Number(p.animacao)} razao={Number(p.razao)} />;
      },
    },
  },
];

function fmtNumero(x: number, formato: string) {
  return formato === 'moeda' ? (x / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : formato === 'percentual' ? `${(x / 100).toFixed(1).replace('.', ',')}%` : x.toLocaleString('pt-BR');
}

function Grafico2(p: Partial<React.ComponentProps<typeof GraficoArea>>) {
  const dados = useMemo(() => gerarDados(3), []);
  return <GraficoArea dados={dados} series={[{ chave: 'receita', nome: 'Receita' }, { chave: 'custos', nome: 'Custos' }]} {...p} />;
}
