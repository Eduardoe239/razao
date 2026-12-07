// Acessibilidade das telas da Alpha 1 e da Alpha 2a (Volume 09, portão comum): axe sem violações graves ou críticas,
// nos temas claro e escuro, e operação por teclado nas telas novas. Dados sintéticos.
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { criarCofre } from './helpers';

// No Firefox do Playwright, o axe injetado junto com a releitura do cofre inteiro (verificação de integridade
// e conferência da importação) derruba a página. Sem o axe, as mesmas operações passam no Firefox
// (comprovantes.spec e seguranca-importacao.spec); essas telas seguem com axe no Chromium e no WebKit.
const firefox = (page: Page) => page.context().browser()?.browserType().name() === 'firefox';

async function semViolacoesGraves(page: Page, onde: string, foraDoFirefox = false) {
  if (foraDoFirefox && firefox(page)) return;
  const r = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const graves = r.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id} (${v.impact ?? ''}): ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
  expect(graves, onde).toEqual([]);
}

for (const tema of ['light', 'dark'] as const) {
  test(`[NFR-007] telas da Alpha 1 sem violação grave de acessibilidade, tema ${tema === 'light' ? 'claro' : 'escuro'}`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: tema, reducedMotion: 'reduce' });
    await page.goto('/');
    await semViolacoesGraves(page, 'boas-vindas');
    await criarCofre(page, true);
    for (const t of [
      '#/inicio/visao-geral',
      '#/contas/contas',
      '#/lancamentos/todos',
      '#/config/backup',
      '#/config/espacos',
      '#/config/categorias',
      '#/config/ia',
      '#/planejamento/visao',
      '#/ia/visao',
    ]) {
      await page.goto(`/${t}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await semViolacoesGraves(page, t);
    }
    await page.goto('/#/contas/contas');
    await page.getByRole('button', { name: 'Nova conta' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await semViolacoesGraves(page, 'painel de nova conta');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    // Alpha 2a: novo lançamento, lista com um lançamento e o detalhe.
    await page.goto('/#/lancamentos/todos');
    await page.getByRole('button', { name: 'Novo lançamento' }).filter({ visible: true }).first().click();
    const novo = page.getByRole('dialog', { name: 'Novo lançamento' });
    await novo.getByLabel('Valor', { exact: true }).fill('25,00');
    await novo.getByLabel('Categoria', { exact: true }).selectOption({ label: 'Lazer' });
    await semViolacoesGraves(page, 'novo lançamento');
    await novo.getByRole('button', { name: 'Salvar lançamento' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await semViolacoesGraves(page, 'lista de lançamentos');
    await page.getByRole('button', { name: /^Lazer / }).click();
    await expect(page.getByRole('dialog', { name: 'Lazer' })).toBeVisible();
    await semViolacoesGraves(page, 'detalhe do lançamento');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Buscar' }).click();
    await page.getByRole('dialog', { name: 'Buscar' }).getByLabel('Buscar em todos os meses').fill('lazer');
    await semViolacoesGraves(page, 'busca');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Selecionar' }).click();
    await semViolacoesGraves(page, 'seleção em lote');
    await page.getByRole('button', { name: 'Explicar' }).click();
    await expect(page.getByRole('dialog', { name: 'O que compõe estes totais' })).toBeVisible();
    await semViolacoesGraves(page, 'explicar os totais');
    await page.keyboard.press('Escape');
    await page.goto('/#/inicio/visao-geral');
    await page.getByRole('button', { name: 'Por que o saldo mudou' }).click();
    await expect(page.getByRole('dialog', { name: 'Por que o saldo mudou' })).toBeVisible();
    await semViolacoesGraves(page, 'explicar o saldo');
    await page.keyboard.press('Escape');
    await page.goto('/#/config/categorias');
    await page.getByRole('button', { name: /^Regras automáticas/ }).click();
    await expect(page.getByRole('dialog', { name: 'Regras automáticas' })).toBeVisible();
    await semViolacoesGraves(page, 'regras automáticas');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /^Lazer/ }).click();
    await semViolacoesGraves(page, 'ações da categoria');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Bloquear o cofre' }).filter({ visible: true }).click();
    await semViolacoesGraves(page, 'desbloqueio');
  });
}

// Telas novas do fim da Alpha 2a, em sessões separadas: cada parte começa de um cofre novo.
type Parte = (page: Page, codigo: string) => Promise<void>;
const partes: [string, Parte][] = [
  [
    'comprovante no detalhe e encerrar conta',
    async (page) => {
      await page.goto('/#/lancamentos/todos');
      await page.getByRole('button', { name: 'Novo lançamento' }).filter({ visible: true }).first().click();
      const novo = page.getByRole('dialog', { name: 'Novo lançamento' });
      await novo.getByLabel('Valor', { exact: true }).fill('25,00');
      await novo.getByLabel('Categoria', { exact: true }).selectOption({ label: 'Lazer' });
      await novo.getByRole('button', { name: 'Salvar lançamento' }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await page.getByRole('button', { name: /^Lazer / }).click();
      const det = page.getByRole('dialog', { name: 'Lazer' });
      await det.getByLabel('Escolher comprovante').setInputFiles({
        name: 'nota.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('%PDF-1.7\n% nota sintética\n%%EOF'),
      });
      await expect(det.getByText('nota.pdf')).toBeVisible();
      await semViolacoesGraves(page, 'comprovante no detalhe');
      await page.keyboard.press('Escape');
      await page.goto('/#/contas/contas');
      await page.getByRole('button', { name: /^Banco Azul / }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Encerrar conta' }).click();
      await semViolacoesGraves(page, 'encerrar conta');
    },
  ],
  [
    'resultado da integridade',
    async (page) => {
      await page.goto('/#/config/backup');
      await page.getByRole('button', { name: 'Verificar agora' }).click();
      await expect(page.getByRole('status').getByText('Verificação concluída: tudo certo.')).toBeVisible({
        timeout: 20_000,
      });
      await semViolacoesGraves(page, 'resultado da integridade', true);
    },
  ],
  [
    'trocar a senha e gerar código novo',
    async (page) => {
      await page.goto('/#/config/backup');
      await page.getByRole('button', { name: 'Trocar a senha' }).click();
      await expect(page.getByRole('dialog', { name: 'Trocar a senha' })).toBeVisible();
      await semViolacoesGraves(page, 'trocar a senha');
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Gerar código novo' }).click();
      const cod = page.getByRole('dialog', { name: 'Gerar código novo' });
      await cod.getByLabel('Senha atual').fill('uma frase longa de teste');
      await cod.getByRole('button', { name: 'Gerar código novo' }).click();
      await expect(cod.getByTestId('codigo')).toBeVisible({ timeout: 20_000 });
      await semViolacoesGraves(page, 'código novo');
    },
  ],
  [
    'importação da beta.20 e seletor com três espaços',
    async (page) => {
      await page.goto('/#/config/backup');
      await page.getByRole('button', { name: 'Importar arquivo da beta.20' }).click();
      const b20 = page.getByRole('dialog', { name: 'Importar da beta.20' });
      await b20
        .getByLabel('Arquivo da beta.20')
        .setInputFiles('src/infra/backup/fixtures/beta20-backup.json');
      await b20.getByRole('button', { name: 'Ver prévia' }).click();
      await expect(b20.getByRole('list', { name: 'Itens na quarentena' })).toBeVisible();
      await semViolacoesGraves(page, 'prévia da beta.20', true);
      await b20.getByRole('button', { name: 'Importar', exact: true }).click();
      await expect(page.getByRole('status').getByText('Importação concluída')).toBeVisible({
        timeout: 20_000,
      });
      await page.goto('/#/inicio/visao-geral');
      await expect(page.getByRole('combobox', { name: 'Espaço' }).filter({ visible: true })).toBeVisible();
      await semViolacoesGraves(page, 'seletor com três espaços', true);
    },
  ],
  [
    'oferta de senha e código novos depois de abrir pelo código',
    async (page, codigo) => {
      await page.getByRole('button', { name: 'Bloquear o cofre' }).filter({ visible: true }).click();
      await page.getByRole('button', { name: /usar código de recuperação/ }).click();
      await page.getByLabel('Código de recuperação').fill(codigo);
      await page.getByRole('button', { name: 'Desbloquear' }).click();
      await expect(page.getByRole('dialog', { name: 'Crie uma senha nova' })).toBeVisible({
        timeout: 20_000,
      });
      await semViolacoesGraves(page, 'oferta depois do código');
    },
  ],
];

for (const tema of ['light', 'dark'] as const) {
  for (const [nome, parte] of partes) {
    test(`[NFR-007] Alpha 2a sem violação grave: ${nome}, tema ${tema === 'light' ? 'claro' : 'escuro'}`, async ({
      page,
    }) => {
      test.setTimeout(120_000);
      await page.emulateMedia({ colorScheme: tema, reducedMotion: 'reduce' });
      const codigo = await criarCofre(page, false);
      await parte(page, codigo);
    });
  }
}

test('[COF-002] desbloquear e criar uma conta só com o teclado', async ({ page }) => {
  test.setTimeout(120_000);
  await criarCofre(page, false);
  await page.getByRole('button', { name: 'Bloquear o cofre' }).filter({ visible: true }).click();
  // O campo de senha recebe o foco sozinho; Enter desbloqueia.
  await expect(page.getByLabel('Senha do cofre')).toBeFocused();
  await page.keyboard.type('uma frase longa de teste');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();
  await page.goto('/#/contas/contas');
  const nova = page.getByRole('button', { name: 'Nova conta' });
  await nova.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Nome da conta')).toBeFocused();
  await page.keyboard.type('Conta do teclado');
  // Tab até o saldo, passando pelos tipos.
  for (
    let i = 0;
    i < 12 && !(await page.getByLabel('Saldo de hoje').evaluate((e) => e === document.activeElement));
    i++
  ) {
    await page.keyboard.press('Tab');
  }
  await page.keyboard.type('12,34');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('list', { name: 'Contas' }).getByText('Conta do teclado')).toBeVisible();
  // O foco volta para quem abriu o painel.
  await expect(nova).toBeFocused();
});
