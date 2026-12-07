// Painel lateral (computador) e tela própria (celular) do design system, com <dialog> nativo:
// o navegador prende o foco, fecha com Esc e devolve o foco a quem abriu (Volume 08, seção 5).
import type { ReactNode } from 'react';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Icon } from './Icon';

const SAIDA_MS = 220;

/** Com redução de movimento, nada espera a animação. */
const semMovimento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Sheet({
  title,
  onClose,
  children,
  bottom,
  guard,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /**
   * Chamado antes de fechar pelo X ou pelo Esc. Devolve false para o painel ficar aberto: quem abriu
   * mostra a pergunta ("Descartar?") e fecha depois, se a pessoa quiser (D-058).
   */
  guard?: () => boolean;
  /** No celular sobe de baixo e ocupa só o que precisa (detalhe do lançamento, D-050). */
  bottom?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const saindo = useRef(false);
  // Fechar pela pessoa (X ou Esc): o painel sai animado e só então avisa quem abriu.
  // Fechar por quem abriu (depois de salvar) continua imediato.
  const fechar = useCallback(() => {
    const dialogo = ref.current;
    if (saindo.current) return;
    if (guard && !guard()) return;
    if (!dialogo || semMovimento()) {
      onClose();
      return;
    }
    saindo.current = true;
    dialogo.dataset['saindo'] = 'true';
    window.setTimeout(onClose, SAIDA_MS);
  }, [onClose, guard]);
  useEffect(() => {
    const dialogo = ref.current;
    const antes = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (dialogo && !dialogo.open) {
      dialogo.showModal();
      // O navegador põe o foco no primeiro botão (Fechar); num formulário, o foco vai para o primeiro campo.
      dialogo.querySelector<HTMLElement>('.rz-sheet-body :is(input, select, textarea)')?.focus();
    }
    return () => {
      dialogo?.close();
      antes?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={bottom ? 'rz-sheet rz-sheet-bottom' : 'rz-sheet'}
      aria-labelledby={id}
      onCancel={(e) => {
        // O seletor de arquivo fechado sem escolha também dispara "cancel", e ele sobe até aqui; só o Esc
        // do próprio painel fecha o painel.
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        fechar();
      }}
    >
      <div className="rz-sheet-head">
        <h2 id={id} className="rz-sheet-title">
          {title}
        </h2>
        <button type="button" className="rz-input-btn rz-sheet-close" aria-label="Fechar" onClick={fechar}>
          <Icon name="close" />
        </button>
      </div>
      <div className="rz-sheet-body">{children}</div>
    </dialog>
  );
}

/** Aviso curto depois de gravar de verdade (Volume 02, 7.3). Some sozinho e suave; leitor de tela anuncia. */
export function Toast({ message, onDone }: { message: string | null; onDone: () => void }) {
  // Guarda qual aviso está saindo: um aviso novo começa visível, sem precisar zerar nada.
  const [saindoDe, setSaindoDe] = useState<string | null>(null);
  const saindo = message !== null && saindoDe === message;
  useEffect(() => {
    if (!message) return;
    const t = window.setTimeout(() => {
      setSaindoDe(message);
    }, 4000);
    return () => {
      window.clearTimeout(t);
    };
  }, [message]);
  useEffect(() => {
    if (!saindo) return;
    const t = window.setTimeout(
      () => {
        // Zera para que a mesma mensagem, se vier de novo, apareça inteira.
        setSaindoDe(null);
        onDone();
      },
      semMovimento() ? 0 : 150,
    );
    return () => {
      window.clearTimeout(t);
    };
  }, [saindo, onDone]);
  return (
    <div className="rz-toast-area" role="status" aria-live="polite">
      {message ? (
        <div className={saindo ? 'rz-toast rz-toast-saindo' : 'rz-toast'}>
          <Icon name="check" size={18} />
          {message}
        </div>
      ) : null}
    </div>
  );
}

export interface SelectOption {
  readonly value: string;
  readonly label: string;
}

/** Lista de escolha nativa: funciona com teclado, leitor de tela e no celular sem código extra. */
export function SelectField(p: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: readonly SelectOption[];
  error?: string | undefined;
}) {
  const id = useId();
  return (
    <div className={p.error ? 'rz-field rz-field-error' : 'rz-field'}>
      <label className="rz-label" htmlFor={id}>
        {p.label}
      </label>
      <select
        id={id}
        className="rz-input rz-select"
        value={p.value}
        aria-invalid={p.error ? 'true' : undefined}
        aria-describedby={p.error ? `${id}-erro` : undefined}
        onChange={(e) => {
          p.onChange(e.target.value);
        }}
      >
        {p.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {p.error ? (
        <span id={`${id}-erro`} className="rz-help" role="alert">
          {p.error}
        </span>
      ) : null}
    </div>
  );
}

/** Data com o seletor nativo do navegador; o valor é aaaa-mm-dd e a tela mostra no formato local. */
export function DateField(p: {
  label: string;
  value: string;
  max?: string;
  onChange: (v: string) => void;
  error?: string | undefined;
}) {
  const id = useId();
  return (
    <div className={p.error ? 'rz-field rz-field-error' : 'rz-field'}>
      <label className="rz-label" htmlFor={id}>
        {p.label}
      </label>
      <input
        id={id}
        type="date"
        className="rz-input"
        value={p.value}
        max={p.max}
        aria-invalid={p.error ? 'true' : undefined}
        onChange={(e) => {
          p.onChange(e.target.value);
        }}
      />
      {p.error ? (
        <span className="rz-help" role="alert">
          {p.error}
        </span>
      ) : null}
    </div>
  );
}
