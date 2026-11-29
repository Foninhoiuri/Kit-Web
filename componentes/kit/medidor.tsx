// Medidor de uso — "a barra de memória do iPhone": quanto de uma capacidade cada coisa consome.
// Três jeitos de ver o mesmo dado: 'barra' (segmentos), 'pontos' (um ponto por unidade) e 'anel' (circular, arrastável).
//
// Portado, sem dependência, de dois componentes MIT:
//  · Context meter — Bencho (bencho.dev, licença MIT): variantes barra e pontos, o "compactar" e os comentários abaixo.
//  · Spending Ring — @dorianbaffier, KokonutUI (github.com/kokonut-labs/kokonutui, MIT): a variante anel.
// Troquei framer-motion pelo <Numero> do kit e os tokens do Bencho pelos --kw-* (ver medidor.css).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Numero } from './numero';
import { cx } from './base';

/* ══ Context meter ════════════════════════════════════════
   A model's context window as a field of dots, one per thousand
   tokens. Each kind of content fills its own band, column by column,
   in its own strength of ink, and the empty room is a faint grid.
   Point at a chip, or at any dot, and that kind lights while the rest
   fall back, and the big number rolls to its share. Compact folds the
   conversation down: its dots go out in a ripple from the far end,
   the bands after it close up, and the count rolls down with them.

   ── EVERY DOT IS AN INDEX ───────────────────────────────
   Dot i belongs to whichever kind's running total it falls inside,
   so a dot never moves: compacting changes which kind each index
   belongs to, and the colour change is the animation. A delay that
   grows along the indices that changed makes it a ripple rather
   than a cut.

   ── THE FIGURE ROLLS ────────────────────────────────────
   Aqui o número é o <Numero>: cada dígito é uma roda que gira até o
   valor, contada da direita, então um dígito que não mudou não mexe. */

export type CategoriaUso = { id: string; nome: string; valor: number; cor?: string };
export type VarianteMedidor = 'barra' | 'pontos' | 'anel';
export type CompactarUso = { categoria: string; para: number; rotulo?: string; desfazer?: string };

/** A mesma paleta do Arc ring, do Audio trim e do Traffic do Bencho: um salto claro de matiz a cada passo. */
const PALETA = ['#3d7bff', '#d77bf2', '#ff7a1a', '#ffbe1a', '#34c759', '#ff2d55', '#5ac8fa'];
/* mono: as categorias como força da tinta, a maior primeiro */
const FORCA = [100, 76, 54, 36, 22, 14, 10];

const fmtNum = (v: number, un: string) => `${v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}${un}`;

/* 20 dots across, each an exact 11 by 11 on a 3px gap, so every one is the same true square */
const COLS = 20, DOT = 11, GAP = 3, MAX_DOTS = 200;
/* the whole ripple fits inside the compact squeeze: every dot that changes has started by RIPPLE ms.
   1 rather than 0 for the first, since 0 reads as "unchanged" */
const RIPPLE = 220;
/* the bar's corners: OUTER at its two ends, INNER where pieces meet */
const OUTER = 6, INNER = 2;
const cantos = (primeiro: boolean, ultimo: boolean) => ({
  borderTopLeftRadius: primeiro ? OUTER : INNER, borderBottomLeftRadius: primeiro ? OUTER : INNER,
  borderTopRightRadius: ultimo ? OUTER : INNER, borderBottomRightRadius: ultimo ? OUTER : INNER,
});

