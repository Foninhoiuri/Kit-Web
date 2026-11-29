// Data e intervalo de datas: o mesmo calendário próprio (pt-BR), em popover. Valores 'AAAA-MM-DD' ou ''.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { dataPorExtenso, fecharHora, gradeDoMes, hojeIso, isoDe, mascaraHora, partesIso, somarDias, somarMinutos } from './formato';
import { Campo, cx, type Base } from './base';

type Limites = { min?: string; max?: string; locale?: string };

/** Calendário de um mês: setas navegam, PageUp/PageDown trocam o mês (Shift = ano), Esc fecha. */
function Calendario({ foco, setFoco, escolhido, inicio, fim, escolher, fechar, rotulo, min, max, locale = 'pt-BR', alinhar }: Limites & {
  foco: string; setFoco: (iso: string) => void; escolhido?: string; inicio?: string; fim?: string;
  escolher: (iso: string) => void; fechar: () => void; rotulo: string; alinhar: 'esq' | 'dir';
}) {
  const hoje = hojeIso();
  const caixa = useRef<HTMLDivElement>(null);
  const [ano, mes] = partesIso(foco);
  const fora = (iso: string) => !!((min && iso < min) || (max && iso > max));
  const trocarMes = (d: number) => {
    const [a, m, dia] = partesIso(foco);
    const alvo = new Date(Date.UTC(a, m + d, 1));
    const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
    setFoco(isoDe(alvo.getUTCFullYear(), alvo.getUTCMonth(), Math.min(dia, ultimo)));
  };
  useEffect(() => { caixa.current?.querySelector<HTMLButtonElement>(`[data-dia="${foco}"]`)?.focus(); }, [foco]);
  const semana = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(locale, { weekday: 'narrow', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 10, 1 + i))));
  const nomeMes = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(ano, mes, 1)));
  const [a, b] = inicio && fim ? [inicio, fim] : [inicio, inicio];

  return (
    <div
      ref={caixa} className={cx('kw-calendario kw-vidro', alinhar === 'dir' && 'kw-calendario-dir')} role="dialog" aria-label={rotulo}
      onKeyDown={(e) => {
        const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
        if (d) { e.preventDefault(); setFoco(somarDias(foco, d)); }
        if (e.key === 'PageUp') { e.preventDefault(); trocarMes(e.shiftKey ? -12 : -1); }
        if (e.key === 'PageDown') { e.preventDefault(); trocarMes(e.shiftKey ? 12 : 1); }
        if (e.key === 'Escape') { e.preventDefault(); fechar(); }
      }}
    >
      <div className="kw-calendario-topo">
        <span className="kw-calendario-mes" aria-live="polite">{nomeMes}</span>
        <button type="button" className="kw-icone-botao" aria-label="Mês anterior" onClick={() => trocarMes(-1)}><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6" /></svg></button>
        <button type="button" className="kw-icone-botao" aria-label="Próximo mês" onClick={() => trocarMes(1)}><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg></button>
      </div>
      <div className="kw-calendario-grade" role="grid">
        {semana.map((s, i) => <span key={i} className="kw-calendario-semana" aria-hidden>{s}</span>)}
        {gradeDoMes(ano, mes).map((iso, i) => {
          if (!iso) return <span key={i} />;
          const ponta = iso === a || iso === b;
          const meio = !!(a && b && iso > a && iso < b);
          return (
            <button
              key={iso} type="button" data-dia={iso} tabIndex={iso === foco ? 0 : -1} disabled={fora(iso)}
              className={cx('kw-dia', iso === hoje && 'kw-hoje', (iso === escolhido || ponta) && 'kw-escolhido', meio && 'kw-no-intervalo',
                a && b && a !== b && iso === a && 'kw-ponta-ini', a && b && a !== b && iso === b && 'kw-ponta-fim')}
              aria-pressed={iso === escolhido || ponta || meio}
              aria-label={dataPorExtenso(iso, locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              onClick={() => escolher(iso)}
            >
              {partesIso(iso)[2]}
            </button>
          );
        })}
      </div>
      <div className="kw-calendario-rodape">
        <button type="button" className="kw-texto-botao" disabled={fora(hoje)} onClick={() => escolher(hoje)}>Hoje</button>
        <button type="button" className="kw-texto-botao" onClick={fechar}>Fechar</button>
      </div>
    </div>
  );
}

/** Botão do campo + popover: abre com clique ou seta para baixo, fecha com Esc/clique fora, devolve o foco. */
function CampoComCalendario({ rotulo, dica, erro, className, texto, vazio, limpar, aoAbrir, children }: Base & {
  texto: string; vazio: boolean; limpar: () => void; aoAbrir: () => void;
  children: (p: { fechar: (devolverFoco?: boolean) => void; alinhar: 'esq' | 'dir' }) => ReactNode;
}) {
  const id = useId();
  const [aberto, setAberto] = useState(false);
  const [alinhar, setAlinhar] = useState<'esq' | 'dir'>('esq');
  const raiz = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const fechar = (devolverFoco = true) => { setAberto(false); if (devolverFoco) botao.current?.focus(); };
  const abrir = () => {
    const r = raiz.current?.getBoundingClientRect();
    setAlinhar(r && r.left + 320 > window.innerWidth - 8 ? 'dir' : 'esq'); // não vaza pela direita da tela
    aoAbrir(); setAberto(true);
  };
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => { if (!raiz.current?.contains(e.target as Node)) fechar(false); };
    document.addEventListener('pointerdown', fora);
    return () => document.removeEventListener('pointerdown', fora);
  }, [aberto]);
  return (
    <Campo id={id} rotulo={rotulo} dica={dica} erro={erro} className={className}>
      <div className="kw-data" ref={raiz}>
        <div className={cx('kw-caixa', erro && 'kw-invalido')}>
          <button
            ref={botao} id={id} type="button" className="kw-entrada kw-data-botao" aria-haspopup="dialog" aria-expanded={aberto}
            onClick={() => (aberto ? fechar() : abrir())}
            onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); abrir(); } }}
          >
            <svg className="kw-icone" viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg>
            <span className={cx('kw-numeros', vazio && 'kw-vazio')}>{texto}</span>
          </button>
          {!vazio && (
            <button type="button" className="kw-limpar" aria-label={`Limpar ${rotulo.toLowerCase()}`} onClick={limpar}>
              <svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17" /></svg>
            </button>
          )}
        </div>
        {aberto && children({ fechar, alinhar })}
      </div>
    </Campo>
  );
}

