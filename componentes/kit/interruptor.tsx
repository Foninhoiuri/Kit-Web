// Interruptor completo: 6 estilos, 3 tamanhos, cor própria, carregando, desabilitado, rótulo dos dois lados.
// A linha inteira é o botão (alvo ≥ 44 px); a bolinha estica sob o dedo, como no iOS.
import { cx, type Base } from './base';

export type VarianteInterruptor = 'ios' | 'quadrado' | 'contorno' | 'solar' | 'simnao' | 'check';

export function Interruptor({
  rotulo, ligado, onChange, dica, className, disabled, variante = 'ios', tamanho = 'm', cor, carregando, lado = 'direita',
}: Omit<Base, 'erro' | 'rotulo'> & {
  /** Sem rótulo, o interruptor vira só a chave (passe `aria-label` pelo rótulo ou use dentro de outro texto). */
  rotulo?: string;
  ligado: boolean; onChange: (v: boolean) => void; disabled?: boolean;
  variante?: VarianteInterruptor; tamanho?: 'p' | 'm' | 'g'; cor?: string;
  /** Mostra o círculo girando na bolinha e ignora toques (ex.: salvando no servidor). */
  carregando?: boolean;
  /** Em que lado fica a chave: 'direita' (padrão, como nos ajustes do iOS) ou 'esquerda'. */
  lado?: 'direita' | 'esquerda';
}) {
  const chave = (
    <span className="kw-chave" data-variante={variante} data-tam={tamanho} data-carregando={carregando || undefined}
      style={cor ? ({ '--kw-chave-cor': cor } as React.CSSProperties) : undefined} aria-hidden>
      {variante === 'simnao' && <span className="kw-chave-texto">{ligado ? 'SIM' : 'NÃO'}</span>}
      <span className="kw-chave-bola">
        {variante === 'solar' && (
          <>
            <svg className="kw-sol" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" /></svg>
            <svg className="kw-lua" viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z" /></svg>
          </>
        )}
        {variante === 'check' && <svg className="kw-check" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
        {carregando && <span className="kw-chave-gira" />}
      </span>
    </span>
  );
  const texto = rotulo !== undefined && (
    <span className="kw-interruptor-texto">
      <span className="kw-interruptor-rotulo">{rotulo}</span>
      {dica && <span className="kw-dica">{dica}</span>}
    </span>
  );
  return (
    <button type="button" role="switch" aria-checked={ligado} aria-busy={carregando || undefined} disabled={disabled}
      className={cx('kw-interruptor', lado === 'esquerda' && 'kw-interruptor-esq', rotulo === undefined && 'kw-interruptor-solo', className)}
      onClick={() => { if (!carregando) onChange(!ligado); }}>
      {lado === 'esquerda' ? <>{chave}{texto}</> : <>{texto}{chave}</>}
    </button>
  );
}