export function MedidorUso({
  categorias, capacidade, unidade = 'K', titulo = 'Uso', variante = 'barra', monocromatico = false, compactar, formatar, className,
}: {
  categorias: CategoriaUso[]; capacidade: number; unidade?: string; titulo?: string;
  variante?: VarianteMedidor; monocromatico?: boolean;
  /** Botão que "dobra" uma categoria para outro valor (e desfaz). Ex.: compactar a conversa de 108,6K para 30,4K. */
  compactar?: CompactarUso;
  formatar?: (v: number) => string; className?: string;
}) {
  const fmt = formatar ?? ((v: number) => fmtNum(v, unidade));
  const [dobrado, setDobrado] = useState(false);
  const [quente, setQuente] = useState<string | null>(null);
  /* the swap only plays once Compact has been pressed: on first paint there is nothing to swap from */
  const [moveu, setMoveu] = useState(false);

  /* biggest first, as it stands before compacting: the order of the field, the bar and the chips alike.
     Fixed, so Compact shrinks the chat in place rather than reshuffling the bands */
  const ordem = useMemo(() => categorias.map((_, i) => i).sort((a, b) => categorias[b].valor - categorias[a].valor), [categorias]);
  const cor = (i: number) => (monocromatico
    ? `color-mix(in srgb, var(--kw-texto) ${FORCA[Math.min(ordem.indexOf(i), FORCA.length - 1)]}%, var(--kw-fundo-campo))`
    : categorias[i].cor ?? PALETA[i % PALETA.length]);
  const tamanhos = categorias.map((c) => (dobrado && compactar && c.id === compactar.categoria ? compactar.para : c.valor));
  const usado = tamanhos.reduce((a, b) => a + b, 0);

  /* the big number rolls toward whatever it is showing */
  const iQuente = quente ? categorias.findIndex((c) => c.id === quente) : -1;
  const alvo = iQuente >= 0 ? tamanhos[iQuente] : usado;

  /* which kind each dot is, before and after compacting: running totals. Both are fixed, so the dots that
     differ between them — and so the ripple's delays — are too */
  const pontos = useMemo(() => {
    const n = Math.min(MAX_DOTS, Math.round(capacidade));
    const porPonto = capacidade / n;
    const donos = (t: number[]) => {
      const out: (number | null)[] = [];
      ordem.forEach((ci) => { for (let j = 0; j < Math.round(t[ci] / porPonto) && out.length < n; j++) out.push(ci); });
      while (out.length < n) out.push(null);
      return out;
    };
    const antes = donos(categorias.map((c) => c.valor));
    const depois = donos(categorias.map((c) => (compactar && c.id === compactar.categoria ? compactar.para : c.valor)));
    const primeiro = antes.findIndex((o, i) => o !== depois[i]);
    const ultimo = antes.reduce<number>((l, o, i) => (o !== depois[i] ? i : l), primeiro);
    const atraso = antes.map((o, i) => (o !== depois[i] ? 1 + Math.round(((i - primeiro) / (ultimo - primeiro || 1)) * RIPPLE) : 0));
    return { antes, depois, atraso, n };
  }, [categorias, capacidade, compactar, ordem]);

  if (variante === 'anel') {
    return <AnelUso categorias={categorias} capacidade={capacidade} titulo={titulo} fmt={fmt} cor={cor} className={className} />;
  }

  const dono = dobrado ? pontos.depois : pontos.antes;
  const era = dobrado ? pontos.antes : pontos.depois;
  const nome = (i: number) => categorias[i].nome;
  const onda = moveu ? (dobrado ? 'a' : 'b') : undefined;

  return (
    <div className={cx('kw-med', className)} data-mono={monocromatico || undefined} onPointerLeave={() => setQuente(null)}>
      {/* only what reads at a glance: the name, and the one action */}
      <div className="kw-med-topo">
        <span className="kw-med-titulo">{titulo}</span>
        {compactar && (
          <button type="button" className="kw-med-acao" data-quiet={dobrado || undefined} onClick={() => { setMoveu(true); setDobrado((v) => !v); }}>
            {dobrado ? compactar.desfazer ?? 'Desfazer' : compactar.rotulo ?? 'Compactar'}
          </button>
        )}
      </div>
      <div className="kw-med-figura" aria-live="polite">
        <span className="kw-med-num"><Numero valor={fmt(alvo)} /></span>
        <span className="kw-med-de">{iQuente >= 0 ? nome(iQuente) : `de ${fmt(capacidade)}`}</span>
      </div>
      {variante === 'barra' ? (
        /* the bar: one segment per kind, as wide as its share, and the room left as a faint tail.
           ── COMPACT SQUEEZES, IT DOES NOT RESHUFFLE ──────────
           The order is the uncompacted one, biggest first, and it never changes: re-sorting made the chat and the
           files cross each other mid-move. The widths are real flex-grow transitions rather than a layout scale, so
           the corners stay true every frame; the chat gives a squeeze as it folds, and a softer one runs down the bar
           after it. `data-onda` flips a/b on every press, which is what restarts the keyframes. */
        <div className="kw-med-barra" aria-hidden data-onda={onda} onPointerLeave={() => setQuente(null)}>
          {ordem.map((ci, n) => (
            <i key={categorias[ci].id} className="kw-med-seg"
              data-esmaece={(quente !== null && categorias[ci].id !== quente) || undefined}
              /* the bar is one rounded shape cut into pieces: round at its two ends, nearly square where two pieces meet */
              style={{ flexGrow: tamanhos[ci], ...cantos(n === 0, false), background: cor(ci), '--onda': `${n * 55}ms`,
                '--cede': compactar && categorias[ci].id === compactar.categoria ? 0.78 : 0.93 } as React.CSSProperties}
              onPointerEnter={() => setQuente(categorias[ci].id)} />
          ))}
          <i className="kw-med-seg kw-med-sala" style={{ flexGrow: Math.max(0, capacidade - usado), ...cantos(false, true) }}
            data-esmaece={quente !== null || undefined} onPointerEnter={() => setQuente(null)} />
        </div>
      ) : (
        <div className="kw-med-grade" data-onda={onda} aria-hidden onPointerLeave={() => setQuente(null)}
          /* fixed tracks, not fractions: a fraction lands each column on its own sub-pixel, and neighbouring squares
             round to different sizes */
          style={{ gridTemplateRows: `repeat(${Math.ceil(pontos.n / COLS)}, ${DOT}px)`, gridTemplateColumns: `repeat(${COLS}, ${DOT}px)`, gap: GAP }}>
          {dono.map((o, i) => (
            <i
              /* a dot that changes kind is a new element, so its swap animation starts again; the rest keep theirs */
              key={moveu && pontos.atraso[i] ? `${i}${dobrado ? '+' : '-'}` : i}
              className="kw-med-ponto"
              data-troca={moveu && pontos.atraso[i] ? (o === null ? 'esvazia' : 'enche') : undefined}
              data-esmaece={(quente !== null && (o === null || categorias[o].id !== quente)) || undefined}
              style={{
                ...(o === null ? {} : { background: cor(o) }),
                ...(pontos.atraso[i] ? { transitionDelay: `${pontos.atraso[i]}ms`, animationDelay: `${pontos.atraso[i]}ms`,
                  '--era': era[i] === null ? 'var(--kw-vazio)' : cor(era[i]!), '--agora': o === null ? 'var(--kw-vazio)' : cor(o) } : {}),
              } as React.CSSProperties}
              onPointerEnter={() => setQuente(o === null ? null : categorias[o].id)} />
          ))}
        </div>
      )}
      <div className="kw-med-chips" onPointerLeave={() => setQuente(null)}>
        {ordem.map((ci) => (
          <button key={categorias[ci].id} type="button" className="kw-med-chip" data-on={quente === categorias[ci].id || undefined}
            onPointerEnter={() => setQuente(categorias[ci].id)} onFocus={() => setQuente(categorias[ci].id)} onBlur={() => setQuente(null)}>
            <i className="kw-med-amostra" style={{ background: cor(ci) }} />{categorias[ci].nome}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ══ Anel — Spending Ring (KokonutUI, MIT) ═══════════════
   Arraste para girar: o anel é uma mola amortecida e, ao soltar, a velocidade projeta onde ele vai parar,
   então um "flick" cai numa categoria com um pequeno tranco. Toque numa fatia para escolhê-la; setas giram.
   O que está sob a seta no topo é o que o centro mostra. */
const SIZE = 240, C = SIZE / 2, R = 90, STROKE = 22;
/* Degrees left empty between categories. */
const FOLGA = 2.4;
/* Spring for the ring's angle: rate in rad/s and damping ratio. A touch under critical so a flick settles onto its
   category with a small give. */
const TAXA = 11, AMORT = 0.78;
/* How far ahead a flick is projected when choosing where it lands, in seconds. */
const PROJETA = 0.2;
/* Movement under this many pixels is a tap, not a spin. */
const TOQUE = 5;

/** Wraps an angle into -180..180. */
const volta = (g: number) => ((((g + 180) % 360) + 360) % 360) - 180;
/** A point on the ring, with 0° at the top and angles running clockwise. */
function polar(g: number, r = R) { const a = (g * Math.PI) / 180; return [C + r * Math.sin(a), C - r * Math.cos(a)] as const; }
function arco(de: number, ate: number) {
  const [x0, y0] = polar(de), [x1, y1] = polar(ate);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${R} ${R} 0 ${ate - de > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}
/** The category whose slice covers an angle on the ring. */
function fatiaEm(spans: { de: number; ate: number }[], g: number) {
  const a = ((g % 360) + 360) % 360;
  const i = spans.findIndex((s) => a >= s.de && a < s.ate);
  return i === -1 ? 0 : i;
}
/** One step of a damped spring, in small slices for stability. */
function molaPasso(e: { a: number; v: number }, alvo: number, dt: number) {
  const fatias = Math.ceil(dt / (1 / 240)), h = dt / fatias;
  for (let i = 0; i < fatias; i++) {
    e.v += (-TAXA * TAXA * (e.a - alvo) - 2 * AMORT * TAXA * e.v) * h;
    e.a += e.v * h;
  }
  return Math.abs(e.a - alvo) < 0.05 && Math.abs(e.v) < 2;
}

function AnelUso({ categorias, capacidade, titulo, fmt, cor, className }: {
  categorias: CategoriaUso[]; capacidade: number; titulo: string; fmt: (v: number) => string; cor: (i: number) => string; className?: string;
}) {
  const usado = categorias.reduce((s, c) => s + c.valor, 0);
  /* o que sobra da capacidade vira uma fatia "Livre", neutra */
  const itens = useMemo(() => (capacidade > usado ? [...categorias, { id: '_livre', nome: 'Livre', valor: capacidade - usado }] : categorias), [categorias, capacidade, usado]);
  const corDe = (i: number) => (itens[i].id === '_livre' ? 'color-mix(in srgb, var(--kw-texto-2) 30%, transparent)' : cor(i));
  const total = itens.reduce((s, c) => s + c.valor, 0);
  const spans = useMemo(() => {
    let at = 0;
    return itens.map((c) => { const varre = total ? (c.valor / total) * 360 : 360 / itens.length; const s = { de: at, ate: at + varre, meio: at + varre / 2 }; at += varre; return s; });
  }, [itens, total]);

  const [sel, setSel] = useState(0);
  const [arrastando, setArrastando] = useState(false);
  const anelRef = useRef<SVGGElement>(null);
  const selRef = useRef(0);
  /* The ring turns so the selected slice sits under the marker at the top. */
  const sim = useRef({ a: -(spans[0]?.meio ?? 0), v: 0, alvo: -(spans[0]?.meio ?? 0), raf: 0, ultimo: 0,
    /* While a flick coasts, the readout follows whatever passes the marker. */
    desliza: false, drag: null as null | { id: number; angulo: number; t: number; moveu: number; x: number; y: number } });

  const pinta = useCallback(() => { anelRef.current?.setAttribute('transform', `rotate(${sim.current.a.toFixed(3)} ${C} ${C})`); }, []);
  /** Show whichever slice is under the marker right now. */
  const segue = useCallback(() => {
    const i = fatiaEm(spans, -sim.current.a);
    if (i !== selRef.current) { selRef.current = i; setSel(i); }
  }, [spans]);
  const tick = useCallback((agora: number) => {
    const s = sim.current; s.raf = 0;
    if (s.drag) return;
    const dt = s.ultimo ? Math.min((agora - s.ultimo) / 1000, 1 / 30) : 1 / 60;
    s.ultimo = agora;
    const e = { a: s.a, v: s.v };
    const parou = molaPasso(e, s.alvo, dt);
    s.a = parou ? s.alvo : e.a; s.v = parou ? 0 : e.v;
    pinta();
    if (s.desliza) segue();
    if (parou) { s.ultimo = 0; s.desliza = false; } else s.raf = requestAnimationFrame(tick);
  }, [pinta, segue]);
  /** Turn the ring to a slice, the short way round from where it would come to rest on its own (a flick keeps going the way it was thrown). */
  const girarPara = useCallback((i: number, repouso = sim.current.a, desliza = false) => {
    const s = sim.current;
    const meta = -(spans[i]?.meio ?? 0);
    s.alvo = repouso + volta(meta - repouso);
    s.desliza = desliza;
    if (!desliza) { selRef.current = i; setSel(i); }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { s.a = s.alvo; s.v = 0; s.desliza = false; pinta(); segue(); return; }
    if (!s.raf) { s.ultimo = 0; s.raf = requestAnimationFrame(tick); }
  }, [pinta, spans, tick, segue]);

  /* New data keeps the same slice under the marker. */
  useEffect(() => {
    const s = sim.current;
    const i = Math.max(0, Math.min(selRef.current, spans.length - 1));
    const meta = -(spans[i]?.meio ?? 0);
    if (Math.abs(volta(meta - s.alvo)) < 0.001) return;
    s.a = meta; s.alvo = meta; s.v = 0; selRef.current = i; setSel(i); pinta();
  }, [spans, pinta]);
  useEffect(() => () => cancelAnimationFrame(sim.current.raf), []);

  const anguloDe = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return (Math.atan2(e.clientX - r.left - r.width / 2, -(e.clientY - r.top - r.height / 2)) * 180) / Math.PI;
  };
  const aoPressionar = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = sim.current;
    if (s.drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    cancelAnimationFrame(s.raf); s.raf = 0; s.v = 0;
    s.drag = { id: e.pointerId, angulo: anguloDe(e), t: e.timeStamp, moveu: 0, x: e.clientX, y: e.clientY };
  };
  const aoMover = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = sim.current, d = s.drag;
    if (!d || d.id !== e.pointerId) return;
    d.moveu = Math.max(d.moveu, Math.hypot(e.clientX - d.x, e.clientY - d.y));
    if (d.moveu < TOQUE) return;
    const ang = anguloDe(e), delta = volta(ang - d.angulo), dt = Math.max((e.timeStamp - d.t) / 1000, 1 / 240);
    s.a += delta;
    /* Smoothed angular speed, for the flick on release. */
    s.v = s.v * 0.6 + (delta / dt) * 0.4;
    d.angulo = ang; d.t = e.timeStamp;
    setArrastando(true); pinta(); segue();
  };
  const soltar = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = sim.current, d = s.drag;
    if (!d || d.id !== e.pointerId) return;
    s.drag = null; setArrastando(false);
    if (d.moveu < TOQUE) {
      /* A tap on the ring picks the slice under the finger; the middle is only a readout. */
      const r = e.currentTarget.getBoundingClientRect();
      const dist = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2);
      if (dist > ((R - STROKE) / SIZE) * r.width) girarPara(fatiaEm(spans, anguloDe(e) - s.a));
      return;
    }
    /* A stale drag (held still before letting go) has no flick left in it. */
    if (e.timeStamp - d.t > 80) s.v = 0;
    s.v = Math.max(-1440, Math.min(1440, s.v));
    const repouso = s.a + s.v * PROJETA;
    girarPara(fatiaEm(spans, -repouso), repouso, true);
  };
  const teclas = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const passo: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    let prox: number | null = null;
    if (e.key in passo) prox = (sel + passo[e.key] + itens.length) % itens.length;
    else if (e.key === 'Home') prox = 0;
    else if (e.key === 'End') prox = itens.length - 1;
    if (prox !== null) { e.preventDefault(); girarPara(prox); }
  };

  const atual = itens[sel];
  const parte = total && atual ? (atual.valor / total) * 100 : 0;
  return (
    <div className={cx('kw-med kw-anel', className)}>
      <div className="kw-med-topo">
        <span className="kw-med-titulo">{titulo}</span>
        <span className="kw-med-de"><Numero valor={fmt(usado)} /> de {fmt(capacidade)}</span>
      </div>
      <div className="kw-anel-roda" data-arrastando={arrastando || undefined} role="slider" tabIndex={0}
        aria-label="Uso por categoria. Use as setas para girar o anel." aria-valuemin={1} aria-valuemax={itens.length} aria-valuenow={sel + 1}
        aria-valuetext={atual ? `${atual.nome}, ${fmt(atual.valor)}` : ''}
        onKeyDown={teclas} onLostPointerCapture={soltar} onPointerCancel={soltar} onPointerDown={aoPressionar} onPointerMove={aoMover} onPointerUp={soltar}>
        <svg aria-hidden viewBox={`0 0 ${SIZE} ${SIZE}`}>
          <g ref={anelRef} transform={`rotate(${sim.current.a} ${C} ${C})`}>
            {spans.map((sp, i) => (
              <path key={itens[i].id} className="kw-anel-fatia" data-on={i === sel || undefined} d={arco(sp.de + FOLGA / 2, sp.ate - FOLGA / 2)}
                fill="none" stroke={corDe(i)} strokeWidth={i === sel ? STROKE + 8 : STROKE} />
            ))}
          </g>
          {/* The marker the ring turns slices to. */}
          <path className="kw-anel-marca" d={`M${C - 5} 2 L${C + 5} 2 L${C} 8 Z`} />
        </svg>
        <div className="kw-anel-centro">
          <div key={atual?.id} className="kw-anel-leitura">
            <p className="kw-anel-nome"><i style={{ background: corDe(sel) }} />{atual?.nome}</p>
            <p className="kw-anel-valor">{atual ? fmt(atual.valor) : ''}</p>
            <p className="kw-anel-parte">{Math.round(parte)}% do total</p>
          </div>
        </div>
      </div>
      <ul className="kw-anel-lista">
        {itens.map((c, i) => (
          <li key={c.id}>
            <button type="button" aria-pressed={i === sel} data-on={i === sel || undefined} onClick={() => girarPara(i)}>
              <i style={{ background: corDe(i) }} /><span>{c.nome}</span><b>{fmt(c.valor)}</b>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
