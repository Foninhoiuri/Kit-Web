// Componentes do Kit Web: React puro, sem outra dependência. Copie a pasta `kit/` para o app
// (`python kitweb.py componentes --copiar <pasta>`) e importe `./kit/kit.css` uma vez.
// Regras de todos: rótulo visível, alvo de toque de 44 px, teclado completo, teclado certo no celular,
// cor de destaque em --kw-acento, tema claro/escuro automático (ou data-tema="claro|escuro").
import { useEffect, useId, useLayoutEffect, useRef } from 'react';
import { centavosParaTexto, digitosParaCentavos, limitar, simboloMoeda } from './formato';
import { Campo, cx, type Base } from './base';
export { CampoData, CampoHora, CampoIntervalo, type Intervalo } from './data';
export { Campo, type Base } from './base';
export { Interruptor, type VarianteInterruptor } from './interruptor';
export { Numero } from './numero';
export { Barra, type VarianteBarra } from './barra';
export { Spinner, Esqueleto, SPINNERS, type VarianteSpinner } from './spinner';
export { MedidorUso, type CategoriaUso, type VarianteMedidor } from './medidor';
export { Contador } from './contador';
export { BuscaAdicionar } from './busca';
export { Carrossel } from './carrossel';
export { SeletorCor, CORES_PADRAO } from './cor';
export { GraficoArea, type Serie, type Dado } from './grafico';

/**
 * Moeda estilo caixa registradora: os dígitos entram pela direita (1 → 0,01; 12345 → 123,45),
 * com milhar e centavos já formatados. Valor em centavos (inteiro) ou null quando vazio.
 */
export function CampoMoeda({ rotulo, valor, onChange, moeda = 'BRL', locale = 'pt-BR', dica, erro, className, placeholder = '0,00', autoFocus, name }: Base & {
  valor: number | null; onChange: (centavos: number | null) => void; moeda?: string; locale?: string; placeholder?: string; autoFocus?: boolean;
  /** Com ele o valor também vai no envio do formulário (FormData). */
  name?: string;
}) {
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  const texto = centavosParaTexto(valor, moeda, locale);
  const fimDoTexto = () => { const el = ref.current; if (el && document.activeElement === el) el.setSelectionRange(el.value.length, el.value.length); };
  useLayoutEffect(fimDoTexto, [texto]);
  return (
    <Campo id={id} rotulo={rotulo} dica={dica} erro={erro} className={className}>
      <div className={cx('kw-caixa', erro && 'kw-invalido')}>
        {name && <input type="hidden" name={name} value={valor ?? ''} />}
        <span className="kw-prefixo" aria-hidden>{simboloMoeda(moeda, locale)}</span>
        <input
          ref={ref} id={id} className="kw-entrada kw-numeros" inputMode="numeric" autoComplete="off" enterKeyHint="done"
          placeholder={placeholder} value={texto} autoFocus={autoFocus}
          aria-invalid={erro ? true : undefined} aria-describedby={erro ? `${id}-erro` : undefined}
          onChange={(e) => onChange(digitosParaCentavos(e.target.value))}
          onFocus={() => requestAnimationFrame(fimDoTexto)} onClick={fimDoTexto}
        />
        {valor !== null && (
          <button type="button" className="kw-limpar" aria-label={`Limpar ${rotulo.toLowerCase()}`} onClick={() => { onChange(null); ref.current?.focus(); }}>
            <svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17" /></svg>
          </button>
        )}
      </div>
    </Campo>
  );
}

export type Opcao<T extends string> = { valor: T; texto: string };

/** Controle segmentado (2 a 5 opções curtas): a pílula desliza até a escolhida; setas trocam. */
export function Segmentado<T extends string>({ rotulo, valor, onChange, opcoes, className }: Omit<Base, 'erro' | 'dica'> & {
  valor: T; onChange: (v: T) => void; opcoes: Opcao<T>[];
}) {
  const id = useId();
  const i = Math.max(0, opcoes.findIndex((o) => o.valor === valor));
  const ir = (n: number) => {
    const alvo = opcoes[(n + opcoes.length) % opcoes.length];
    onChange(alvo.valor);
    document.getElementById(`${id}-${alvo.valor}`)?.focus();
  };
  return (
    <div className={cx('kw-campo', className)}>
      <span className="kw-rotulo" id={id}>{rotulo}</span>
      <div className="kw-segmentado" role="radiogroup" aria-labelledby={id} style={{ '--n': opcoes.length, '--i': i } as React.CSSProperties}>
        <span className="kw-segmentado-pilula" aria-hidden />
        {opcoes.map((o, n) => (
          <button
            key={o.valor} id={`${id}-${o.valor}`} type="button" role="radio" aria-checked={n === i} tabIndex={n === i ? 0 : -1}
            className="kw-segmento" onClick={() => onChange(o.valor)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); ir(i + 1); }
              if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); ir(i - 1); }
            }}
          >
            {o.texto}
          </button>
        ))}
      </div>
    </div>
  );
}
