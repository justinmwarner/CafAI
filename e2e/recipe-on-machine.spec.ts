import { expect, test, type Locator, type Page } from '@playwright/test';
import type { CafaiMockWindow } from '../mock/browser.ts';
import { TID } from '../src/ui/testIds.ts';
import { goTo, pullShotOnMachine } from './helpers.ts';

/**
 * Which bag and version is on the machine, wherever the barista looks
 * (D-QAH-1 to D-QAH-3): the Shot screen's heading, idle and live, and the
 * version its previous shot ran on; under "No profile yet" after New bag; and
 * History's green Active on the one version the machine holds, so two bags
 * never both read Active.
 *
 * The demo seed (?demo=1): Kiambu AA v4 on the machine, and Santos, with a
 * version of its own.
 */
async function openDemo(page: Page, route = '#/', mockSpeed = 25): Promise<void> {
  await page.goto(`./?demo=1&mockSpeed=${mockSpeed}${route}`);
  await expect(page.getByTestId(TID.appReady)).toBeVisible();
  await expect(page.getByTestId(TID.activeVersion)).toContainText('Kiambu AA v4');
}

const box = async (locator: Locator) => (await locator.boundingBox())!;

test('the Shot screen names the profile on the machine, idle and live, without the heading moving, and its previous shot names its version', async ({ page }) => {
  await openDemo(page);
  await goTo(page, 'shot');
  const view = page.getByTestId(TID.shotView);
  const recipe = view.getByTestId(TID.shotRecipe);
  const heading = view.getByRole('heading', { level: 2 });
  await expect(heading).toContainText('Kiambu AA v4');
  // The version is never cut, however narrow: its part reads whole inside the view.
  const version = recipe.getByText('v4', { exact: false }).last();
  const timer = view.getByTestId(TID.shotTimer);
  const [v, t] = [await box(version), await box(timer)];
  expect(v.x + v.width, 'the version ends before the timer').toBeLessThanOrEqual(t.x + 1);
  const idle = await box(heading);

  // Live, at real speed so it is surely still pulling.
  await page.evaluate(() => (window as CafaiMockWindow).__CAFAI_MOCK__?.setSpeed(1));
  await pullShotOnMachine(page);
  await expect(view.getByRole('heading', { name: 'Live shot' })).toBeVisible();
  await expect(heading).toContainText('Kiambu AA v4');
  // The bag's previous shot, named with the version it ran on.
  await expect(view.getByTestId(TID.shotGuideKey)).toHaveText(/^Previous shot · v\d+ · \d+\.\d s/);
  // The heading row holds still (D291): the same height, in the same place.
  const live = await box(heading);
  expect(live.height).toBeCloseTo(idle.height, 0);
  expect(live.y).toBeCloseTo(idle.y, 0);
  await page.evaluate(() => (window as CafaiMockWindow).__CAFAI_MOCK__?.setSpeed(25));
  await expect(view).toContainText('Last shot', { timeout: 60_000 });
  await expect(heading).toContainText('Kiambu AA v4');
});

test('after New bag, the header says which profile is still on the machine', async ({ page }) => {
  await openDemo(page);
  await page.getByTestId(TID.newBag).click();
  await expect(page.getByTestId(TID.activeVersion)).toHaveText('No profile yet');
  const still = page.getByTestId(TID.stillOnMachine);
  await expect(still).toHaveText('Kiambu AA v4 is still on the machine');
  // Inside the header, never past the window's edge.
  const width = page.viewportSize()!.width;
  const s = await box(still);
  expect(s.x + s.width).toBeLessThanOrEqual(width);
});

test("History marks Active only the version on the machine; the other bag's version in use reads Current", async ({ page }) => {
  await openDemo(page);
  await goTo(page, 'history');
  const bags = page.locator('[data-testid^="history-bag-"]');
  await expect(bags).toHaveCount(2);

  await bags.filter({ hasText: 'Kiambu AA' }).click();
  const v4 = page.getByTestId(TID.historyVersion(4));
  await expect(v4).toHaveAttribute('data-on-machine', 'true');
  await expect(v4.locator('.MuiChip-root')).toHaveText('Active');
  await expect(page.getByText('Active', { exact: true })).toHaveCount(1);

  await page.getByRole('button', { name: 'All bags' }).click();
  await bags.filter({ hasText: 'Santos' }).click();
  const santos = page.locator('[data-testid^="history-version-"][data-status="active"]');
  await expect(santos).toHaveCount(1);
  await expect(santos.locator('.MuiChip-root')).toHaveText('Current');
  await expect(santos).not.toHaveAttribute('data-on-machine');
  await expect(page.getByText('Active', { exact: true })).toHaveCount(0);
});
