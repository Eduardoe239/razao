// Novo lançamento, edição e duplicar (LAN-001 a LAN-008, LAN-010; J-02). A categoria sugerida pela regra
// já vem escolhida e sempre pode ser trocada (CAT-003). Clique duplo grava uma vez só (LAN-012).
// I-01b (D-058): categoria começa vazia, valor por extenso, erro junto ao campo com foco nele, data em
// dia/mês/ano e "Descartar?" ao fechar com algo preenchido.
import { useEffect, useRef, useState } from 'react';
import { categoryName, categoryOptions, recentCategories } from '@/application/entry-list';
import { moneyInWords } from '@/application/extenso';
import type { FlowEntryInput, FlowRow } from '@/application/entry-ops';
import { parseTags } from '@/application/entry-ops';
import type { Suggester } from '@/application/ai';
import { messageFor } from '@/application/errors';
import { formatBRL, readMoney, shiftDate } from '@/application/format';
import type { Category } from '@/application/model';
import { workspaceLabel } from '@/application/model';
import type { VaultSession, WorkspaceView } from '@/application/session';
import { TransferForm } from '../accounts/AccountForms';
import { Alert, Badge, Button, MoneyField, TextField } from '../components/ds';
import { DateField, SelectField } from '../components/Sheet';
import type { Parte } from './EntrySplit';
import { EntrySplit } from './EntrySplit';
import { EntryCategory } from './EntryCategory';

type Tipo = 'despesa' | 'receita' | 'transferencia';

export interface EntryFormProps {
  readonly session: VaultSession;
  readonly view: WorkspaceView;
  readonly categories: readonly Category[];
  readonly rows: readonly FlowRow[];
  /** Sem `row`: novo. Com `row` e `duplicate`: cópia com a data de hoje. Com `row`: edição. */
  readonly row?: FlowRow | undefined;
  readonly duplicate?: boolean;
  readonly onDone: (message: string) => void;
  /** Sugestão de categoria (regras e Razão IA nível 1), montada uma vez por quem abre o formulário. */
  readonly suggest: Suggester;
  /** Avisa quem abriu se há algo preenchido, para perguntar antes de descartar (UT-4-03, UT-2-12). */
  readonly onDirty?: (sujo: boolean) => void;
}

const centavos = (c: number) => formatBRL(c).replace(/^R\$\s/, '');

