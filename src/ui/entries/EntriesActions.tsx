// Barra de ações de Lançamentos: novo (no computador), buscar, filtros, exportar e selecionar.
import { Button } from '../components/ds';

type Painel = 'novo' | 'buscar' | 'filtros' | 'exportar';

export function EntriesActions(p: {
  filtros: number;
  selecionando: boolean;
  onAbrir: (t: Painel) => void;
  onSelecionar: () => void;
}) {
  return (
    <div className="rz-actions rz-entries-actions">
      <Button
        variant="primary"
        icon="plus"
        className="rz-only-desktop"
        onClick={() => {
          p.onAbrir('novo');
        }}
      >
        Novo lançamento
      </Button>
      <Button
        icon="search"
        onClick={() => {
          p.onAbrir('buscar');
        }}
      >
        Buscar
      </Button>
      <Button
        icon="sliders"
        onClick={() => {
          p.onAbrir('filtros');
        }}
      >
        {p.filtros ? `Filtros · ${String(p.filtros)}` : 'Filtros'}
      </Button>
      <Button
        icon="download"
        aria-label="Exportar CSV"
        onClick={() => {
          p.onAbrir('exportar');
        }}
      >
        <span className="rz-only-desktop">Exportar CSV</span>
      </Button>
      <Button icon="check" aria-pressed={p.selecionando} onClick={p.onSelecionar}>
        {p.selecionando ? 'Cancelar seleção' : 'Selecionar'}
      </Button>
    </div>
  );
}
