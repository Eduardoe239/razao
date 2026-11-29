// Página de medição (Volume 09, orçamentos de desempenho; D-040 e D-041), publicada em /medicao/ na prévia.
// Mede no próprio aparelho: o Argon2id e, com 24 meses e 10 mil (orçamento) ou 50 mil (carga) lançamentos
// sintéticos, desbloquear, lista, busca, salvar, sugestão de categoria, CSV, integridade e backup (NFR-006).
// Usa um banco próprio ("razao-medicao"),
// apagado no fim; não toca no cofre de verdade, não guarda resultado e não envia nada.
import { argon2id } from 'hash-wasm';
import { createRazaoApp } from '@/application/app';
import { createSuggester } from '@/application/ai';
import { summarize } from '@/application/backup';
import { flowsToCsv } from '@/application/csv';
import { emptyFilter, filterFlows, groupByDay } from '@/application/entry-list';
import { buildSearchIndex, searchFlows } from '@/application/search';
import { createBackupFilePort } from '@/infra/backup/file';
import { browserClock } from '@/infra/clock';
import { uuidv7 } from '@/infra/ids';
import { noUpdates } from '@/infra/pwa';
import { createVaultPort } from '@/infra/vault-adapter';
import { MEDICAO_WS, montarEspaco } from './dados';
import './medicao.css';

const DB = 'razao-medicao';
const SENHA = 'senha de medição sintética';

const mediana = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
const ms = (x: number) => `${x.toFixed(0)} ms`;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, texto?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (texto) e.textContent = texto;
  return e;
}

async function argon(): Promise<string> {
  const tempos: number[] = [];
  for (let i = 0; i < 6; i++) {
    const t = performance.now();
    await argon2id({
      password: SENHA,
      salt: crypto.getRandomValues(new Uint8Array(16)),
      parallelism: 1,
      iterations: 1,
      memorySize: 65536,
      hashLength: 32,
      outputType: 'binary',
    });
    if (i > 0) tempos.push(performance.now() - t);
  }
  return `Argon2id (64 MiB, 1 iteração, D-041): mediana ${ms(mediana(tempos))}, máximo ${ms(Math.max(...tempos))}`;
}

function apagarBanco(): Promise<void> {
  return new Promise((ok) => {
    const r = indexedDB.deleteDatabase(DB);
    r.onsuccess =
      r.onerror =
      r.onblocked =
        () => {
          ok();
        };
  });
}

