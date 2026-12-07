// Bloqueantes da primeira rodada da equipe de teste de usuário (D-056), corrigidos antes da tag 0.2.0.
import { expect, test } from '@playwright/test';
import { SENHA, criarCofre } from './helpers';

test('[UT-1-01] voltar da etapa do código e avançar com a mesma senha mantém o mesmo código', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Começar' }).click();
  const semInstalar = page.getByRole('button', { name: 'Continuar sem instalar' });
  if (await semInstalar.isVisible().catch(() => false)) await semInstalar.click();
  await page.getByLabel('Senha', { exact: true }).fill(SENHA);
  await page.getByLabel('Repita a senha').fill(SENHA);
  await page.getByRole('button', { name: 'Criar cofre' }).click();
  const caixa = page.getByTestId('codigo');
  await expect(caixa).toBeVisible({ timeout: 20_000 });
  const primeiro = await caixa.innerText();
  await page.getByRole('button', { name: 'Voltar' }).click();
  await page.getByRole('button', { name: 'Criar cofre' }).click();
  await expect(caixa).toBeVisible();
  expect(await caixa.innerText()).toBe(primeiro);
  await expect(page.getByText('Este é um código novo')).toHaveCount(0);
  // Com outra senha, o código muda e a tela avisa.
  await page.getByRole('button', { name: 'Voltar' }).click();
  await page.getByLabel('Senha', { exact: true }).fill(`${SENHA} outra`);
  await page.getByLabel('Repita a senha').fill(`${SENHA} outra`);
  await page.getByRole('button', { name: 'Criar cofre' }).click();
  await expect(page.getByText('Este é um código novo')).toBeVisible({ timeout: 20_000 });
  expect(await caixa.innerText()).not.toBe(primeiro);
});

test('[UT-3-01, UT-4-01] o formulário mostra o espaço; o aviso diz onde ficou; o mês mostra quanto falta pagar', async ({
  page,
}) => {
  await criarCofre(page, true);
  await page.goto('/#/lancamentos/todos');
  await page.getByRole('button', { name: 'Novo lançamento' }).filter({ visible: true }).first().click();
  const d = page.getByRole('dialog', { name: 'Novo lançamento' });
  await expect(d.getByText('Lançando em')).toBeVisible();
  await expect(d.getByText('Pessoal', { exact: true })).toBeVisible();
  await d.getByLabel('Valor', { exact: true }).fill('120,00');
  await d.getByLabel('Descrição').fill('Conta de luz');
  await d.getByLabel('Categoria', { exact: true }).selectOption({ index: 1 });
  await d.getByRole('button', { name: 'A vencer', exact: true }).click();
  await d.getByRole('button', { name: 'Salvar lançamento' }).click();
  await expect(page.getByRole('status').getByText(/salvo em Pessoal\./)).toBeVisible();
  await expect(page.getByText(/Falta pagar neste mês: R\$\s120,00 · 1 lançamento a vencer/)).toBeVisible();
});

test('[UT-7-01, UT-7-02] transferência que deixa a conta negativa pede confirmação e pode ser desfeita', async ({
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
  await t.getByLabel('Valor').fill('999,00');
  await t.getByRole('button', { name: 'Transferir' }).click();
  await expect(t.getByText('A conta de origem vai ficar negativa')).toBeVisible();
  await t.getByRole('button', { name: 'Transferir' }).click();
  await expect(page.getByRole('status').getByText(/Transferência de R\$\s999,00/)).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^Carteira / }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Ver transferências' }).click();
  const d = page.getByRole('dialog');
  await d
    .getByRole('list', { name: 'Transferências da conta' })
    .getByRole('button', { name: 'Desfazer' })
    .click();
  await d.getByRole('button', { name: 'Sim, desfazer a transferência' }).click();
  await expect(page.getByRole('status').getByText(/desfeita/)).toBeVisible();
  await expect(page.getByRole('list', { name: 'Contas' }).getByText('R$ 100,00')).toBeVisible();
});
