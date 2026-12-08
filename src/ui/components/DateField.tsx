// UT-7-04: data sempre em dia/mês/ano, seja qual for o idioma do navegador. A pessoa digita só números e as
// barras aparecem; o botão abre o calendário do sistema. Para fora sai sempre aaaa-mm-dd, ou '' se inválida.
import { useId, useRef, useState } from 'react';
import { dateText, maskDate, readDate } from '@/application/format';
import { Icon } from './Icon';

export function DateField(p: {
  label: string;
  /** aaaa-mm-dd, ou '' quando o que está digitado não é uma data. */
  value: string;
  /** Datas depois desta são recusadas com `maxMessage`. */
  max?: string;
  maxMessage?: string;
  onChange: (v: string) => void;
  error?: string | undefined;
  /** Atalhos "Hoje" e "Ontem" abaixo do campo, a partir desta data. */
  shortcuts?: { today: string; yesterday: string };
}) {
  const id = useId();
  const calendario = useRef<HTMLInputElement>(null);
  const [texto, setTexto] = useState(dateText(p.value));
  const [tocado, setTocado] = useState(false);
  // Quando a data muda por fora (atalho, calendário, outro lançamento), o texto acompanha.
  const [visto, setVisto] = useState(p.value);
  if (p.value !== visto) {
    setVisto(p.value);
    const atual = readDate(texto);
    if (p.value && (!atual.ok || atual.date !== p.value)) setTexto(dateText(p.value));
  }

  const lida = readDate(texto);
  const passou = lida.ok && p.max !== undefined && lida.date > p.max;
  const proprio = !texto
    ? 'Digite a data.'
    : !lida.ok
      ? lida.reason
      : passou
        ? (p.maxMessage ?? 'Essa data ainda não chegou.')
        : undefined;
  // O erro de digitação só aparece depois de sair do campo ou de tentar salvar.
  const erro = p.error ?? (tocado ? proprio : undefined);

  const mudar = (t: string) => {
    const m = maskDate(t);
    setTexto(m);
    const r = readDate(m);
    p.onChange(r.ok ? r.date : '');
  };
  const escolher = (iso: string) => {
    setTexto(dateText(iso));
    setTocado(false);
    p.onChange(iso);
  };
  const abrir = () => {
    const c = calendario.current;
    if (!c) return;
    try {
      c.showPicker();
    } catch {
      c.focus();
    }
  };

  return (
    <div className={erro ? 'rz-field rz-field-error' : 'rz-field'}>
      <label className="rz-label" htmlFor={id}>
        {p.label}
      </label>
      <div className="rz-date">
        <input
          id={id}
          className="rz-input rz-num"
          inputMode="numeric"
          autoComplete="off"
          placeholder="dd/mm/aaaa"
          maxLength={10}
          value={texto}
          aria-invalid={erro ? 'true' : undefined}
          aria-describedby={`${id}-ajuda`}
          onChange={(e) => {
            mudar(e.target.value);
          }}
          onBlur={() => {
            setTocado(true);
          }}
        />
        <button
          type="button"
          className="rz-date-btn"
          aria-label={`Abrir calendário de ${p.label}`}
          onClick={abrir}
        >
          <Icon name="calendar" size={18} />
        </button>
        {/* O calendário do sistema, escondido: só serve para escolher com o dedo ou o mouse. */}
        <input
          ref={calendario}
          type="date"
          className="rz-date-native"
          tabIndex={-1}
          aria-hidden="true"
          value={p.value}
          max={p.max}
          onChange={(e) => {
            if (e.target.value) escolher(e.target.value);
          }}
        />
      </div>
      <span id={`${id}-ajuda`} className="rz-help" role={erro ? 'alert' : undefined}>
        {erro ?? 'dia/mês/ano'}
      </span>
      {p.shortcuts ? (
        <span className="rz-date-atalhos" role="group" aria-label={`Atalhos de ${p.label}`}>
          {(
            [
              ['Hoje', p.shortcuts.today],
              ['Ontem', p.shortcuts.yesterday],
            ] as const
          ).map(([rotulo, iso]) => (
            <button
              key={rotulo}
              type="button"
              className="rz-btn rz-btn-sm"
              aria-pressed={p.value === iso}
              onClick={() => {
                escolher(iso);
              }}
            >
              {rotulo}
            </button>
          ))}
        </span>
      ) : null}
    </div>
  );
}