async function desempenho(log: (l: string) => void, LANCAMENTOS: number): Promise<string[]> {
  await apagarBanco();
  const local = new Map<string, string>();
  const kv = {
    getItem: (k: string) => local.get(k) ?? null,
    setItem: (k: string, v: string) => void local.set(k, v),
    removeItem: (k: string) => void local.delete(k),
  };
  const vault = createVaultPort({
    dbName: DB,
    local: kv,
    nowIso: () => browserClock.nowIso(),
    nowMs: () => browserClock.nowMs(),
  });
  const app = createRazaoApp({
    vault,
    clock: browserClock,
    ids: { newId: () => uuidv7(Date.now()) },
    file: createBackupFilePort(),
    prefs: kv,
    updates: noUpdates,
  });
  const out: string[] = [];
  try {
    log(`Criando o cofre de medição e ${LANCAMENTOS.toLocaleString('pt-BR')} lançamentos sintéticos…`);
    const s0 = await (await app.prepareVault(SENHA, SENHA)).confirm();
    const hoje = browserClock.today('America/Fortaleza');
    const espaco = montarEspaco(hoje, LANCAMENTOS);
    // Grava pelo mesmo caminho da restauração: sela cada registro, encadeia a auditoria e reconta tudo.
    const criadoEm = browserClock.nowIso();
    await s0.restoreBackup({
      header: {
        format: 'razao-backup',
        formatVersion: 1,
        schemaVersion: 1,
        createdAt: criadoEm,
        appVersion: 'medicao',
        scope: { kind: 'cofre' },
      },
      manifest: { backupId: uuidv7(Date.now()), createdAt: criadoEm, workspaces: [summarize(espaco)] },
      content: [espaco],
    });
    s0.lock();
    out.push(
      `Lançamentos no cofre: ${String(espaco.journal.reduce((n, p) => n + p.entries.length, 0))} em ${String(espaco.journal.length)} meses`,
    );

    log('Medindo o desbloqueio…');
    let t = performance.now();
    const s = await app.unlock({ password: SENHA });
    const v = await s.view(MEDICAO_WS);
    const desbloqueio = performance.now() - t;
    out.push(
      `Desbloquear e mostrar o saldo: ${ms(desbloqueio)} (orçamento: 2.000 ms no computador, 3.000 ms no celular)`,
    );
    if (v.accounts.length !== 10) throw new Error('O espaço de medição não abriu completo.');

    // Lançamentos (o que a tela faz ao abrir): ler a lista, filtrar o mês e agrupar por dia.
    log('Medindo a lista de lançamentos…');
    const lista: number[] = [];
    let linhas = await s.entries.list(MEDICAO_WS);
    const cats = await s.entries.categories(MEDICAO_WS);
    for (let i = 0; i < 3; i++) {
      t = performance.now();
      linhas = await s.entries.list(MEDICAO_WS);
      groupByDay(filterFlows(linhas, emptyFilter(hoje.slice(0, 7)), cats), hoje);
      lista.push(performance.now() - t);
    }
    out.push(
      `Lista de lançamentos (${String(linhas.length)} receitas e despesas): mediana ${ms(mediana(lista))} (orçamento: 300 ms no computador, 600 ms no celular)`,
    );
    const nomes = new Map(v.accounts.map((a) => [a.account.id, a.account.name]));
    t = performance.now();
    const indice = buildSearchIndex(linhas, cats, nomes);
    const montarIndice = performance.now() - t;
    const busca: number[] = [];
    let achados = 0;
    for (const termo of ['mercado', 'farmacia vida 42', 'pix', 'conta de luz 7']) {
      t = performance.now();
      achados = searchFlows(indice, termo).length;
      busca.push(performance.now() - t);
    }
    out.push(
      `Busca em todos os meses: índice ${ms(montarIndice)}, cada busca mediana ${ms(mediana(busca))}, máximo ${ms(Math.max(...busca))} (orçamento: 300 ms; ${String(achados)} achados na última)`,
    );
    t = performance.now();
    const sugerir = createSuggester(linhas, cats, [], true);
    const sugestao = sugerir('Mercado Bom Preço da esquina', 'despesa');
    out.push(
      `Sugestão de categoria (treinar e sugerir): ${ms(performance.now() - t)} (${sugestao ? 'sugeriu' : 'sem sugestão'})`,
    );
    t = performance.now();
    const csv = flowsToCsv(linhas, cats, nomes);
    out.push(`Exportar CSV de tudo: ${ms(performance.now() - t)}, ${(csv.length / 1_048_576).toFixed(1)} MB`);
    const despesa = cats.find((c) => c.group === 'expense')?.id ?? '';
    const salvarDespesa: number[] = [];
    for (let i = 0; i < 5; i++) {
      t = performance.now();
      await s.entries.create(MEDICAO_WS, {
        kind: 'despesa',
        accountId: 'conta-0',
        parts: [{ categoryId: despesa, amountCents: 1990 }],
        date: hoje,
        status: 'realizado',
        description: 'Medição',
        operationId: s.newOperationId(),
      });
      await s.entries.list(MEDICAO_WS);
      salvarDespesa.push(performance.now() - t);
    }
    out.push(
      `Salvar uma despesa e reler a lista: mediana ${ms(mediana(salvarDespesa))}, máximo ${ms(Math.max(...salvarDespesa))} (orçamento: 200 ms)`,
    );

    log('Medindo salvar uma transferência…');
    const salvar: number[] = [];
    for (let i = 0; i < 5; i++) {
      t = performance.now();
      await s.transfer(MEDICAO_WS, {
        fromId: 'conta-0',
        toId: 'conta-1',
        amountCents: 100,
        feeCents: 0,
        date: hoje,
        operationId: s.newOperationId(),
      });
      await s.view(MEDICAO_WS);
      salvar.push(performance.now() - t);
    }
    out.push(
      `Salvar uma transferência e atualizar o saldo: mediana ${ms(mediana(salvar))}, máximo ${ms(Math.max(...salvar))} (orçamento: 200 ms)`,
    );

    log('Medindo gerar e conferir o backup…');
    t = performance.now();
    const b = await s.createBackup({ kind: 'cofre' }, SENHA, SENHA);
    out.push(
      `Gerar e conferir o backup: ${ms(performance.now() - t)}, arquivo de ${(b.text.length / 1_048_576).toFixed(1)} MB (orçamento: 5.000 ms)`,
    );

    log('Medindo a verificação de integridade…');
    t = performance.now();
    const integridade = await s.checkIntegrity();
    out.push(
      `Verificação de integridade: ${ms(performance.now() - t)} (${integridade.ok ? 'tudo certo' : 'DIVERGÊNCIA'})`,
    );

    const mem = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
    out.push(
      mem
        ? `Memória JavaScript em uso: ${(mem.usedJSHeapSize / 1_048_576).toFixed(0)} MB (orçamento: 300 MB)`
        : 'Memória: este navegador não informa.',
    );
    s.lock();
  } finally {
    await vault.close();
    await apagarBanco();
  }
  return out;
}

