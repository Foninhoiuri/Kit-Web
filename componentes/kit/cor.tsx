// SeletorCor — matriz saturação × brilho (arrastar ou setas), barra de matiz, campo hex, conta-gotas e cores salvas.
// As salvas ficam no navegador (localStorage, chave `salvarEm`); "+" guarda a atual, "−" remove. Sem biblioteca.
import { useEffect, useId, useRef, useState } from 'react';
import { cx } from './base';
import { hexParaHsv, hexValido, hsvParaHex, type HSV } from './formato';

export const CORES_PADRAO = ['#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#00c7be', '#32ade6', '#007aff', '#5856d6', '#af52de', '#ff2d55', '#8e8e93', '#1c1c1e'];

function lerSalvas(chave: string, padrao: string[]): string[] {
  try { const t = localStorage.getItem(chave); const a = t && JSON.parse(t); if (Array.isArray(a)) return a.filter((c) => hexValido(String(c))); } catch { /* sem storage */ }
  return padrao;
}

export function SeletorCor({ valor, onChange, salvarEm = 'kw-cores', padroes = CORES_PADRAO, rotulo = 'Cor', conta_gotas = true, className }: {
  valor: string; onChange: (hex: string) => void; salvarEm?: string | null; padroes?: string[]; rotulo?: string; conta_gotas?: boolean; className?: string;
}) {
  const id = useId();
  const [hsv, setHsvEstado] = useState<HSV>(() => hexParaHsv(valor) ?? { h: 210, s: 1, v: 1 });
  const [texto, setTexto] = useState(hexValido(valor) ?? valor);
  const [salvas, setSalvas] = useState(() => (salvarEm ? lerSalvas(salvarEm, padroes) : padroes));
  const hex = hsvParaHex(hsv);
  const area = useRef<HTMLDivElement>(null);

  // valor vindo de fora (playground, outro componente): acompanha, mas preserva o matiz quando a cor é cinza/preta
  useEffect(() => {
    const n = hexParaHsv(valor);
    if (n && hsvParaHex(hsv) !== hexValido(valor)) { setHsvEstado((a) => ({ ...n, h: n.s === 0 || n.v === 0 ? a.h : n.h })); setTexto(hexValido(valor)!); }
  }, [valor]); // eslint-disable-line react-hooks/exhaustive-deps

  const muda = (n: HSV) => { setHsvEstado(n); const h = hsvParaHex(n); setTexto(h); onChange(h); };
  const persiste = (a: string[]) => { setSalvas(a); if (salvarEm) try { localStorage.setItem(salvarEm, JSON.stringify(a)); } catch { /* sem storage */ } };

  const arrasta = (e: React.PointerEvent) => {
    const r = area.current!.getBoundingClientRect();
    muda({ ...hsv, s: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), v: 1 - Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) });
  };
  const jaSalva = salvas.includes(hex);
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ');
  const temGotas = conta_gotas && typeof window !== 'undefined' && 'EyeDropper' in window;

  return (
    <div className={cx('kw-cor', className)} role="group" aria-label={rotulo}>
      <div ref={area} className="kw-cor-matriz" role="slider" tabIndex={0} style={{ '--h': hsv.h } as React.CSSProperties}
        aria-label="Saturação e brilho" aria-valuetext={`Saturação ${Math.round(hsv.s * 100)}%, brilho ${Math.round(hsv.v * 100)}%`} aria-valuenow={Math.round(hsv.s * 100)}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); arrasta(e); }}
        onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) arrasta(e); }}
        onKeyDown={(e) => {
          const d = e.shiftKey ? 0.1 : 0.01, k = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, d], ArrowDown: [0, -d] }[e.key];
          if (k) { e.preventDefault(); muda({ ...hsv, s: Math.min(1, Math.max(0, hsv.s + k[0])), v: Math.min(1, Math.max(0, hsv.v + k[1])) }); }
        }}>
        <span className="kw-cor-alca" style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: hex }} />
      </div>
      <input type="range" className="kw-cor-matiz" min={0} max={360} step={1} value={Math.round(hsv.h)} aria-label="Matiz"
        onChange={(e) => muda({ ...hsv, h: Number(e.target.value) })} />
      <div className="kw-cor-linha">
        <span className="kw-cor-previa" style={{ background: hex }} aria-hidden />
        <div className={cx('kw-caixa', texto && !hexValido(texto) && 'kw-invalido')}>
          <label htmlFor={id} className="kw-sr">Código hexadecimal</label>
          <span className="kw-prefixo">#</span>
          <input id={id} className="kw-entrada kw-numeros" spellCheck={false} autoComplete="off" maxLength={7} value={texto.replace(/^#/, '')}
            aria-invalid={texto !== '' && !hexValido(texto) ? true : undefined}
            onChange={(e) => {
              const t = e.target.value.replace(/[^0-9a-f]/gi, '');
              setTexto('#' + t);
              const ok = hexValido(t);
              if (ok && (t.length === 3 || t.length === 6)) { const n = hexParaHsv(ok)!; setHsvEstado({ ...n, h: n.s === 0 || n.v === 0 ? hsv.h : n.h }); onChange(ok); }
            }}
            onBlur={() => setTexto(hex)} />
        </div>
        {temGotas && (
          <button type="button" className="kw-icone-botao kw-cor-gotas" aria-label="Pegar cor da tela" onClick={async () => {
            try { const r = await new (window as unknown as { EyeDropper: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper().open(); const n = hexParaHsv(r.sRGBHex); if (n) muda(n); } catch { /* cancelou */ }
          }}><svg viewBox="0 0 24 24"><path d="M14 6l4 4M5 19l1-4 9-9a2.8 2.8 0 014 4l-9 9-5 1zM13 5l6 6" /></svg></button>
        )}
      </div>
      <p className="kw-dica kw-numeros">rgb({rgb})</p>
      <div className="kw-cor-salvas">
        <span className="kw-rotulo">Salvas</span>
        <div role="group" aria-label="Cores salvas">
          {salvas.map((c) => (
            <button key={c} type="button" className="kw-cor-amostra" style={{ background: c }} aria-label={`Usar ${c}`} aria-pressed={c === hex}
              onClick={() => { const n = hexParaHsv(c)!; muda({ ...n, h: n.s === 0 || n.v === 0 ? hsv.h : n.h }); }} />
          ))}
          <button type="button" className="kw-cor-amostra kw-cor-add" aria-label={jaSalva ? `Remover ${hex} das salvas` : `Salvar ${hex}`}
            onClick={() => persiste(jaSalva ? salvas.filter((c) => c !== hex) : [...salvas, hex])}>
            <svg viewBox="0 0 24 24">{jaSalva ? <path d="M5 12h14" /> : <path d="M5 12h14M12 5v14" />}</svg>
          </button>
        </div>
      </div>
    </div>
  );
}
