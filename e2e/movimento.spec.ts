// D-059: movimento fluido. O painel sai animado e devolve o foco; com redução de movimento, fecha na hora;
// o indicador das abas desliza só com transform. Dados sintéticos.
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { criarCofre } from './helpers';

/** Liga um observador que anota se o painel chegou a ficar em "saindo". */
async function vigiarSaida(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __saiu?: boolean };
    w.__saiu = false;
    new MutationObserver((ms) => {
      if (ms.some((m) => m.attributeName === 'data-saindo')) w.__saiu = true;
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-saindo'] });
  });
}
const saiuAnimado = (page: Page) =>
  page.evaluate(() => (window as unknown as { __saiu?: boolean }).__saiu === true);

test('[D-059] o painel sai animado, devolve o foco e, com redução de movimento, fecha na hora', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await criarCofre(page, false);
  await page.goto('/#/lancamentos/todos');
  const buscar = page.getByRole('button', { name: 'Buscar' });

  await buscar.click();
  await expect(page.getByRole('dialog', { name: 'Buscar' })).toBeVisible();
  await vigiarSaida(page);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await saiuAnimado(page)).toBe(true);
  await expect(buscar).toBeFocused();

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await buscar.click();
  await expect(page.getByRole('dialog', { name: 'Buscar' })).toBeVisible();
  await vigiarSaida(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Fechar' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await saiuAnimado(page)).toBe(false);
});

test('[D-059] o indicador da aba desliza e escala, sem mexer na largura', async ({ page }) => {
  test.setTimeout(90_000);
  await criarCofre(page, false);
  await page.goto('/#/lancamentos/todos');
  const abas = page
    .getByRole('tablist', { name: /lançamento/i })
    .filter({ visible: true })
    .first();
  // No computador as sub-abas ficam na barra lateral; o teste vale onde houver a faixa de abas.
  test.skip((await abas.count()) === 0, 'Sem faixa de abas nesta largura.');
  await abas.getByRole('tab', { name: 'Saídas' }).click();
  const ink = abas.locator('.rz-tab-ink');
  await expect(ink).toHaveAttribute('style', /scaleX\(/);
  const estilo = (await ink.getAttribute('style')) ?? '';
  expect(estilo).not.toMatch(/(^|;)\s*width:/);
});
