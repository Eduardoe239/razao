// Altas do teste de usuário da 0.2.0, corrigidas no I-01b da Alpha 2b (D-058, D-059). Dados sintéticos.
import { expect, test } from '@playwright/test';
import { SENHA, criarCofre } from './helpers';

test.describe.configure({ timeout: 120_000 });

test('[UT-1-05, UT-2-10, UT-7-06] nenhuma aba vazia: só o que existe, e área sem nada pronto abre uma página honesta', async ({
  page,
}) => {
  await criarCofre(page, false);
  await expect(page.getByText('Em breve')).toHaveCount(0);
  await expect(page.getByRole('tab', { name: 'Vencimentos' })).toHaveCount(0);
  await page.goto('/#/planejamento/orcamento');
  await expect(
    page.getByRole('heading', { name: /Orçamento, previsão e metas ainda não estão no app/ }),
  ).toBeVisible();
  await expect(page.getByRole('tab')).toHaveCount(0);
  await page.getByRole('button', { name: 'Ver o mês em Lançamentos' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Lançamentos' })).toBeVisible();
  await page.goto('/#/ia/conversa');
  await expect(page.getByRole('heading', { name: /Razão IA ainda não estão no app/ })).toBeVisible();
});

test('[UT-7-05] o que vence hoje diz "Vence hoje" na lista e no Início', async ({ page }) => {
  await criarCofre(page, false);
  await page.goto('/#/lancamentos/todos');
  await page.getByRole('button', { name: 'Novo lançamento' }).filter({ visible: true }).first().click();
  const d = page.getByRole('dialog', { name: 'Novo lançamento' });
  await d.getByLabel('Valor', { exact: true }).fill('1.200,00');
  await d.getByLabel('Descrição').fill('Aluguel dezembro');
  await d.getByLabel('Categoria', { exact: true }).selectOption({ index: 1 });
  await d.getByRole('button', { name: 'A vencer', exact: true }).click();
  await d.getByRole('button', { name: 'Salvar lançamento' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const linha = page.getByRole('button', { name: /^Aluguel dezembro / });
  await expect(linha.getByText('Vence hoje')).toBeVisible();
  await expect(page.getByText('atrasado', { exact: false })).toHaveCount(0);
  await page.goto('/#/inicio/visao-geral');
  const pagar = page.getByRole('list', { name: 'Para pagar' });
  await expect(pagar.getByText('Aluguel dezembro')).toBeVisible();
  await expect(pagar.getByText('Vence hoje')).toBeVisible();
});

test('[UT-1-03] conta que já está no vermelho diz "está no vermelho" e o "Ver" mostra lançamentos', async ({
  page,
}) => {
  await criarCofre(page, false);
  await page.goto('/#/lancamentos/todos');
  await page.getByRole('button', { name: 'Novo lançamento' }).filter({ visible: true }).first().click();
  const d = page.getByRole('dialog', { name: 'Novo lançamento' });
  await d.getByLabel('Valor', { exact: true }).fill('10.000,00');
  await d.getByLabel('Descrição').fill('Reforma da cozinha');
  await d.getByLabel('Categoria', { exact: true }).selectOption({ index: 1 });
  await d.getByRole('button', { name: 'Salvar lançamento' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.goto('/#/inicio/visao-geral');
  const alertas = page.getByRole('region', { name: 'Alertas da Razão IA' });
  await expect(alertas.getByText('Banco Azul está no vermelho')).toBeVisible();
  await expect(alertas.getByText('pode ficar no vermelho')).toHaveCount(0);
  await alertas.getByRole('button', { name: 'Ver' }).first().click();
  await expect(page.getByRole('button', { name: /^Reforma da cozinha / })).toBeVisible();
});

test('[UT-6-01] senha comum ou em sequência não cria o cofre', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Começar' }).click();
  const semInstalar = page.getByRole('button', { name: 'Continuar sem instalar' });
  if (await semInstalar.isVisible().catch(() => false)) await semInstalar.click();
  const senha = page.getByLabel('Senha', { exact: true });
  await senha.fill('password123');
  await expect(page.getByText(/está entre as mais usadas/)).toBeVisible();
  await senha.fill('12345678');
  await expect(page.getByText(/Sequências e repetições/)).toBeVisible();
  await page.getByLabel('Repita a senha').fill('12345678');
  await page.getByRole('button', { name: 'Criar cofre' }).click();
  await expect(page.getByRole('heading', { name: 'Guarde o código de recuperação' })).toHaveCount(0);
  await senha.fill(SENHA);
  await expect(page.getByText(/está entre as mais usadas|Sequências e repetições/)).toHaveCount(0);
});

test('[UT-1-02] fechar a oferta com a senha nova digitada pergunta antes e nada se perde sem querer', async ({
  page,
}) => {
  const codigo = await criarCofre(page, false);
  await page.getByRole('button', { name: 'Bloquear o cofre' }).filter({ visible: true }).click();
  await page.getByRole('button', { name: /usar código de recuperação/ }).click();
  await page.getByLabel('Código de recuperação').fill(codigo);
  await page.getByRole('button', { name: 'Desbloquear' }).click();
  const oferta = page.getByRole('dialog', { name: 'Crie uma senha nova' });
  await expect(oferta).toBeVisible({ timeout: 20_000 });
  await oferta.getByLabel('Senha nova', { exact: true }).fill('outra frase bem longa');
  await page.keyboard.press('Escape');
  const pergunta = page.getByRole('alertdialog', { name: 'Sair sem terminar?' });
  await expect(pergunta).toBeVisible();
  await expect(pergunta.getByRole('button', { name: 'Continuar' })).toBeFocused();
  await pergunta.getByRole('button', { name: 'Continuar' }).click();
  await expect(pergunta).toHaveCount(0);
  await expect(oferta.getByLabel('Senha nova', { exact: true })).toHaveValue('outra frase bem longa');
  await oferta.getByRole('button', { name: 'Agora não' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Sair sem salvar' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('[UT-2-06] Backup e segurança explica como usar em outro aparelho', async ({ page }) => {
  await criarCofre(page, false);
  await page.goto('/#/config/backup');
  await expect(page.getByText('Usar em outro aparelho:')).toBeVisible();
});

// ---- Lote 2 do I-01b: formulário, foco e exclusão ----

async function abrirNovo(page: import('@playwright/test').Page) {
  // Ir de novo para o mesmo endereço recarrega a página no WebKit, e recarregar fecha o cofre.
  if (!page.url().endsWith('#/lancamentos/todos')) await page.goto('/#/lancamentos/todos');
  await page.getByRole('button', { name: 'Novo lançamento' }).filter({ visible: true }).first().click();
  return page.getByRole('dialog', { name: 'Novo lançamento' });
}

test('[UT-2-01, UT-2-02] categoria começa vazia e o valor aparece por extenso', async ({ page }) => {
  await criarCofre(page, false);
  const d = await abrirNovo(page);
  await expect(d.getByLabel('Categoria', { exact: true })).toHaveValue('');
  await d.getByLabel('Valor', { exact: true }).fill('4590');
  await expect(
    d.getByText(/R\$\s4\.590,00 · quatro mil, quinhentos e noventa reais\. Para centavos, use vírgula/),
  ).toBeVisible();
  await d.getByLabel('Valor', { exact: true }).fill('45,90');
  await expect(d.getByText(/quarenta e cinco reais e noventa centavos$/)).toBeVisible();
});

test('[UT-4-02] salvar sem categoria diz o que falta e leva o foco ao campo', async ({ page }) => {
  await criarCofre(page, false);
  const d = await abrirNovo(page);
  await d.getByLabel('Valor', { exact: true }).fill('10,00');
  await d.getByRole('button', { name: 'Salvar lançamento' }).click();
  await expect(d.getByText('Falta 1 campo para salvar')).toBeVisible();
  await expect(d.getByLabel('Categoria', { exact: true })).toBeFocused();
  await expect(d.getByText('Escolha a categoria.')).toBeVisible();
});

test('[UT-4-03, UT-2-12] fechar com algo preenchido pergunta; vazio fecha direto', async ({ page }) => {
  await criarCofre(page, false);
  await abrirNovo(page);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  const d = await abrirNovo(page);
  await d.getByLabel('Valor', { exact: true }).fill('4.590,00');
  await page.keyboard.press('Escape');
  const pergunta = page.getByRole('alertdialog', { name: 'Descartar este lançamento?' });
  await expect(pergunta.getByRole('button', { name: 'Continuar editando' })).toBeFocused();
  await pergunta.getByRole('button', { name: 'Continuar editando' }).click();
  await expect(d.getByLabel('Valor', { exact: true })).toHaveValue('4.590,00');
  await d.getByRole('button', { name: 'Fechar' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Descartar' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByText('Nenhum lançamento ainda')).toBeVisible();
});

test('[UT-7-04] data sempre em dia/mês/ano, com atalhos e aviso de data que não existe', async ({ page }) => {
  await criarCofre(page, false);
  const d = await abrirNovo(page);
  const data = d.getByRole('textbox', { name: 'Data' });
  await expect(data).toHaveValue(/^\d{2}\/\d{2}\/\d{4}$/);
  const hoje = await data.inputValue();
  await d.getByRole('button', { name: 'Ontem' }).click();
  await expect(data).not.toHaveValue(hoje);
  await expect(d.getByRole('button', { name: 'Ontem' })).toHaveAttribute('aria-pressed', 'true');
  await data.fill('');
  await data.pressSequentially('31022026');
  await expect(data).toHaveValue('31/02/2026');
  await d.getByLabel('Descrição').focus();
  await expect(d.getByText('Essa data não existe.')).toBeVisible();
  await d.getByRole('button', { name: 'Hoje' }).click();
  await expect(data).toHaveValue(hoje);
  await expect(d.getByText('Essa data não existe.')).toHaveCount(0);
});

test('[UT-5-03] ao dividir, o foco vai para a primeira categoria; ao adicionar, para a nova', async ({
  page,
}) => {
  await criarCofre(page, false);
  const d = await abrirNovo(page);
  await d.getByLabel('Valor', { exact: true }).fill('100,00');
  await d.getByLabel('Dividir em mais de uma categoria').check();
  await expect(d.getByLabel('Categoria 1')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(d.getByLabel('Valor 1')).toBeFocused();
  await d.getByRole('button', { name: 'Adicionar categoria' }).click();
  await expect(d.getByLabel('Categoria 3')).toBeFocused();
});

test('[UT-2-03, UT-5-01, UT-5-02] excluído vai para Excluídos e volta; o foco segue o que mudou', async ({
  page,
}) => {
  await criarCofre(page, false);
  const d = await abrirNovo(page);
  await d.getByLabel('Valor', { exact: true }).fill('45,90');
  await d.getByLabel('Descrição').fill('Farmácia Centro');
  await d.getByLabel('Categoria', { exact: true }).selectOption({ index: 1 });
  await d.getByRole('button', { name: 'Salvar lançamento' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  const linha = page.getByRole('button', { name: /^Farmácia Centro / });
  await linha.click();
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir' }).click();
  // UT-5-02: o que foi excluído sumiu; o foco vai para o "Desfazer".
  await expect(page.getByRole('button', { name: 'Desfazer' })).toBeFocused();
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(linha).toBeFocused();

  // Excluído de novo, volta pela tela Excluídos, sem prazo.
  await linha.click();
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir' }).click();
  await expect(linha).toHaveCount(0);
  await page.getByRole('button', { name: 'Ver excluídos (1)' }).click();
  const ex = page.getByRole('dialog', { name: 'Excluídos' });
  await ex.getByRole('button', { name: 'Restaurar Farmácia Centro' }).click();
  await expect(ex.getByText('Farmácia Centro voltou para Lançamentos.').first()).toBeVisible();
  await expect(ex.getByText('Nada excluído')).toBeVisible();
  await ex.getByRole('button', { name: 'Fechar' }).click();
  await expect(linha).toBeVisible();
});

// ---- Lote 3 do I-01b: fonte do sistema, zoom, 360 px, transferências na lista e tabela ----

/** Rola para o lado? Mede o documento inteiro, não só a tela visível. */
const rolaParaOLado = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);

test('[UT-4-04] com 320 px (360 px com zoom de 150%) e fonte do sistema em 150%, nada rola para o lado', async ({
  page,
}) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 320, height: 720 });
  await criarCofre(page, false);
  const telas = [
    '#/inicio/visao-geral',
    '#/lancamentos/todos',
    '#/contas/contas',
    '#/planejamento/visao',
    '#/config/backup',
    '#/config/categorias',
  ];
  for (const fonte of ['100%', '150%']) {
    // Fonte maior no sistema = fonte maior na raiz; tudo que é texto está em rem e acompanha.
    await page.evaluate((f) => {
      document.documentElement.style.fontSize = f;
    }, fonte);
    for (const t of telas) {
      await page.evaluate((h) => {
        location.hash = h;
      }, t);
      await expect(page.locator('main h1')).toBeVisible();
      expect(await rolaParaOLado(page), `${t} com fonte ${fonte}`).toBe(false);
    }
  }
  const tamanho = await page.evaluate(() => getComputedStyle(document.body).fontSize);
  expect(tamanho).toBe('22.5px');
});

test('[UT-7-03] no celular, os totais do mês ficam um por linha, sem grudar', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await criarCofre(page, false);
  await page.goto('/#/lancamentos/todos');
  const totais = page.getByRole('region', { name: 'Período e totais' }).locator('.rz-totals > div');
  await expect(totais).toHaveCount(3);
  const caixas = await totais.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top));
  expect(caixas[1]).toBeGreaterThan(caixas[0] ?? 0);
  expect(caixas[2]).toBeGreaterThan(caixas[1] ?? 0);
});

test('[UT-1-04] transferência aparece em Lançamentos, sem mexer nos totais, e pode ser desfeita dali', async ({
  page,
}) => {
  await criarCofre(page, false);
  await page.goto('/#/contas/contas');
  await page.getByRole('button', { name: 'Nova conta' }).click();
  const n = page.getByRole('dialog');
  await n.getByLabel('Nome da conta').fill('Carteira');
  await n.getByLabel('Saldo de hoje').fill('100,00');
  await n.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page.getByRole('status').getByText('Conta Carteira criada')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^Carteira / }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Transferir' }).click();
  const t = page.getByRole('dialog');
  await t.getByLabel('Valor').fill('50,00');
  await t.getByRole('button', { name: 'Transferir' }).click();
  await expect(page.getByRole('status').getByText(/Transferência de R\$\s50,00/)).toBeVisible();
  await page.keyboard.press('Escape');

  await page.goto('/#/lancamentos/todos');
  const linha = page
    .getByRole('list', { name: 'Transferências' })
    .getByRole('button', { name: /Transferência/ });
  await expect(linha).toContainText('Carteira →');
  const totais = page.getByRole('region', { name: 'Período e totais' });
  await expect(totais).not.toContainText('50,00');
  await linha.click();
  const det = page.getByRole('dialog', { name: 'Transferência' });
  await det.getByRole('button', { name: 'Desfazer transferência' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Desfazer', exact: true }).click();
  await expect(page.getByRole('status').getByText('Transferência desfeita.', { exact: false })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Transferências' })).toHaveCount(0);
});

test('[UT-2-05] no computador, a lista vira tabela e a escolha fica guardada', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await criarCofre(page, false);
  await page.goto('/#/lancamentos/todos');
  await page.getByRole('button', { name: 'Novo lançamento' }).filter({ visible: true }).first().click();
  const d = page.getByRole('dialog', { name: 'Novo lançamento' });
  await d.getByLabel('Valor', { exact: true }).fill('126,40');
  await d.getByLabel('Descrição').fill('Mercado Bom Preço');
  await d.getByLabel('Categoria', { exact: true }).selectOption({ index: 1 });
  await d.getByRole('button', { name: 'Salvar lançamento' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('group', { name: 'Como mostrar' }).getByRole('button', { name: 'Tabela' }).click();
  const tabela = page.getByRole('table');
  await expect(tabela.getByRole('columnheader')).toHaveText([
    'Data',
    'Descrição',
    'Categoria',
    'Conta',
    'Situação',
    'Valor',
  ]);
  await tabela.getByRole('button', { name: 'Mercado Bom Preço' }).click();
  await expect(page.getByRole('dialog', { name: 'Mercado Bom Preço' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.reload();
  await page.getByLabel('Senha do cofre').fill(SENHA);
  await page.getByRole('button', { name: 'Desbloquear' }).click();
  await expect(page.getByLabel('Senha do cofre')).toHaveCount(0);
  // Troca o hash sem recarregar: no WebKit, goto para o mesmo hash recarrega e bloqueia o cofre.
  await page.evaluate(() => {
    location.hash = '#/lancamentos/todos';
  });
  await expect(page.getByRole('table')).toBeVisible();
});
