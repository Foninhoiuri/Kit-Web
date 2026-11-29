// BuscaAdicionar — busca que, se o item não existe, oferece "Adicionar “texto”". Padrão combobox (WAI-ARIA):
// ↑ ↓ navegam, Enter escolhe, Esc fecha. Sem acento e sem caixa na comparação ("acai" acha "Açaí").
import { useId, useMemo, useRef, useState } from 'react';
import { Campo, cx, type Base } from './base';

const norm = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();

export function BuscaAdicionar({ rotulo, opcoes, valor, onChange, onAdicionar, placeholder = 'Buscar…', textoAdicionar = (t) => `Adicionar “${t}”`, dica, className }: Base & {
  opcoes: string[]; valor: string; onChange: (v: string) => void;
  /** Chamado com o texto novo quando a pessoa escolhe "Adicionar". Sem ele, o botão de adicionar não aparece. */
  onAdicionar?: (texto: string) => void; placeholder?: string; textoAdicionar?: (texto: string) => string;
}) {
  const id = useId();
  const [q, setQ] = useState(valor);
  const [aberto, setAberto] = useState(false);
  const [ativo, setAtivo] = useState(0);
  const entrada = useRef<HTMLInputElement>(null);
  // Só filtra depois que a pessoa digita: ao reabrir com um item já escolhido, a lista inteira aparece.
  const [digitou, setDigitou] = useState(false);
  const filtro = digitou ? q : '';
  const achados = useMemo(() => opcoes.filter((o) => norm(o).includes(norm(filtro))), [opcoes, filtro]);
  const existe = opcoes.some((o) => norm(o) === norm(q));
  const podeAdicionar = !!onAdicionar && digitou && norm(q) !== '' && !existe;
  const linhas = [...achados.map((t) => ({ t, novo: false })), ...(podeAdicionar ? [{ t: q.trim(), novo: true }] : [])];

  const escolher = (l: { t: string; novo: boolean }) => {
    if (l.novo) onAdicionar?.(l.t);
    onChange(l.t); setQ(l.t); setAberto(false); setDigitou(false);
  };
  return (
    <Campo id={id} rotulo={rotulo} dica={dica} className={className}>
      <div className="kw-busca">
        <div className="kw-caixa">
          <svg className="kw-icone kw-busca-lupa" viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
          <input ref={entrada} id={id} className="kw-entrada" role="combobox" aria-expanded={aberto} aria-controls={`${id}-lista`} aria-autocomplete="list"
            aria-activedescendant={aberto && linhas[ativo] ? `${id}-o${ativo}` : undefined} autoComplete="off" placeholder={placeholder} value={q}
            onChange={(e) => { setQ(e.target.value); setDigitou(true); setAberto(true); setAtivo(0); }}
            onFocus={(e) => { setDigitou(false); setAberto(true); e.currentTarget.select(); }}
            onBlur={() => setTimeout(() => setAberto(false), 120)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setAberto(true); setAtivo((a) => Math.min(a + 1, linhas.length - 1)); }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setAtivo((a) => Math.max(a - 1, 0)); }
              else if (e.key === 'Enter' && aberto && linhas[ativo]) { e.preventDefault(); escolher(linhas[ativo]); }
              else if (e.key === 'Escape') setAberto(false);
            }} />
          {q && <button type="button" className="kw-limpar" aria-label="Limpar busca" onMouseDown={(e) => e.preventDefault()} onClick={() => { setQ(''); setDigitou(false); onChange(''); entrada.current?.focus(); }}>
            <svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17" /></svg></button>}
        </div>
        {aberto && (
          <ul id={`${id}-lista`} role="listbox" className="kw-busca-lista kw-vidro">
            {linhas.map((l, i) => (
              <li key={l.novo ? '__novo' : l.t} id={`${id}-o${i}`} role="option" aria-selected={!l.novo && l.t === valor}
                className={cx('kw-busca-op', i === ativo && 'kw-busca-ativa', l.novo && 'kw-busca-novo')}
                onMouseEnter={() => setAtivo(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => escolher(l)}>
                {l.novo && <svg viewBox="0 0 24 24"><path d="M5 12h14M12 5v14" /></svg>}
                <span>{l.novo ? textoAdicionar(l.t) : l.t}</span>
                {!l.novo && l.t === valor && <svg className="kw-busca-ok" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
              </li>
            ))}
            {linhas.length === 0 && <li className="kw-busca-vazio" role="presentation">Nada encontrado</li>}
          </ul>
        )}
      </div>
    </Campo>
  );
}