export function EntryForm(p: EntryFormProps) {
  const { session, view, categories, row } = p;
  const ws = view.workspace.id;
  const editando = row !== undefined && !p.duplicate;
  const contas = view.accounts.filter((a) => !a.account.archived || a.account.id === row?.accountId);
  const [tipo, setTipo] = useState<Tipo>(row?.kind ?? 'despesa');
  const kind = tipo === 'receita' ? 'receita' : 'despesa';
  const opcoes = categoryOptions(categories, kind);
  const inicialCat = row?.parts.length === 1 ? (row.parts[0]?.categoryId ?? '') : '';
  const [valor, setValor] = useState(row ? centavos(row.amountCents) : '');
  const [descricao, setDescricao] = useState(row?.description ?? '');
  // UT-2-01: lançamento novo começa sem categoria; a sugestão da regra ou da IA aparece ao digitar.
  const [categoria, setCategoria] = useState(inicialCat);
  const [catTocada, setCatTocada] = useState(row !== undefined);
  const [dividido, setDividido] = useState((row?.parts.length ?? 0) > 1);
  const [partes, setPartes] = useState<Parte[]>(
    row && row.parts.length > 1
      ? row.parts.map((x) => ({ categoryId: x.categoryId, valor: centavos(x.amountCents) }))
      : [
          { categoryId: '', valor: '' },
          { categoryId: '', valor: '' },
        ],
  );
  const [conta, setConta] = useState(row?.accountId ?? contas[0]?.account.id ?? '');
  const hoje = view.asOf as string;
  const [data, setData] = useState(row && !p.duplicate ? (row.date as string) : hoje);
  const [status, setStatus] = useState(row && !p.duplicate ? row.status : 'realizado');
  const [tags, setTags] = useState(row?.tags.join(', ') ?? '');
  const [nota, setNota] = useState(row?.note ?? '');
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erro, setErro] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const op = useRef<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const [tentativa, setTentativa] = useState(0);
  const [ligouDivisao, setLigouDivisao] = useState(false);

  // CAT-003 e IA-001: regra da pessoa, histórico ou palavras, só enquanto ela não escolheu a categoria sozinha.
  const sugerida =
    !catTocada && !dividido && tipo !== 'transferencia' && descricao.trim()
      ? p.suggest(descricao, kind)
      : undefined;
  const categoriaFinal = sugerida?.categoryId ?? categoria;

  /** Ao trocar entre entrada e saída, a categoria volta a ficar vazia (receita só oferece receita). */
  const mudarTipo = (novo: Tipo) => {
    setTipo(novo);
    const k = novo === 'receita' ? 'receita' : 'despesa';
    if (k !== kind) {
      setCategoria('');
      setCatTocada(false);
    }
  };

  // Algo foi preenchido ou mudou desde que o formulário abriu?
  const retrato = JSON.stringify([
    tipo,
    valor,
    descricao,
    categoria,
    dividido,
    partes,
    conta,
    data,
    status,
    tags,
    nota,
  ]);
  const [inicial] = useState(retrato);
  const sujo = retrato !== inicial && !busy;
  const { onDirty } = p;
  useEffect(() => {
    onDirty?.(sujo);
  }, [sujo, onDirty]);

  // UT-4-02: depois de tentar salvar com erro, o foco vai para o primeiro campo com problema.
  useEffect(() => {
    if (!tentativa) return;
    form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [tentativa]);

  const total = readMoney(valor);
  const somaPartes = partes.reduce((s, x) => {
    const v = readMoney(x.valor);
    return s + (v.ok ? v.cents : 0);
  }, 0);
  const falta = total.ok ? total.cents - somaPartes : 0;

  const enviar = async () => {
    if (busy) return;
    const e: Record<string, string> = {};
    if (!total.ok) e['valor'] = valor.trim() ? total.reason : 'Digite o valor.';
    if (!conta) e['conta'] = 'Escolha a conta.';
    if (!dividido && !categoriaFinal) e['categoria'] = 'Escolha a categoria.';
    if (!data) e['data'] = 'Digite a data como dia/mês/ano.';
    else if (status === 'realizado' && data > hoje) e['data'] = 'Data futura só como A vencer.';
    if (dividido) {
      partes.forEach((x, i) => {
        const v = readMoney(x.valor);
        if (!x.categoryId) e[`cat${String(i)}`] = 'Escolha a categoria.';
        if (!v.ok) e[`val${String(i)}`] = x.valor.trim() ? v.reason : 'Digite o valor.';
      });
      if (new Set(partes.map((x) => x.categoryId)).size !== partes.length) {
        e['partes'] = 'Cada categoria aparece uma vez só na divisão.';
      } else if (total.ok && falta !== 0) {
        e['partes'] =
          falta > 0 ? `Falta distribuir ${formatBRL(falta)}.` : `Passou ${formatBRL(-falta)} do total.`;
      }
    }
    setErros(e);
    if (Object.keys(e).length || !total.ok) {
      setTentativa((t) => t + 1);
      return;
    }
    const input: Omit<FlowEntryInput, 'operationId'> = {
      kind,
      accountId: conta,
      parts: dividido
        ? partes.map((x) => {
            const v = readMoney(x.valor);
            return { categoryId: x.categoryId, amountCents: v.ok ? v.cents : 0 };
          })
        : [{ categoryId: categoriaFinal, amountCents: total.cents }],
      date: data,
      status,
      description: descricao,
      tags: parseTags(tags),
      note: nota,
    };
    op.current ??= session.newOperationId();
    setBusy(true);
    setErro(undefined);
    try {
      const pronto = { ...input, operationId: op.current };
      if (editando) await session.entries.edit(ws, row.entryId, pronto);
      else await session.entries.create(ws, pronto);
      const nome =
        descricao.trim() || (dividido ? 'Lançamento dividido' : categoryName(categories, categoria));
      // UT-3-01: o aviso diz em qual espaço ficou, para um lançamento no espaço errado não passar batido.
      p.onDone(
        `${nome} · ${formatBRL(total.cents)} ${editando ? 'alterado' : 'salvo'} em ${workspaceLabel(view.workspace)}.`,
      );
    } catch (falha) {
      setErro(messageFor(falha));
      setBusy(false);
    }
  };

  const tipos: [Tipo, string][] = editando
    ? [
        ['despesa', 'Saída'],
        ['receita', 'Entrada'],
      ]
    : [
        ['despesa', 'Saída'],
        ['receita', 'Entrada'],
        ['transferencia', 'Transferência'],
      ];

  const seletorTipo = (
    <div className="rz-seg rz-entry-type" role="group" aria-label="Tipo">
      {tipos.map(([id, rotulo]) => (
        <button
          key={id}
          type="button"
          className="rz-seg-btn"
          aria-pressed={tipo === id}
          onClick={() => {
            mudarTipo(id);
          }}
        >
          {rotulo}
        </button>
      ))}
    </div>
  );

  // UT-3-01: o formulário mostra sempre em qual espaço o lançamento vai ficar, com a cor do espaço.
  const onde = (
    <p className="rz-entry-space">
      {editando ? 'Neste espaço:' : 'Lançando em'}{' '}
      <Badge tone={view.workspace.kind === 'PJ' ? 'pj' : 'pf'}>{workspaceLabel(view.workspace)}</Badge>
    </p>
  );

  if (tipo === 'transferencia') {
    return (
      <div className="rz-form">
        {onde}
        {seletorTipo}
        <TransferForm session={session} view={view} onDone={p.onDone} />
      </div>
    );
  }

  const opcoesSelect = [{ value: '', label: 'Escolha a categoria' }, ...opcoes];
  const nErros = Object.keys(erros).length;
  const recentes = recentCategories(p.rows, kind, new Set(opcoes.map((o) => o.value)));
  // UT-2-02: o valor por extenso, para "4590" não passar como R$ 4.590,00 sem a pessoa ver.
  const ajudaValor = total.ok
    ? `${formatBRL(total.cents)} · ${moneyInWords(total.cents)}${valor.includes(',') ? '' : '. Para centavos, use vírgula: 45,90'}`
    : undefined;
  return (
    <form
      ref={form}
      className="rz-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void enviar();
      }}
    >
      {Object.keys(erros).length ? (
        <Alert
          tone="negative"
          title={nErros === 1 ? 'Falta 1 campo para salvar' : `Faltam ${String(nErros)} campos para salvar`}
        >
          Confira o que está marcado em vermelho.
        </Alert>
      ) : null}
      {onde}
      {seletorTipo}
      <MoneyField
        label="Valor"
        value={valor}
        onChange={setValor}
        error={erros['valor']}
        autoFocus={!row}
        help={ajudaValor}
      />
      <TextField label="Descrição" value={descricao} onChange={setDescricao} maxLength={200} />
      {!dividido ? (
        <EntryCategory
          categories={categories}
          options={opcoesSelect}
          value={categoriaFinal}
          suggested={sugerida}
          recent={recentes}
          error={erros['categoria']}
          onPick={(v) => {
            setCatTocada(true);
            setCategoria(v);
          }}
        />
      ) : (
        <EntrySplit
          partes={partes}
          onPartes={setPartes}
          opcoes={opcoesSelect}
          erros={erros}
          totalOk={total.ok}
          falta={falta}
          focarPrimeira={ligouDivisao}
        />
      )}
      <label className="rz-check-line">
        <span>Dividir em mais de uma categoria</span>
        <input
          type="checkbox"
          className="rz-checkbox"
          checked={dividido}
          onChange={() => {
            setLigouDivisao(!dividido);
            setDividido(!dividido);
          }}
        />
      </label>
      <div className="rz-form-pair">
        <SelectField
          label={kind === 'receita' ? 'Recebido em' : 'Pago com'}
          value={conta}
          onChange={setConta}
          options={contas.map((a) => ({ value: a.account.id, label: a.account.name }))}
          error={erros['conta']}
        />
        <DateField
          label="Data"
          value={data}
          {...(status === 'realizado' ? { max: hoje, maxMessage: 'Data futura só como A vencer.' } : {})}
          onChange={setData}
          error={erros['data']}
          shortcuts={{ today: hoje, yesterday: shiftDate(hoje, -1) }}
        />
      </div>
      <fieldset className="rz-fieldset">
        <legend className="rz-label">Situação</legend>
        <div className="rz-seg rz-entry-type" role="group" aria-label="Situação">
          {(
            [
              ['realizado', 'Realizado'],
              ['pendente', 'A vencer'],
            ] as const
          )
            .filter(([id]) => !editando || row.status === 'pendente' || id === 'realizado')
            .map(([id, rotulo]) => (
              <button
                key={id}
                type="button"
                className="rz-seg-btn"
                aria-pressed={status === id}
                onClick={() => {
                  setStatus(id);
                }}
              >
                {rotulo}
              </button>
            ))}
        </div>
        <span className="rz-help">
          {status === 'pendente'
            ? 'Fica em A vencer e não entra no saldo até você confirmar o pagamento.'
            : 'Já aconteceu: entra no saldo da conta. Data futura só como A vencer.'}
        </span>
      </fieldset>
      <details className="rz-more" open={Boolean(row?.tags.length) || Boolean(row?.note)}>
        <summary>Tags e observação</summary>
        <div className="rz-form">
          <TextField
            label="Tags"
            value={tags}
            onChange={setTags}
            placeholder="viagem, trabalho"
            help="Separe com vírgula. Servem para filtrar."
          />
          <TextField label="Observação" value={nota} onChange={setNota} maxLength={500} />
        </div>
      </details>
      {erro ? (
        <Alert tone="negative" title="Não deu certo">
          {erro}
        </Alert>
      ) : null}
      <div className="rz-form-actions">
        <Button type="submit" variant="primary" size="lg" block busy={busy}>
          {editando ? 'Salvar alteração' : 'Salvar lançamento'}
        </Button>
      </div>
    </form>
  );
}
