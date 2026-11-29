// Barra: progresso e deslizante são a mesma barra. Sem `onChange` ela só mostra (progresso, role=progressbar);
// com `onChange` ela se controla (arrastar, toque, setas, Home/End, PageUp/PageDown; role=slider). Também tem o
// formato circular (só mostra) e o indeterminado (sem `valor`). O valor rola pelo <Numero>.
import { useId, useRef, useState } from 'react';
import { cx } from './base';
import { Numero } from './numero';

export type VarianteBarra = 'barra' | 'circular';
const TAM = { p: 6, m: 10, g: 16 } as const;

export function Barra({
  valor, onChange, min = 0, max = 100, passo = 1, variante = 'barra', rotulo, dica, mostrarValor = true, tamanho = 'm', cor, listrado, formatar, className,
}: {
  /** Valor atual. Ausente = indeterminado (não se sabe quanto falta). */
  valor?: number;
  /** Com ele a barra é controlável (deslizante); sem ele só mostra (progresso). */
  onChange?: (v: number) => void;
  min?: number; max?: number; passo?: number; variante?: VarianteBarra; rotulo?: string; dica?: string;
  mostrarValor?: boolean; tamanho?: 'p' | 'm' | 'g'; cor?: string;
  /** Listras andando dentro do preenchimento (só mostra). */
  listrado?: boolean; formatar?: (v: number) => string; className?: string;
}) {
  const id = useId();
  const trilho = useRef<HTMLDivElement>(null);
  const [arrasta, setArrasta] = useState(false);
  const indet = valor === undefined;
  const v = indet ? min : Math.min(max, Math.max(min, valor));
  const f = max === min ? 0 : (v - min) / (max - min);
  const fmt = formatar ?? ((n: number) => (min === 0 && max === 100 ? `${Math.round(n)}%` : String(Math.round(n * 100) / 100).replace('.', ',')));
  const ativa = !!onChange && !indet && variante === 'barra';
  const estilo = { '--p': `${f * 100}%`, '--f': f, '--esp': `${TAM[tamanho]}px`, ...(cor ? { '--kw-prog-cor': cor } : {}) } as React.CSSProperties;
  const aria = { 'aria-valuemin': min, 'aria-valuemax': max, 'aria-valuenow': indet ? undefined : Number(v.toFixed(10)) } as const;

  const poe = (clientX: number) => {
    const r = trilho.current!.getBoundingClientRect();
    const frac = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    const n = Math.min(max, Math.max(min, Math.round((min + frac * (max - min) - min) / passo) * passo + min));
    onChange!(Number(n.toFixed(10)));
  };
  const muda = (n: number) => onChange!(Number(Math.min(max, Math.max(min, n)).toFixed(10)));

  if (variante === 'circular') {
    const d = 28 + TAM[tamanho] * 6, r = (d - TAM[tamanho]) / 2, c = 2 * Math.PI * r;
    return (
      <div className={cx('kw-prog-circ', className)} style={estilo} role="progressbar" aria-label={rotulo ?? 'Progresso'} {...aria}>
        <svg width={d} height={d} viewBox={`0 0 ${d} ${d}`} className={indet ? 'kw-prog-gira' : undefined}>
          <circle className="kw-prog-trilho" cx={d / 2} cy={d / 2} r={r} fill="none" strokeWidth={TAM[tamanho]} />
          <circle className="kw-prog-preench" cx={d / 2} cy={d / 2} r={r} fill="none" strokeWidth={TAM[tamanho]} strokeLinecap="round"
            strokeDasharray={c} strokeDashoffset={indet ? c * 0.72 : c * (1 - f)} transform={`rotate(-90 ${d / 2} ${d / 2})`} />
        </svg>
        {mostrarValor && !indet && <span className="kw-prog-centro"><Numero valor={fmt(v)} /></span>}
      </div>
    );
  }
  const barra = (
    <div ref={trilho} className="kw-prog-barra" data-indet={indet || undefined} data-listrado={listrado || undefined}
      {...(ativa ? {} : { role: 'progressbar', 'aria-label': rotulo ?? 'Progresso', ...aria })}>
      <div className="kw-prog-preench" />
    </div>
  );
  return (
    <div className={cx('kw-prog', ativa && 'kw-barra-ativa', className)} style={estilo}>
      {(rotulo || dica || (mostrarValor && !indet)) && (
        <div className="kw-campo-topo">
          <span className="kw-rotulo" id={`${id}-r`}>{rotulo}</span>
          {dica && <span className="kw-dica">{dica}</span>}
          {mostrarValor && !indet && <span className="kw-prog-valor"><Numero valor={fmt(v)} /></span>}
        </div>
      )}
      {ativa ? (
        <div className="kw-barra-area" role="slider" tabIndex={0} aria-labelledby={rotulo ? `${id}-r` : undefined} aria-label={rotulo ? undefined : 'Valor'}
          aria-valuetext={fmt(v)} {...aria} data-arrasta={arrasta || undefined}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setArrasta(true); poe(e.clientX); }}
          onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) poe(e.clientX); }}
          onPointerUp={() => setArrasta(false)} onPointerCancel={() => setArrasta(false)}
          onKeyDown={(e) => {
            const k: Record<string, number> = { ArrowRight: passo, ArrowUp: passo, ArrowLeft: -passo, ArrowDown: -passo, PageUp: passo * 10, PageDown: -passo * 10 };
            if (e.key in k) { e.preventDefault(); muda(v + k[e.key]); }
            else if (e.key === 'Home') { e.preventDefault(); muda(min); }
            else if (e.key === 'End') { e.preventDefault(); muda(max); }
          }}>
          {barra}
          <span className="kw-barra-polegar" aria-hidden />
        </div>
      ) : barra}
    </div>
  );
}
