import { expect, test, type Page } from '@playwright/test';
import { TID } from '../src/ui/testIds.ts';

/**
 * The coach's bag header: what a keyboard sees of the bag picker (D-QAC-1),
 * and how a long bag name fits (D-QAC-2). The demo's chat, in a window of
 * each size the app is drawn for; the spec sets the window itself, so one
 * project runs it.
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

/** A bag of this name in the demo, on its first suggested profile. */
async function startBag(page: Page, name: string): Promise<void> {
  await page.getByTestId(TID.newBag).click();
  await page.getByTestId(TID.beanTypeDetails).click();
  const card = page.getByTestId(TID.bagConfirm);
  await card.getByRole('textbox', { name: 'Name' }).fill(name);
  await card.getByRole('button', { name: 'Confirm' }).click();
  await page.getByTestId(TID.templatePick('blooming-espresso')).click();
  await expect(page.getByTestId(TID.activeVersion)).toContainText('v1');
}

/** How the header shows the bag and its version: cut or whole, and whether everything stays inside it. */
function header(page: Page) {
  return page.locator('header[aria-label="Bag"]').evaluate(
    (root, ids) => {
      const by = (id: string) => root.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
      const label = by(ids.label);
      const picker = by(ids.picker);
      const version = by(ids.version);
      const style = getComputedStyle(picker);
      const number = [...version.querySelectorAll('span')].find((span) => /^\s*v\d+$/.test(span.textContent ?? ''))!;
      return {
        nameCut: label.scrollWidth > label.clientWidth,
        nameEnds: getComputedStyle(label).textOverflow,
        // The select's own words, which the browser cuts mid-letter, are not drawn.
        selectInk: style.webkitTextFillColor,
        selectHeight: picker.getBoundingClientRect().height,
        pickerWidth: Math.round(picker.getBoundingClientRect().width),
        labelWidth: Math.round(label.getBoundingClientRect().width),
        versionCut: [...version.querySelectorAll<HTMLElement>('span')].some((span) => span.scrollWidth > span.clientWidth && getComputedStyle(span).overflow === 'hidden' && span.clientWidth > 1),
        numberWhole: number.getBoundingClientRect().right <= version.getBoundingClientRect().right + 0.5,
        fits: root.scrollWidth <= root.clientWidth,
        oneRow: [picker, version].every((el) => {
          const [a, b] = [el, by(ids.newBag)].map((each) => each.getBoundingClientRect()) as [DOMRect, DOMRect];
          return Math.abs(a.top + a.height / 2 - (b.top + b.height / 2)) < 2;
        }),
      };
    },
    { label: TID.bagPickerLabel, picker: TID.bagPicker, version: TID.activeVersion, newBag: TID.newBag },
  );
}

test("a long bag name shows whole while the version's profile name gives way; a longer one ends in an ellipsis", async ({ page }) => {
  await openDemo(page, SIZES[0]);
  await startBag(page, 'Ethiopia Chelchele Natural');
  const fits = await header(page);
  expect(fits).toMatchObject({ nameCut: false, versionCut: true, numberWhole: true, fits: true, oneRow: true, selectInk: 'rgba(0, 0, 0, 0)' });
  expect(fits.selectHeight).toBeGreaterThanOrEqual(47.5);
  expect(fits.pickerWidth, 'the whole label opens the list').toBe(fits.labelWidth);

  await startBag(page, 'Ethiopia Chelchele Natural Anaerobic 72');
  for (const size of [...SIZES, { width: 320, height: 640 }]) {
    await page.setViewportSize(size);
    await expect
      .poll(() => header(page), { message: `${size.width}x${size.height}` })
      .toMatchObject({ nameCut: true, nameEnds: 'ellipsis', numberWhole: true, fits: true, oneRow: true, selectInk: 'rgba(0, 0, 0, 0)' });
  }

  // Back on a short name the picker is as wide as that name, not as the longest in its list.
  await page.setViewportSize(SIZES[2]);
  await page.getByTestId(TID.bagPicker).selectOption({ label: 'Kiambu AA' });
  await expect(page.getByTestId(TID.bagPickerLabel)).toHaveText('Kiambu AA');
  expect((await header(page)).pickerWidth).toBeLessThan(180);
});
