import { expect, test, type Page } from '@playwright/test';
import { TID } from '../src/ui/testIds.ts';
import { composerField, goTo } from './helpers.ts';

/**
 * A message typed to the coach and not sent (D-QAC-3): it waits for a trip to
 * another screen, stays with its own bag, and goes once it is sent.
 */

const DRAFT = 'and make the dose 18.5 g';

async function openDemo(page: Page): Promise<void> {
  await page.goto('./?demo=1&mockSpeed=25#/');
  await expect(page.getByTestId(TID.activeVersion)).toContainText('Kiambu AA v4');
}

test('a draft is there after Settings, History, Care and the Shot view, and gone once sent', async ({ page }) => {
  await openDemo(page);
  await (await composerField(page)).fill(DRAFT);

  for (const screen of ['settings', 'history', 'shot'] as const) {
    await goTo(page, screen);
    await goTo(page, 'coach');
    await expect(await composerField(page), `after ${screen}`).toHaveValue(DRAFT);
  }
  // Care has no button in the navigation: its address.
  await page.evaluate(() => {
    window.location.hash = '#/care/backflush';
  });
  await expect(page.getByTestId(TID.composerInput)).toHaveCount(0);
  await goTo(page, 'coach');
  await expect(await composerField(page)).toHaveValue(DRAFT);

  // Added to after the trip, sent, and not back after the next one.
  await (await composerField(page)).press('End');
  await page.keyboard.type(', please');
  await page.getByTestId(TID.composerSend).click();
  await expect(page.getByTestId(TID.chat)).toContainText(`${DRAFT}, please`);
  await expect(await composerField(page)).toHaveValue('');
  await goTo(page, 'settings');
  await goTo(page, 'coach');
  await expect(await composerField(page)).toHaveValue('');
});

test("a draft stays with its own bag, and a new bag starts with none", async ({ page }) => {
  await openDemo(page);
  const picker = page.getByTestId(TID.bagPicker);
  const composer = () => composerField(page);
  await (await composer()).fill(DRAFT);

  await picker.selectOption({ label: 'Santos' });
  await expect(page.getByTestId(TID.bagPickerLabel)).toHaveText('Santos');
  await expect(await composer()).toHaveValue('');
  await (await composer()).fill('Santos tastes flat');

  await expect(picker).toBeEnabled();
  await picker.selectOption({ label: 'Kiambu AA' });
  await expect(page.getByTestId(TID.bagPickerLabel)).toHaveText('Kiambu AA');
  await expect(await composer()).toHaveValue(DRAFT);

  // Another bag's words never land here through another screen either.
  await goTo(page, 'history');
  await goTo(page, 'coach');
  await expect(await composer()).toHaveValue(DRAFT);
  await page.getByTestId(TID.newBag).click();
  await expect(page.getByTestId(TID.beanCard)).toBeVisible();
  await expect(await composer()).toHaveValue('');
  await expect(picker).toBeEnabled();
  await picker.selectOption({ label: 'Santos' });
  await expect(await composer()).toHaveValue('Santos tastes flat');
});