function montar(): void {
  const raiz = document.body;
  raiz.append(el('h1', 'O Razão — medição de desempenho'));
  raiz.append(
    el(
      'p',
      'Mede neste aparelho o Argon2id e, com 24 meses e 10 mil lançamentos inventados (ou 50 mil, na carga), desbloquear, lista, busca, salvar, CSV, integridade e backup. Usa um banco separado, apagado no fim; o seu cofre não é tocado e nada é enviado. Deixe só esta aba aberta.',
    ),
  );
  const nav = navigator as Navigator & { deviceMemory?: number };
  const info = [
    `Navegador: ${navigator.userAgent}`,
    `Núcleos lógicos: ${String(navigator.hardwareConcurrency)}`,
    `Memória informada: ${nav.deviceMemory ? `${String(nav.deviceMemory)} GB` : 'não informada'}`,
  ].join('\n');
  const botao = el('button', 'Medir');
  botao.type = 'button';
  const carga = el('button', 'Medir carga (50 mil)');
  carga.type = 'button';
  const copiar = el('button', 'Copiar resultado');
  copiar.type = 'button';
  copiar.disabled = true;
  const saida = el('pre', `${info}\n\nAguardando.`);
  saida.setAttribute('aria-live', 'polite');
  raiz.append(botao, carga, copiar, saida);

  const medir = (quantos: number) => {
    botao.disabled = true;
    carga.disabled = true;
    copiar.disabled = true;
    void (async () => {
      const linhas = [info, ''];
      const log = (l: string) => {
        saida.textContent = [...linhas, l].join('\n');
      };
      try {
        log('Medindo o Argon2id…');
        linhas.push(await argon());
        linhas.push(...(await desempenho(log, quantos)));
      } catch (erro) {
        console.error(erro);
        linhas.push(`Falhou: ${erro instanceof Error ? erro.message : String(erro)}`);
      }
      saida.textContent = linhas.join('\n');
      saida.dataset['pronto'] = '1';
      botao.disabled = false;
      carga.disabled = false;
      copiar.disabled = false;
    })();
  };
  botao.addEventListener('click', () => {
    medir(10_000);
  });
  carga.addEventListener('click', () => {
    medir(50_000);
  });
  copiar.addEventListener('click', () => {
    void navigator.clipboard.writeText(saida.textContent);
  });
}

montar();
