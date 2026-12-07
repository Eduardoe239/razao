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
