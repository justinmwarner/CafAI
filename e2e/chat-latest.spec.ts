import { expect, test, type Page } from '@playwright/test';
import { TID } from '../src/ui/testIds.ts';

/**
 * Back to the latest message (D-QAC-4): while the thread is scrolled up, the
 * way back is in the prompt row above the composer, never over the thread,
 * in a place kept for it, so the thread keeps its size as it comes and goes.
 * The demo's chat, in each window the app is drawn for; the spec sets the
 * window itself, so one project runs it.
 */

const SIZES = [
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 962, height: 602 },
  { width: 1180, height: 820 },
  { width: 1920, height: 1200 },
] as const;

test.beforeEach(({ page: _page }, testInfo) => {
  test.skip(testInfo.project.name !== 'tablet-962x602', 'sets its own window');
});

const scroller = (page: Page) => page.locator('.MuiChatMessageList-scroller');

async function box(page: Page, testId: string) {
  return page.getByTestId(testId).boundingBox();
}

for (const size of SIZES) {
  test(`the way back to the latest message covers nothing in the thread and never moves it (${size.width}x${size.height})`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto('./?demo=1&mockSpeed=25#/');
    await expect(page.getByTestId(TID.activeVersion)).toContainText('Kiambu AA v4');
    // The taste question is open: the row is at its fullest, Stats, Taste words and Need help?.
    await expect(page.getByTestId(TID.tasteHelp)).toBeVisible();
    const before = await scroller(page).boundingBox();
    const rowBefore = await box(page, TID.statsPrompt);

    await scroller(page).evaluate((el) => el.scrollTo({ top: 0 }));
    const cue = page.getByTestId(TID.latestCue);
    await expect(cue).toBeVisible();
    await expect(page.locator('.MuiChatScrollToBottomAffordance-root')).toHaveCount(0);
    const thread = (await scroller(page).boundingBox())!;
    const at = (await cue.boundingBox())!;
    expect(thread, 'the thread keeps its place and size').toEqual(before);
    expect(await box(page, TID.statsPrompt), 'the prompts keep theirs').toEqual(rowBefore);
    expect(at.y, 'below the thread').toBeGreaterThanOrEqual(thread.y + thread.height - 0.5);
    expect(at.height, 'a touch target').toBeGreaterThanOrEqual(39.5);
    // The prompt row keeps to its lines: the cue sits beside the prompts.
    const help = (await box(page, TID.tasteHelp))!;
    expect(Math.abs(at.y - help.y), 'on the prompts line').toBeLessThan(1);
    await expect(cue).toBeInViewport({ ratio: 1 });

    await cue.click();
    await expect(cue).toHaveCount(0);
    expect(await scroller(page).evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight)).toBeLessThan(2);
    expect(await scroller(page).boundingBox()).toEqual(before);
  });
}