/** Uma data. Hoje marcado; min/max desabilitam dias. */
export function CampoData({ rotulo, valor, onChange, min, max, locale = 'pt-BR', dica, erro, className, placeholder = 'Escolher data', name }: Base & Limites & {
  valor: string; onChange: (iso: string) => void; placeholder?: string;
  /** Com ele o valor também vai no envio do formulário (FormData). */
  name?: string;
}) {
  const [foco, setFoco] = useState(valor || hojeIso());
  return (
    <>
    {name && <input type="hidden" name={name} value={valor} />}
    <CampoComCalendario
      rotulo={rotulo} dica={dica} erro={erro} className={className} vazio={!valor} limpar={() => onChange('')}
      texto={valor ? dataPorExtenso(valor, locale) : placeholder} aoAbrir={() => setFoco(valor || hojeIso())}
    >
      {({ fechar, alinhar }) => (
        <Calendario
          rotulo={rotulo} foco={foco} setFoco={setFoco} escolhido={valor} min={min} max={max} locale={locale} alinhar={alinhar}
          escolher={(iso) => { onChange(iso); fechar(); }} fechar={() => fechar()}
        />
      )}
    </CampoComCalendario>
    </>
  );
}

export type Intervalo = { inicio: string; fim: string };

/** Intervalo de datas: 1º toque = início, 2º = fim (se vier antes do início, trocam). O fim vazio = só início escolhido. */
export function CampoIntervalo({ rotulo, valor, onChange, min, max, locale = 'pt-BR', dica, erro, className, placeholder = 'Escolher período' }: Base & Limites & {
  valor: Intervalo; onChange: (v: Intervalo) => void; placeholder?: string;
}) {
  const [foco, setFoco] = useState(valor.inicio || hojeIso());
  const curta = (iso: string) => dataPorExtenso(iso, locale, { day: 'numeric', month: 'short' });
  const texto = !valor.inicio ? placeholder : !valor.fim || valor.fim === valor.inicio
    ? dataPorExtenso(valor.inicio, locale) : `${curta(valor.inicio)} – ${dataPorExtenso(valor.fim, locale)}`;
  const dias = valor.inicio && valor.fim ? Math.round((Date.parse(valor.fim) - Date.parse(valor.inicio)) / 864e5) + 1 : 0;
  return (
    <CampoComCalendario
      rotulo={rotulo} dica={dica ?? (dias > 1 ? `${dias} dias` : undefined)} erro={erro} className={className}
      vazio={!valor.inicio} limpar={() => onChange({ inicio: '', fim: '' })} texto={texto}
      aoAbrir={() => setFoco(valor.inicio || hojeIso())}
    >
      {({ fechar, alinhar }) => (
        <Calendario
          rotulo={rotulo} foco={foco} setFoco={setFoco} inicio={valor.inicio} fim={valor.fim} min={min} max={max} locale={locale} alinhar={alinhar}
          escolher={(iso) => {
            if (!valor.inicio || valor.fim) return onChange({ inicio: iso, fim: '' });
            const [i, f] = iso < valor.inicio ? [iso, valor.inicio] : [valor.inicio, iso];
            onChange({ inicio: i, fim: f }); fechar();
          }}
          fechar={() => fechar()}
        />
      )}
    </CampoComCalendario>
  );
}

