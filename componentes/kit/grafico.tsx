// GraficoArea — gráfico de área em SVG puro (sem visx, d3 nem motion). Inspirado na API do Area Chart do Bklit UI (MIT):
// várias séries, degradê, curva suave/linear/degrau, empilhado, marcadores, bordas que somem, cruzeta com ponto e painel,
// revelação da esquerda para a direita. Matemática das curvas e dos eixos em formato.ts (testada).
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { caminhoCurva, ticksBonitos, type Curva } from './formato';
import { cx } from './base';

export type Serie = { chave: string; nome?: string; cor?: string };
export type Dado = Record<string, number | string | Date>;

export function GraficoArea({
  dados, series, x = 'data', curva = 'suave', empilhado = false, opacidadeTopo = 0.4, opacidadeBase = 0, espessura = 2, linha = true,
  marcadores = false, grade = 'horizontal', ticksX = 5, ticksY = 4, eixoY = true, cruzeta = true, pontos = true, etiquetaData = true,
  fadeBordas = false, animacao = 1100, chaveAnimacao, razao = 2, legenda, formatarX, formatarValor, rotulo = 'Gráfico de área', className,
}: {
  dados: Dado[]; series: Serie[];
  /** Chave de `dados` com o eixo X (Date, número ou texto). */
  x?: string; curva?: Curva; empilhado?: boolean;
  /** Opacidade do preenchimento no topo e na base da área (degradê vertical). */
  opacidadeTopo?: number; opacidadeBase?: number; espessura?: number; linha?: boolean; marcadores?: boolean;
  grade?: 'horizontal' | 'vertical' | 'ambas' | 'nenhuma'; ticksX?: number; ticksY?: number; eixoY?: boolean;
  /** Linha vertical + ponto + painel ao passar o mouse, tocar ou usar as setas. */
  cruzeta?: boolean; pontos?: boolean; etiquetaData?: boolean;
  /** Preenchimento e linha somem nas pontas esquerda e direita. */
  fadeBordas?: boolean;
  /** Duração da revelação em ms; 0 = sem animação. */
  animacao?: number;
  /** Mude este valor para repetir a animação. */
  chaveAnimacao?: string | number;
  /** Largura ÷ altura (2 = 2:1). */
  razao?: number; legenda?: boolean;
  formatarX?: (v: Dado[string], i: number) => string; formatarValor?: (v: number) => string; rotulo?: string; className?: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const raiz = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [w, setW] = useState(0);
  const [idx, setIdx] = useState<number | null>(null);
  const [prog, setProg] = useState(animacao > 0 ? 0 : 1);

  useEffect(() => {
    const el = raiz.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el); setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const h = Math.max(140, Math.round(w / razao));
  const ml = eixoY ? 44 : 16, mr = 16, mt = 16, mb = 28;
  const iw = Math.max(1, w - ml - mr), ih = Math.max(1, h - mt - mb);
  const xs = useMemo(() => dados.map((d, i) => { const v = d[x]; return v instanceof Date ? v.getTime() : typeof v === 'number' ? v : i; }), [dados, x]);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const sx = (v: number) => ml + (x1 === x0 ? iw / 2 : ((v - x0) / (x1 - x0)) * iw);

  const camadas = useMemo(() => {
    const acc = dados.map(() => 0);
    return series.map((s) => {
      const baixo = empilhado ? acc.slice() : dados.map(() => 0);
      const alto = dados.map((d, i) => (empilhado ? acc[i] : 0) + (Number(d[s.chave]) || 0));
      if (empilhado) alto.forEach((v, i) => { acc[i] = v; });
      return { s, baixo, alto };
    });
  }, [dados, series, empilhado]);
  const ticks = ticksBonitos(Math.max(0, ...camadas.flatMap((c) => c.alto)), ticksY);
  const topo = ticks[ticks.length - 1] || 1;
  const sy = (v: number) => mt + ih - (v / topo) * ih;
  const corDe = (k: number) => series[k].cor ?? `var(--kw-serie-${(k % 5) + 1})`;

  const fmtX = formatarX ?? ((v: Dado[string]) => (v instanceof Date ? new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' }).format(v) : String(v)));
  const fmtEixo = formatarValor ?? ((v: number) => new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(v));
  const fmtTip = formatarValor ?? ((v: number) => v.toLocaleString('pt-BR'));

  // revelação da esquerda para a direita (o "clip-reveal"): quartic in-out
  useEffect(() => {
    if (!w) return;
    if (!animacao || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setProg(1); return; }
    let raf = 0, t0 = 0;
    setProg(0);
    const f = (t: number) => {
      t0 ||= t;
      const k = Math.min(1, (t - t0) / animacao);
      setProg(k < 0.5 ? 8 * k ** 4 : 1 - (-2 * k + 2) ** 4 / 2);
      if (k < 1) raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [chaveAnimacao, animacao, w > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const mover = (clientX: number) => {
    const r = svgRef.current?.getBoundingClientRect(); if (!r) return;
    const px = clientX - r.left;
    let melhor = 0;
    xs.forEach((v, i) => { if (Math.abs(sx(v) - px) < Math.abs(sx(xs[melhor]) - px)) melhor = i; });
    setIdx(melhor);
  };

  const nx = Math.min(ticksX, dados.length);
  const idxX = nx <= 1 ? [0] : Array.from({ length: nx }, (_, k) => Math.round((k * (dados.length - 1)) / (nx - 1)));
  const mostraLegenda = legenda ?? series.length > 1;
  const vert = grade === 'vertical' || grade === 'ambas', hori = grade === 'horizontal' || grade === 'ambas';
  const rotuloX = idx !== null ? fmtX(dados[idx][x], idx) : '';

  return (
    <div className={cx('kw-gr', className)} ref={raiz} role="group" aria-label={rotulo} tabIndex={cruzeta ? 0 : undefined}
      onKeyDown={(e) => {
        if (!cruzeta) return;
        if (e.key === 'ArrowRight') { e.preventDefault(); setIdx((i) => Math.min(dados.length - 1, (i ?? -1) + 1)); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); setIdx((i) => Math.max(0, (i ?? dados.length) - 1)); }
        if (e.key === 'Escape') setIdx(null);
      }} onBlur={() => setIdx(null)}>
      {w > 0 && (
        <div className="kw-gr-caixa" style={{ height: h }}>
          <svg ref={svgRef} width={w} height={h} aria-hidden>
            <defs>
              <clipPath id={`${uid}c`}><rect x={0} y={0} width={prog >= 1 ? w : ml + iw * prog} height={h} /></clipPath>
              {fadeBordas && (
                <>
                  <linearGradient id={`${uid}f`} gradientUnits="userSpaceOnUse" x1={ml} x2={ml + iw} y1={0} y2={0}>
                    <stop offset="0" stopColor="#000" /><stop offset="0.12" stopColor="#fff" /><stop offset="0.88" stopColor="#fff" /><stop offset="1" stopColor="#000" />
                  </linearGradient>
                  <mask id={`${uid}m`} maskUnits="userSpaceOnUse" x={0} y={0} width={w} height={h}><rect x={0} y={0} width={w} height={h} fill={`url(#${uid}f)`} /></mask>
                </>
              )}
              {series.map((_, k) => (
                <linearGradient key={k} id={`${uid}g${k}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" style={{ stopColor: corDe(k), stopOpacity: opacidadeTopo }} /><stop offset="1" style={{ stopColor: corDe(k), stopOpacity: opacidadeBase }} />
                </linearGradient>
              ))}
            </defs>
            {hori && ticks.map((t) => (
              <g key={t}>
                <line className="kw-gr-grade" x1={ml} x2={ml + iw} y1={sy(t)} y2={sy(t)} />
                {eixoY && <text className="kw-gr-texto" x={ml - 8} y={sy(t)} textAnchor="end" dominantBaseline="middle">{fmtEixo(t)}</text>}
              </g>
            ))}
            {!hori && eixoY && ticks.map((t) => <text key={t} className="kw-gr-texto" x={ml - 8} y={sy(t)} textAnchor="end" dominantBaseline="middle">{fmtEixo(t)}</text>)}
            {vert && idxX.map((i) => <line key={i} className="kw-gr-grade" x1={sx(xs[i])} x2={sx(xs[i])} y1={mt} y2={mt + ih} />)}
            <g clipPath={`url(#${uid}c)`} mask={fadeBordas ? `url(#${uid}m)` : undefined}>
              {camadas.map(({ s, baixo, alto }, k) => {
                const cima = alto.map((v, i) => [sx(xs[i]), sy(v)] as [number, number]);
                const base = baixo.map((v, i) => [sx(xs[i]), sy(v)] as [number, number]).reverse();
                const ln = caminhoCurva(cima, curva);
                return (
                  <g key={s.chave}>
                    <path d={`${ln}${caminhoCurva(base, curva).replace(/^M/, 'L')}Z`} fill={`url(#${uid}g${k})`} />
                    {linha && <path d={ln} fill="none" stroke={corDe(k)} strokeWidth={espessura} strokeLinejoin="round" strokeLinecap="round" />}
                    {marcadores && cima.map(([cx_, cy_], i) => <circle key={i} className="kw-gr-marcador" cx={cx_} cy={cy_} r={3.5} stroke={corDe(k)} strokeWidth={2} />)}
                  </g>
                );
              })}
            </g>
            {idx !== null && cruzeta && (
              <g>
                <line className="kw-gr-cruz" x1={sx(xs[idx])} x2={sx(xs[idx])} y1={mt} y2={mt + ih} />
                {pontos && camadas.map(({ s, alto }, k) => <circle key={s.chave} className="kw-gr-ponto" cx={sx(xs[idx])} cy={sy(alto[idx])} r={4.5} fill={corDe(k)} />)}
              </g>
            )}
            {idxX.map((i, n) => (
              <text key={i} className="kw-gr-texto" x={sx(xs[i])} y={h - 8} textAnchor={n === 0 ? 'start' : n === idxX.length - 1 && idxX.length > 1 ? 'end' : 'middle'}
                opacity={idx !== null && Math.abs(sx(xs[i]) - sx(xs[idx])) < 36 ? 0.15 : 1}>{fmtX(dados[i][x], i)}</text>
            ))}
            {cruzeta && <rect x={ml} y={mt} width={iw} height={ih} fill="transparent" style={{ touchAction: 'pan-y' }}
              onPointerMove={(e) => mover(e.clientX)} onPointerDown={(e) => mover(e.clientX)} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setIdx(null); }} />}
          </svg>
          {idx !== null && cruzeta && (
            <>
              {etiquetaData && <div className="kw-gr-pilula" style={{ left: `clamp(34px, ${sx(xs[idx])}px, ${w - 34}px)` }}>{rotuloX}</div>}
              <div className="kw-gr-painel kw-vidro" data-lado={sx(xs[idx]) > w / 2 ? 'esq' : 'dir'} style={{ left: sx(xs[idx]), top: mt }}>
                <strong>{rotuloX}</strong>
                {[...camadas].reverse().map(({ s }) => {
                  const k = series.indexOf(s);
                  return <div key={s.chave} className="kw-gr-linha"><i style={{ background: corDe(k) }} /><span>{s.nome ?? s.chave}</span><b className="kw-numeros">{fmtTip(Number(dados[idx][s.chave]) || 0)}</b></div>;
                })}
              </div>
            </>
          )}
        </div>
      )}
      {mostraLegenda && (
        <div className="kw-gr-legenda">{series.map((s, k) => <span key={s.chave}><i style={{ background: corDe(k) }} />{s.nome ?? s.chave}</span>)}</div>
      )}
      <div className="kw-sr" aria-live="polite">{idx !== null && `${rotuloX}: ${series.map((s) => `${s.nome ?? s.chave} ${fmtTip(Number(dados[idx][s.chave]) || 0)}`).join(', ')}`}</div>
    </div>
  );
}
