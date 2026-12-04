import { expect, test, type Locator, type Page } from '@playwright/test';
import { TID } from '../src/ui/testIds.ts';
import { goTo, openApp, pullShot, saveApiKey } from './helpers.ts';

/**
 * The keyboard keeps its place in the chat (D298): a control pressed from
 * the keyboard that turns into text, or is held while the coach works, hands
 * the focus on rather than to the page, with a ring where it went; a tap
 * moves nothing. On a phone on its side, where the dial-in was reported.
 */

test.beforeEach(({ page: _page }, testInfo) => {
  test.skip(testInfo.project.name !== 'tablet-962x602', 'sets its own window');
});

/** Where the focus is, as something to compare: the page, or an element of the chat (and which). */
function focusOf(page: Page) {
  return page.evaluate(() => {
    const active = document.activeElement;
    if (!active || active === document.body) return { where: 'page' } as const;
    return {
      where: active.closest('[data-testid="chat"]') ? 'chat' : 'elsewhere',
      role: active.getAttribute('role'),
      testId: active.getAttribute('data-testid'),
      label: active.getAttribute('aria-label'),
      ring: active.matches(':focus-visible'),
    } as const;
  });
}

async function pressEnter(page: Page, control: Locator): Promise<void> {
  await control.focus();
  await page.keyboard.press('Enter');
}

/** The focus went on into the chat, with a ring, never to the page. */
async function expectPlaceKept(page: Page, what: string): Promise<void> {
  await expect.poll(() => focusOf(page), { message: what }).toMatchObject({ where: 'chat', ring: true });
}

test('a whole dial-in from the keyboard never drops the focus to the page', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await openApp(page, '#/', 10);
  await saveApiKey(page);
  await goTo(page, 'coach');
  await page.getByTestId(TID.newBag).click();

  await pressEnter(page, page.getByTestId(TID.beanTypeDetails));
  const card = page.getByTestId(TID.bagConfirm);
  const name = card.getByRole('textbox', { name: 'Name' });
  await expect(name, 'Type the details opens on the Name').toBeFocused();
  await page.keyboard.type('Kiambu AA');

  await pressEnter(page, card.getByRole('button', { name: 'Confirm' }));
  await expectPlaceKept(page, 'after the details card Confirm');

  const pick = page.getByTestId(TID.templatePick('blooming-espresso'));
  await pressEnter(page, pick);
  await expectPlaceKept(page, 'after Use this');
  await expect(page.getByText('Loaded Kiambu AA v1 on the machine.')).toBeVisible();

  await pullShot(page);
  await expect(page.getByTestId(TID.shotCard)).toBeVisible({ timeout: 60_000 });
  const sour = page.getByTestId(TID.optionChip('Sour / sharp'));
  await expect(sour).toBeVisible({ timeout: 60_000 });
  await pressEnter(page, sour);
  await expectPlaceKept(page, 'after a taste chip');

  const confirm = page.getByTestId(TID.diffConfirm);
  await expect(confirm).toBeEnabled();
  await pressEnter(page, confirm);
  await expectPlaceKept(page, "after the change card's Confirm");
  await expect(page.getByTestId(TID.activeVersion)).toContainText('v2');
  await expectPlaceKept(page, 'once the change is saved');
});

test('a tap moves no focus and draws no ring; a held Enter does nothing more where the focus went', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await openApp(page, '#/', 10);
  await saveApiKey(page);
  await goTo(page, 'coach');
  await page.getByTestId(TID.newBag).click();
  await page.getByTestId(TID.beanTypeDetails).tap();
  const card = page.getByTestId(TID.bagConfirm);
  // The thread draws a step after the tap (D317): until the card is in, the focus is still on the button tapped.
  await expect(card).toBeVisible();
  await expect(page.getByTestId(TID.beanTypeDetails)).toHaveCount(0);
  await expect.poll(() => focusOf(page)).not.toMatchObject({ testId: null, ring: true });
  expect((await focusOf(page)).where).not.toBe('chat');

  await card.getByRole('textbox', { name: 'Name' }).fill('Kiambu AA');
  await card.getByRole('button', { name: 'Confirm' }).tap();
  const pick = page.getByTestId(TID.templatePick('blooming-espresso'));
  await expect(pick).toBeVisible();
  await pick.focus();
  // Held: the first Enter picks, the repeats land on the card the focus went to.
  await page.keyboard.down('Enter');
  await expectPlaceKept(page, 'after Use this');
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expect(page.getByTestId(TID.activeVersion)).toContainText('v1');
  expect(await focusOf(page)).toMatchObject({ role: 'article' });
});