/**
 * Hora de 24 h: digita-se só os números (830 vira 08:30), com teclado numérico no celular; as setas e os botões andam de
 * `passo` em `passo` minutos. Fecha em 'HH:MM' ao sair do campo; hora impossível volta à anterior.
 */
export function CampoHora({ rotulo, valor, onChange, passo = 5, dica, erro, className, name }: Base & {
  valor: string; onChange: (hora: string) => void; passo?: number;
  /** Com ele o valor também vai no envio do formulário (FormData). */
  name?: string;
}) {
  const id = useId();
  const [digitando, setDigitando] = useState<string | null>(null);
  const atual = (digitando && fecharHora(digitando)) || valor;
  const fechar = () => {
    if (digitando === null) return;
    if (digitando === '' || fecharHora(digitando)) onChange(fecharHora(digitando));
    setDigitando(null);
  };
  const andar = (min: number) => { setDigitando(null); onChange(somarMinutos(atual, min)); };
  return (
    <Campo id={id} rotulo={rotulo} dica={dica} erro={erro} className={className}>
      {name && <input type="hidden" name={name} value={digitando === '' ? '' : atual} />}
      <div className={cx('kw-caixa', erro && 'kw-invalido')}>
        <button type="button" className="kw-limpar" aria-label={`${passo} minutos antes`} onClick={() => andar(-passo)}><svg viewBox="0 0 24 24"><path d="M5 12h14" /></svg></button>
        <input
          id={id} className="kw-entrada kw-numeros kw-hora" inputMode="numeric" autoComplete="off" enterKeyHint="done" placeholder="00:00"
          value={digitando ?? valor} aria-invalid={erro ? true : undefined} aria-describedby={erro ? `${id}-erro` : undefined}
          onFocus={(e) => e.currentTarget.select()} onBlur={fechar} onChange={(e) => setDigitando(mascaraHora(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); andar(e.key === 'ArrowUp' ? passo : -passo); }
            if (e.key === 'Enter') fechar();
            if (e.key === 'Escape') setDigitando(null);
          }}
        />
        <button type="button" className="kw-limpar" aria-label={`${passo} minutos depois`} onClick={() => andar(passo)}><svg viewBox="0 0 24 24"><path d="M5 12h14M12 5v14" /></svg></button>
      </div>
    </Campo>
  );
}
