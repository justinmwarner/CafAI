import { expect, test, type Locator, type Page } from '@playwright/test';
import type { CafaiMockWindow } from '../mock/browser.ts';
import { TID } from '../src/ui/testIds.ts';
import { machineRow, openApp, openSettingsGroup, pullShot } from './helpers.ts';

/**
 * The keyboard keeps its place where a control it is on is held, goes or
 * is disabled under it, outside the coach's chat (D-QLF-1 to D-QLF-4): the
 * machine row's starts after a run, Next step, the alert's Connect and the
 * API key's field. In a browser, as only a browser moves the focus off a
 * disabled button by itself.
 */

/** The focus on a control, as Tab leaves it: a key was the last thing pressed. */
async function tabTo(page: Page, target: Locator): Promise<void> {
  await page.keyboard.press('Tab');
  await target.focus();
  await expect(target).toBeFocused();
}

const commands = (page: Page) => page.evaluate(() => [...(window as CafaiMockWindow).__CAFAI_MOCK__!.state.machineCommands]);

test.describe('the machine row after a run', () => {
  test('a Tab in the second the starts are held goes into the row, and a key there starts nothing until the hold is over', async ({ page }) => {
    await openApp(page, '#/', 1);
    const row = machineRow(page);
    await tabTo(page, row.getByTestId(TID.flushButton));
    await page.keyboard.press('Enter');
    await expect(row.getByTestId(TID.stopButton)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(row).toBeFocused();
    // At once, within the hold: the row's first start, still held.
    await page.keyboard.press('Tab');
    const espresso = row.getByTestId(TID.espressoButton);
    await expect(espresso).toBeFocused();
    await expect(espresso).toHaveAttribute('aria-disabled', 'true');
    await page.keyboard.press('Enter');
    expect((await commands(page)).slice(-2)).toEqual(['flush', 'idle']);
    // Held, it stays where it is; live again, the same key pulls a shot.
    await expect(espresso).toBeEnabled();
    await expect(espresso).toBeFocused();
  });

  test('a shot that ends by itself under Stop: the row has the focus, and Tab is the first start', async ({ page }) => {
    await openApp(page, '#/', 10);
    const row = machineRow(page);
    await tabTo(page, row.getByTestId(TID.espressoButton));
    await page.keyboard.press('Enter');
    const stop = row.getByTestId(TID.stopButton);
    await expect(stop).toBeFocused();
    await expect(stop).toHaveCount(0, { timeout: 30_000 });
    await expect(row).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(row.getByTestId(TID.espressoButton)).toBeFocused();
  });
});

test('Next step keeps the focus while its skip goes, and hands it to the machine row when it goes', async ({ page }) => {
  await openApp(page, '#/', 0.5);
  await pullShot(page);
  await expect(page).toHaveURL(/#\/shot$/);
  const view = page.getByTestId(TID.shotView);
  const step = view.getByText(/ · step \d+ of \d+$/);
  const next = view.getByTestId(TID.nextStep);
  await expect(step).toHaveText('Preinfusion temp boost · step 1 of 6');
  await tabTo(page, next);
  await page.keyboard.press('Enter');
  await expect(step).toHaveText('Preinfusion · step 2 of 6');
  await expect(next).toBeFocused();
  // On to the last step, where it goes.
  for (let at = 3; at <= 6; at += 1) {
    await expect(next).toBeEnabled();
    await page.keyboard.press('Enter');
    await expect(step).toHaveText(new RegExp(`step ${at} of 6$`));
  }
  await expect(next).toHaveCount(0);
  await expect(machineRow(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(machineRow(page).getByTestId(TID.stopButton)).toBeFocused();
});

test("the alert's Connect keeps the focus while it looks, and hands it on when it is done", async ({ page }) => {
  await openApp(page);
  const alert = page.getByTestId(TID.machineAlerts);
  await page.evaluate(() => {
    const state = (window as CafaiMockWindow).__CAFAI_MOCK__!.state;
    state.setScaleConnected(false);
    state.setMachineConnected(false);
  });
  await alert.getByRole('button', { name: 'Close' }).click();
  const connectMachine = alert.getByTestId(TID.connectMachine);
  await tabTo(page, connectMachine);
  await page.keyboard.press('Enter');
  // Done: the strip goes, and the machine row above it has the focus.
  await expect(connectMachine).toHaveCount(0);
  await expect(machineRow(page)).toBeFocused();
  // The scale's strip, a few seconds later: its Connect from the keyboard too.
  const connectScale = alert.getByTestId(TID.connectScale);
  await tabTo(page, connectScale);
  await page.keyboard.press('Enter');
  await expect(alert).toHaveCount(0);
  await expect(machineRow(page)).toBeFocused();
});

test.describe('the API key in Settings', () => {
  const field = (page: Page) => page.getByTestId(TID.apiKeyInput);

  test('Enter in the field saves the key and leaves the focus in it', async ({ page }) => {
    await openApp(page, '#/');
    await openSettingsGroup(page, 'coach');
    await tabTo(page, field(page));
    await page.keyboard.type('sk-ant-e2e-test');
    await page.keyboard.press('Enter');
    await expect(page.getByText('Key saved on this device.')).toBeVisible();
    await expect(field(page)).toBeFocused();
    await expect(page.getByLabel('Replace the key')).toBeVisible();
  });

  test('Save key and Forget key hand the focus to the field', async ({ page }) => {
    await openApp(page, '#/');
    await openSettingsGroup(page, 'coach');
    await tabTo(page, field(page));
    await page.keyboard.type('sk-ant-e2e-test');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(page.getByTestId(TID.apiKeySave)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByText('Key saved on this device.')).toBeVisible();
    await expect(field(page)).toBeFocused();

    await tabTo(page, page.getByTestId(TID.forgetKey));
    await page.keyboard.press('Enter');
    await page.getByTestId(TID.forgetKeyConfirm).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByText('The key is gone from this device.')).toBeVisible();
    await expect(field(page)).toBeFocused();
  });
});
