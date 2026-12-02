import { expect, test, type Page } from '@playwright/test';
import type { CafaiMockWindow } from '../mock/browser.ts';
import { TID } from '../src/ui/testIds.ts';
import { everythingDecaidSaw, mirroredText, openApp, pullShot, recordRequests, saveApiKey, sendChat } from './helpers.ts';

/**
 * The whole dial-in loop against the mock: new bag -> template suggestions ->
 * pick -> v1 uploaded -> scripted fake shot -> taste feedback -> one bounded
 * change confirmed as v2 -> per-bean history. The model is the scripted fake
 * in mock/anthropic (docs/briefs/ENGINE_PROTOCOL.md), Decaid is the MSW mock.
 */
test('new bag to confirmed v2 and history', async ({ page }) => {
  const seen = recordRequests(page);
  await openApp(page);
  await saveApiKey(page);

  await page.getByTestId(TID.navCoach).click();
  await page.getByTestId(TID.newBag).click();
  await expect(page.getByTestId(TID.chat)).toContainText('origin');

  await sendChat(page, 'Kiambu AA, light roast, washed, blackcurrant and grapefruit');

  // 2-5 template suggestions with confidence; a light roast ranks Blooming first.
  const cards = page.locator('[data-testid^="template-card-"]');
  await expect(cards.first()).toBeVisible();
  const count = await cards.count();
  expect(count).toBeGreaterThanOrEqual(2);
  expect(count).toBeLessThanOrEqual(5);
  await page.getByTestId(TID.templatePick('blooming-espresso')).click();
  await expect(page.getByTestId(TID.activeVersion)).toContainText('Kiambu AA v1');
  // The native bag picker opens only from the select itself: a full touch target.
  expect((await page.getByTestId(TID.bagPicker).boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(47.5);

  // Pull the scripted fake shot from Espresso in the top bar's machine row.
  await pullShot(page);
  await expect(page.getByTestId(TID.shotCard)).toBeVisible({ timeout: 60_000 });

  // Tappable taste options, "Other" always last.
  const chips = page.locator('[data-testid^="option-"]');
  await expect(chips.last()).toHaveText(/Other/);
  await page.getByTestId(TID.optionChip('Sour / sharp')).click();

  // One bounded change as a plain-language diff that needs a confirm tap.
  const diff = page.getByTestId(TID.diffCard);
  await expect(diff).toBeVisible();
  await expect(diff).toContainText('Brew temperature');
  await expect(page.getByTestId(TID.activeVersion)).toContainText('v1');
  await page.getByTestId(TID.diffConfirm).click();
  await expect(page.getByTestId(TID.activeVersion)).toContainText('Kiambu AA v2');

  // Per-bean version history.
  await page.getByTestId(TID.navHistory).click();
  const bag = page.locator('[data-testid^="history-bag-"]').first();
  await bag.click();
  await expect(page.getByTestId(TID.historyVersion(1))).toBeVisible();
  await expect(page.getByTestId(TID.historyVersion(2))).toBeVisible();
  await expect(page.getByTestId(TID.historyVersion(2))).toContainText('Brew temperature');

  // Non-secret records reach Decaid's store (debounced); the API key never
  // reaches Decaid at all: not in a request, the store, a shot, or the workflow.
  await expect.poll(() => mirroredText(page), { timeout: 15_000 }).toContain('Kiambu AA v2');
  expect(await everythingDecaidSaw(page)).not.toContain('sk-ant-e2e-test');
  // The key goes to Anthropic in its header only, and nowhere else.
  const isAnthropic = (url: string) => new URL(url).hostname === 'api.anthropic.com';
  const toAnthropic = seen.filter((r) => isAnthropic(r.url));
  expect(toAnthropic.length).toBeGreaterThan(0);
  for (const request of toAnthropic) {
    expect(request.headers['x-api-key']).toBe('sk-ant-e2e-test');
    expect(request.body ?? '').not.toContain('sk-ant-e2e-test');
  }
  expect(JSON.stringify(seen.filter((r) => !isAnthropic(r.url)))).not.toContain('sk-ant-e2e-test');
});

/** Rwanda Huye on D-Flow, one bitter shot: the coach proposes 1 °C cooler. */
async function throughCoolerProposal(page: Page) {
  await openApp(page);
  await saveApiKey(page);
  await page.getByTestId(TID.navCoach).click();
  await page.getByTestId(TID.newBag).click();
  await sendChat(page, 'Rwanda Huye, medium roast, natural');
  await page.getByTestId(TID.templatePick('d-flow')).click();
  await expect(page.getByTestId(TID.activeVersion)).toContainText('Rwanda Huye v1');
  await pullShot(page);
  await expect(page.getByTestId(TID.shotCard)).toBeVisible({ timeout: 60_000 });
  await page.getByTestId(TID.optionChip('Bitter / harsh')).click();
  await expect(pendingCard(page)).toContainText('Lower brew temperature');
}

/** The change card waiting for Confirm or Not now. */
const pendingCard = (page: Page) => page.locator(`[data-testid="${TID.diffCard}"][data-status="pending"]`);

/** The brew temperature the mock machine runs now, from Decaid's workflow. */
async function machineTemperature(page: Page): Promise<number> {
  return page.evaluate(() => {
    const state = (window as CafaiMockWindow).__CAFAI_MOCK__?.state;
    if (!state) throw new Error('The mock Decaid is not running.');
    return (state.getWorkflow().profile as { steps: { temperature: number }[] }).steps[0]!.temperature;
  });
}

test('the coach brings v1 back on a change card, and the barista can go forward again (D-QAU-2)', async ({ page }) => {
  await throughCoolerProposal(page);
  const v1Temperature = await machineTemperature(page);
  await page.getByTestId(TID.diffConfirm).click();
  await expect(page.getByTestId(TID.activeVersion)).toContainText('Rwanda Huye v2');
  await expect.poll(() => machineTemperature(page)).toBe(v1Temperature - 1);
  // No Undo anywhere: going back is the coach's.
  await expect(page.getByRole('button', { name: /undo/i })).toHaveCount(0);

  // Asked in words, the coach offers v1 on a card; nothing loads before Confirm.
  await sendChat(page, 'Can we go back to v1?');
  const back = pendingCard(page);
  await expect(back).toContainText('Go back to v1');
  await expect(back).toContainText('The recipe of Rwanda Huye v1');
  await expect(back).toContainText('Rwanda Huye v3');
  await expect(page.getByTestId(TID.activeVersion)).toContainText('Rwanda Huye v2');
  await back.getByTestId(TID.diffConfirm).click();

  // v1's recipe on the machine, as v3 in the header.
  await expect(page.getByTestId(TID.activeVersion)).toContainText('Rwanda Huye v3');
  await expect.poll(() => machineTemperature(page)).toBe(v1Temperature);
  await expect(page.getByTestId(TID.chat)).toContainText('Done. v3 is on the machine.');

  // Forward again: v2's recipe, as v4.
  await sendChat(page, 'Actually, take me back to v2.');
  await expect(pendingCard(page)).toContainText('Go back to v2');
  await pendingCard(page).getByTestId(TID.diffConfirm).click();
  await expect(page.getByTestId(TID.activeVersion)).toContainText('Rwanda Huye v4');
  await expect.poll(() => machineTemperature(page)).toBe(v1Temperature - 1);

  // History keeps every step, in order.
  await page.getByTestId(TID.navHistory).click();
  await page.locator('[data-testid^="history-bag-"]').first().click();
  await expect(page.getByTestId(TID.historyVersion(3))).toContainText('Go back to v1');
  await expect(page.getByTestId(TID.historyVersion(4))).toContainText('Go back to v2');
  await expect(page.getByTestId(TID.historyVersion(4))).toHaveAttribute('data-status', 'active');
});

test('Not now, then asked again: the coach offers the same change again (D-QAU-3)', async ({ page }) => {
  await throughCoolerProposal(page);
  await page.getByTestId(TID.diffCancel).click();
  const declined = page.locator(`[data-testid="${TID.diffCard}"][data-status="declined"]`);
  await expect(declined).toContainText('Changed your mind? Ask the coach for it.');
  await expect(page.getByTestId(TID.chat)).toContainText('OK, we keep v1 as it is.');
  await expect(page.getByTestId(TID.activeVersion)).toContainText('Rwanda Huye v1');

  await sendChat(page, 'Actually, go ahead with it after all.');
  const again = pendingCard(page);
  await expect(again).toContainText('Lower brew temperature');
  await again.getByTestId(TID.diffConfirm).click();
  await expect(page.getByTestId(TID.activeVersion)).toContainText('Rwanda Huye v2');
});
