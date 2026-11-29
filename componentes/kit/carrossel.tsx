// Carrossel: trilho com scroll-snap nativo (dedo e roda do mouse funcionam de graça), setas, pontos, autoplay e volta ao início.
// Itens por vista de 1 a 4. Sem biblioteca: a posição vem do scrollLeft e as setas chamam scrollTo.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { cx } from './base';

export function Carrossel({ itens, porVista = 1, espaco = 12, setas = true, pontos = true, autoplay = 0, loop = true, rotulo = 'Carrossel', className }: {
  itens: ReactNode[]; porVista?: number; espaco?: number; setas?: boolean; pontos?: boolean;
  /** Milissegundos entre os slides; 0 desliga. Pausa com o mouse ou o foco em cima e some com "reduzir movimento". */
  autoplay?: number; loop?: boolean; rotulo?: string; className?: string;
}) {
  const trilho = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const [pausa, setPausa] = useState(false);
  const posicoes = Math.max(1, itens.length - porVista + 1);

  const passo = useCallback(() => {
    const el = trilho.current, f = el?.children[1] as HTMLElement | undefined;
    return el && f ? (el.children[1] as HTMLElement).offsetLeft - (el.children[0] as HTMLElement).offsetLeft : el?.clientWidth ?? 1;
  }, []);
  // Durante a rolagem suave disparada por seta/ponto, o scroll passa por posições intermediárias: sem isto os pontos piscavam.
  const rolando = useRef<ReturnType<typeof setTimeout>>(undefined);
  const ir = useCallback((n: number) => {
    const alvo = loop ? (n + posicoes) % posicoes : Math.min(posicoes - 1, Math.max(0, n));
    clearTimeout(rolando.current);
    rolando.current = setTimeout(() => { rolando.current = undefined; }, 700);
    trilho.current?.scrollTo({ left: alvo * passo(), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    setI(alvo);
  }, [loop, posicoes, passo]);

  useEffect(() => {
    if (!autoplay || pausa || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => ir(i + 1), autoplay);
    return () => clearInterval(t);
  }, [autoplay, pausa, i, ir]);

  return (
    <div className={cx('kw-car', className)} role="region" aria-roledescription="carrossel" aria-label={rotulo}
      onMouseEnter={() => setPausa(true)} onMouseLeave={() => setPausa(false)} onFocusCapture={() => setPausa(true)} onBlurCapture={() => setPausa(false)}
      onKeyDown={(e) => { if (e.key === 'ArrowRight') { e.preventDefault(); ir(i + 1); } if (e.key === 'ArrowLeft') { e.preventDefault(); ir(i - 1); } }}>
      <div className="kw-car-trilho" ref={trilho} tabIndex={0} style={{ gap: espaco, '--por': porVista, '--esp': `${espaco}px` } as React.CSSProperties}
        onScroll={(e) => { if (!rolando.current) setI(Math.min(posicoes - 1, Math.round(e.currentTarget.scrollLeft / passo()))); }}>
        {itens.map((it, n) => (
          <div key={n} className="kw-car-item" role="group" aria-roledescription="slide" aria-label={`${n + 1} de ${itens.length}`}>{it}</div>
        ))}
      </div>
      {setas && posicoes > 1 && (
        <>
          <button type="button" className="kw-car-seta kw-car-ant" aria-label="Anterior" disabled={!loop && i === 0} onClick={() => ir(i - 1)}><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6" /></svg></button>
          <button type="button" className="kw-car-seta kw-car-prox" aria-label="Próximo" disabled={!loop && i === posicoes - 1} onClick={() => ir(i + 1)}><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg></button>
        </>
      )}
      {pontos && posicoes > 1 && (
        <div className="kw-car-pontos" role="group" aria-label="Escolher slide">
          {Array.from({ length: posicoes }, (_, n) => (
            <button key={n} type="button" aria-label={`Ir para ${n + 1}`} aria-current={n === i || undefined} onClick={() => ir(n)} />
          ))}
        </div>
      )}
    </div>
  );
}
