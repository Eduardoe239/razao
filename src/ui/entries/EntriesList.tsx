// A área da lista de Lançamentos: vazio, lista por dia ou, no computador, tabela (UT-2-05).
import { useState } from 'react';
import type { DayGroup } from '@/application/entry-list';
import type { FlowRow } from '@/application/entry-ops';
import type { Category } from '@/application/model';
import { EmptyState } from '../components/ds';
import { DayGroups } from './EntryRows';
import { EntryTable } from './EntryTable';

type Visao = 'lista' | 'tabela';
const CHAVE = 'razao.lancamentos.visao';

/** Só a escolha de visão fica guardada no navegador; nada sobre os dados. */
function lerVisao(): Visao {
  try {
    return localStorage.getItem(CHAVE) === 'tabela' ? 'tabela' : 'lista';
  } catch {
    return 'lista';
  }
}

export function EntriesList(p: {
  groups: readonly DayGroup[];
  /** Sem nenhum lançamento no espaço, ou só neste filtro. */
  semNada: boolean;
  vazioNoFiltro: boolean;
  chave: string;
  today: FlowRow['date'];
  categories: readonly Category[];
  accountNames: ReadonlyMap<string, string>;
  caption: string;
  onOpen: (entryId: string) => void;
  onOpenTransfer: (entryId: string) => void;
  selection?: { readonly marked: ReadonlySet<string>; readonly toggle: (id: string) => void } | undefined;
}) {
  const [visao, setVisao] = useState<Visao>(lerVisao);
  const escolher = (v: Visao) => {
    setVisao(v);
    try {
      localStorage.setItem(CHAVE, v);
    } catch {
      // Sem armazenamento (modo privado): a escolha vale só nesta visita.
    }
  };
  if (p.semNada || p.vazioNoFiltro) {
    return (
      <div className="rz-card">
        <EmptyState
          title={p.semNada ? 'Nenhum lançamento ainda' : 'Nada neste filtro'}
          text={
            p.semNada
              ? 'Registre uma entrada ou uma saída pelo botão de novo lançamento.'
              : 'Troque o mês ou limpe os filtros para ver mais lançamentos.'
          }
        />
      </div>
    );
  }
  // Selecionar em lote usa as caixas da lista; a tabela volta quando a seleção acaba.
  const tabela = visao === 'tabela' && !p.selection;
  return (
    <>
      <div className="rz-seg rz-view-toggle" role="group" aria-label="Como mostrar">
        {(['lista', 'tabela'] as const).map((v) => (
          <button
            key={v}
            type="button"
            className="rz-seg-btn"
            aria-pressed={visao === v}
            onClick={() => {
              escolher(v);
            }}
          >
            {v === 'lista' ? 'Lista' : 'Tabela'}
          </button>
        ))}
      </div>
      {tabela ? (
        <EntryTable
          groups={p.groups}
          today={p.today}
          categories={p.categories}
          accountNames={p.accountNames}
          onOpen={p.onOpen}
          onOpenTransfer={p.onOpenTransfer}
          caption={p.caption}
        />
      ) : (
        <DayGroups
          key={p.chave}
          groups={p.groups}
          today={p.today}
          categories={p.categories}
          accountNames={p.accountNames}
          onOpen={p.onOpen}
          onOpenTransfer={p.onOpenTransfer}
          selection={p.selection}
        />
      )}
    </>
  );
}
