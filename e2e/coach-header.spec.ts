import { expect, test, type Page } from '@playwright/test';
import { TID } from '../src/ui/testIds.ts';

/**
 * The coach's bag header (D-QAC-1): what a keyboard sees of it. The demo's
 * chat, in a window of each size the app is drawn for; the spec sets the
 * window itself, so one project runs it.
 */

const SIZES = [
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 962, height: 602 },
  { width: 1180, height: 820 },
] as const;

test.beforeEach(({ page: _page }, testInfo) => {
  test.skip(testInfo.project.name !== 'tablet-962x602', 'sets its own window');
});

async function openDemo(page: Page, size: { width: number; height: number }): Promise<void> {
  await page.setViewportSize(size);
  await page.goto('./?demo=1&mockSpeed=25#/');
  await expect(page.getByTestId(TID.activeVersion)).toContainText('Kiambu AA v4');
}

for (const size of SIZES) {
  test(`the bag picker shows a ring for a keyboard and none for a tap (${size.width}x${size.height})`, async ({ page }) => {
    await openDemo(page, size);
    const picker = page.getByTestId(TID.bagPicker);
    const outline = () => picker.evaluate((el) => `${getComputedStyle(el).outlineStyle} ${getComputedStyle(el).outlineWidth}`);

    await page.getByTestId(TID.undoButton).focus();
    await page.keyboard.press('Shift+Tab');
    await expect(picker).toBeFocused();
    expect(await outline()).toBe('solid 2px');

    await picker.blur();
    await picker.tap();
    expect(await outline()).toMatch(/^none/);
  });
}
