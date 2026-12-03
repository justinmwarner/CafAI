import { expect, test, type Locator, type Page } from '@playwright/test';
import { SETTINGS_GROUP_IDS } from '../src/ui/settings/groupIds.ts';
import { TID } from '../src/ui/testIds.ts';
import { goTo, machineRow, openApp, openSettingsGroup, pullShot, saveApiKey, sendChat, type Screen } from './helpers.ts';

/**
 * The phone layout (D84), upright and on its side: one screen at a time
 * under a slim top bar, four tabs at the bottom (a rail on the left when the
 * phone lies on its side), Exit, Decaid settings and the machine row (its
 * icons alone, D90) on every screen, Settings' groups each a page of its own
 * (D232), and nothing wider than the screen. The Shot tab is the Shot view's
 * big graph (D92).
 */

/** How wide the page and its scrolling boxes are against the window, and any box that scrolls sideways. */
async function widths(page: Page, frameTestId: string) {
  return page.evaluate((frameId) => {
    const describe = (el: Element) =>
      `${el.tagName.toLowerCase()}${el.getAttribute('data-testid') ? `[data-testid=${el.getAttribute('data-testid')}]` : ''}.${[...el.classList].join('.')}`;
    // A box with more content than it shows, and a sideways scroll to reach it.
    const sideways = [...document.querySelectorAll('*')]
      .filter((el) => {
        const { overflowX } = getComputedStyle(el);
        return (overflowX === 'auto' || overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 1;
      })
      .map((el) => `${describe(el)}: ${el.scrollWidth} > ${el.clientWidth}`);
    // The app's frame clips (overflow hidden), but a clipped box still scrolls from script
    // (a scroll into view does it), panning the whole app: it must hold nothing past its edges.
    const frame = document.querySelector(`[data-testid="${frameId}"]`);
    return {
      window: window.innerWidth,
      html: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
      sideways,
      frame: frame && {
        overflowX: frame.scrollWidth - frame.clientWidth,
        overflowY: frame.scrollHeight - frame.clientHeight,
        scrolledX: frame.scrollLeft,
        scrolledY: frame.scrollTop,
      },
    };
  }, frameTestId);
}

async function expectNoSidewaysOverflow(page: Page, where: string): Promise<void> {
  const seen = await widths(page, TID.appReady);
  expect(seen.html, `${where}: the page is no wider than the screen`).toBeLessThanOrEqual(seen.window);
  expect(seen.body, `${where}: the body is no wider than the screen`).toBeLessThanOrEqual(seen.window);
  expect(seen.sideways, `${where}: nothing scrolls sideways`).toEqual([]);
  expect(seen.frame, `${where}: the app's frame`).not.toBeNull();
  // Within a pixel of rounding.
  expect(seen.frame!.overflowX, `${where}: the app's frame holds nothing past its sides`).toBeLessThanOrEqual(1);
  expect(seen.frame!.overflowY, `${where}: the app's frame holds nothing past its bottom`).toBeLessThanOrEqual(1);
  expect([seen.frame!.scrolledX, seen.frame!.scrolledY], `${where}: the app's frame has not panned`).toEqual([0, 0]);
}

interface TabScreen {
  screen: Screen;
  tab: string;
  hash: string;
  /** Something only that screen shows. */
  shows: (page: Page) => Locator;
}

const SCREENS: readonly TabScreen[] = [
  {
    screen: 'coach',
    tab: TID.tabCoach,
    hash: '#/',
    shows: (page) => page.getByRole('heading', { name: 'Add your Anthropic API key to start coaching' }),
  },
  { screen: 'shot', tab: TID.tabShot, hash: '#/shot', shows: (page) => page.getByTestId(TID.shotView) },
  { screen: 'history', tab: TID.tabHistory, hash: '#/history', shows: (page) => page.getByRole('heading', { name: 'History', level: 1 }) },
  { screen: 'settings', tab: TID.tabSettings, hash: '#/settings', shows: (page) => page.getByRole('heading', { name: 'Settings', level: 1 }) },
];

const hashOf = (page: Page) => new URL(page.url()).hash;

/** The room the app keeps at the bottom for the home indicator, in px (src/ui/platform/safeArea.ts). */
function bottomInset(page: Page): Promise<number> {
  return page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-bottom')));
}

test('every tab shows its screen, with Exit and Decaid settings, and nothing runs off the side', async ({ page }) => {
  await openApp(page);
  const { width, height } = page.viewportSize()!;
  // The phone's navigation, not the tablet's, and the machine row in the top bar: icons upright, words on its side.
  await expect(page.getByTestId(TID.navCoach)).toHaveCount(0);
  if (height > width) await expect(machineRow(page)).toHaveAttribute('data-icons', 'true');
  else await expect(machineRow(page)).not.toHaveAttribute('data-icons');
  // The page fills the phone's screen, so the home indicator's room is inferred: 34 px upright, 21 px on its side.
  const inset = await bottomInset(page);
  expect(inset).toBe(height > width ? 34 : 21);

  // Twice round, so every tab is reached from another one.
  for (const round of [1, 2]) {
    for (const { screen, tab, hash, shows } of SCREENS) {
      const where = `${screen} (round ${round})`;
      await goTo(page, screen);
      expect(hashOf(page), where).toBe(hash);
      await expect(page.getByTestId(tab), where).toHaveAttribute('aria-current', 'page');
      for (const other of SCREENS.filter((s) => s.tab !== tab)) {
        await expect(page.getByTestId(other.tab), where).not.toHaveAttribute('aria-current', 'page');
      }
      await expect(shows(page), where).toBeVisible();
      // The ways out and the machine row, whole and on screen.
      await expect(page.getByTestId(TID.exitToSkins), where).toBeInViewport({ ratio: 1 });
      await expect(page.getByTestId(TID.decaidSettings), where).toBeInViewport({ ratio: 1 });
      await expect(machineRow(page), where).toBeInViewport({ ratio: 1 });
      await expect(page.getByTestId(TID.barStateWord), where).toBeInViewport({ ratio: 1 });
      // Every tab stays whole on screen too, clear of the home indicator.
      for (const other of SCREENS) {
        const tabButton = page.getByTestId(other.tab);
        await expect(tabButton, where).toBeInViewport({ ratio: 1 });
        const box = (await tabButton.boundingBox())!;
        expect(box.y + box.height, `${where}: the ${other.screen} tab clears the home indicator`).toBeLessThanOrEqual(height - inset);
      }
      await expectNoSidewaysOverflow(page, where);
    }
  }
});

test("each of Settings' groups is a page with its way back, under the Settings tab, and nothing runs off the side", async ({ page }) => {
  await openApp(page);
  // The Settings tab is the list; every card is on one of its groups' pages, each checked as the tab's screens are.
  for (const group of SETTINGS_GROUP_IDS) {
    const where = `Settings > ${group}`;
    await openSettingsGroup(page, group);
    await expect(page.getByTestId(TID.settingsList), where).toHaveCount(0);
    await expect(page.getByTestId(TID.settingsBack), where).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId(TID.tabSettings), where).toHaveAttribute('aria-current', 'page');
    await expectNoSidewaysOverflow(page, where);
  }
});

test('the Shot tab has the big graph, and the top bar the machine row: named icons upright, words on its side', async ({ page }) => {
  await openApp(page);
  const { width, height } = page.viewportSize()!;
  const upright = height > width;
  await goTo(page, 'shot');
  await expect(page.getByTestId(TID.shotView)).toBeVisible();
  await expect(page.getByTestId(TID.liveGraph)).toBeInViewport({ ratio: 1 });
  // The full graph, with its five readouts.
  await expect(page.getByRole('list', { name: 'Shot readouts' })).toBeVisible();
  // The four starts and Sleep, each named and a full touch target; no Stop while nothing runs. Upright their icons
  // alone, each its name in a tooltip on a hover; on its side, with the room, each icon over its word.
  for (const [name, id] of [
    ['Espresso', TID.espressoButton],
    ['Steam', TID.steamButton],
    ['Flush', TID.flushButton],
    ['Hot water', TID.hotWaterButton],
    ['Sleep', TID.sleepWakeButton],
  ] as const) {
    const button = machineRow(page).getByRole('button', { name, exact: true });
    await expect(button).toHaveAttribute('data-testid', id);
    await expect(button).toHaveText(upright ? '' : name);
    await expect(button).toBeInViewport({ ratio: 1 });
    const box = (await button.boundingBox())!;
    expect(Math.min(box.width, box.height), `${name} is a full touch target`).toBeGreaterThanOrEqual(43.5);
    if (upright) {
      await button.hover();
      await expect(page.getByRole('tooltip').filter({ hasText: new RegExp(`^${name}$`) })).toBeVisible();
    }
  }
  await expect(machineRow(page).getByTestId(TID.stopButton)).toHaveCount(0);
  // The ways out are icons too, named.
  await expect(page.getByTestId(TID.exitToSkins)).toHaveAccessibleName(/^Exit to /);
  await expect(page.getByTestId(TID.decaidSettings)).toHaveAccessibleName('Decaid settings');
  for (const id of [TID.exitToSkins, TID.decaidSettings]) await expect(page.getByTestId(id)).toHaveText('');
  await expectNoSidewaysOverflow(page, 'the Shot tab');
});

test("Sleep and Wake are in the top bar, and the machine's state is in words there, on every tab", async ({ page }) => {
  await openApp(page, '#/', 2);
  const { width, height } = page.viewportSize()!;
  const bar = page.getByRole('banner');
  const row = machineRow(page);
  const sleepWake = row.getByTestId(TID.sleepWakeButton);
  const state = bar.getByTestId(TID.barStateWord);
  // Beside the row on its side; upright, on a line of its own under it, still in the bar.
  await expect(bar.getByTestId(TID.barState)).toHaveAttribute('data-placement', height > width ? 'line' : 'inline');
  await expect(state).toHaveText('Ready');
  // Readable from a step back: not the row's small labels.
  expect(Number.parseFloat(await state.evaluate((el) => getComputedStyle(el.parentElement!).fontSize))).toBeGreaterThanOrEqual(15);

  // Sleep, in reach without opening anything or scrolling the chat.
  await expect(sleepWake).toBeInViewport({ ratio: 1 });
  await sleepWake.tap();
  await expect(state).toHaveText('Sleeping');
  await expect(row.getByRole('button')).toHaveCount(1);
  await expect(sleepWake).toHaveAccessibleName('Wake');
  // On every tab, as it is in the bar.
  for (const screen of ['shot', 'history', 'settings', 'coach'] as const) {
    await goTo(page, screen);
    await expect(state, screen).toHaveText('Sleeping');
    await expect(state, screen).toBeInViewport({ ratio: 1 });
    await expect(sleepWake, screen).toBeInViewport({ ratio: 1 });
  }

  // Wake: warming up, the minutes until it is ready, whole.
  await expect(sleepWake).toBeEnabled();
  await sleepWake.tap();
  await expect(state).toHaveText('Heating');
  const readyIn = bar.getByTestId(TID.barReadyIn);
  await expect(readyIn).toHaveText(/^Ready in about [1-5] min$/);
  await expect(readyIn).toBeInViewport({ ratio: 1 });
  expect(await readyIn.evaluate((el) => el.scrollWidth <= el.clientWidth), 'the minutes are not cut short').toBe(true);
  await expect(sleepWake).toHaveAccessibleName('Sleep');
  await expectNoSidewaysOverflow(page, 'the top bar while heating');
});

test('the bag header keeps the picker, the version and New bag on one row', async ({ page }) => {
  await openApp(page);
  await saveApiKey(page);
  await goTo(page, 'coach');
  await page.getByTestId(TID.newBag).click();
  await sendChat(page, 'Kiambu AA, light roast, washed, blackcurrant and grapefruit');
  await page.getByTestId(TID.templatePick('blooming-espresso')).click();
  await expect(page.getByTestId(TID.activeVersion)).toContainText('Kiambu AA v1');

  // A shot from Espresso in the top bar, a taste and a confirmed change: v2, a longer version line.
  // The shot takes the screen by itself, and the coach comes back with its card.
  await pullShot(page);
  await expect(page.getByTestId(TID.shotCard)).toBeVisible({ timeout: 60_000 });
  await page.getByTestId(TID.optionChip('Sour / sharp')).click();
  await page.getByTestId(TID.diffConfirm).click();
  await expect(page.getByTestId(TID.activeVersion)).toContainText('Kiambu AA v2');

  // Inside <main>, so a plain header to assistive tech, not the banner landmark.
  const header = page.locator('header[aria-label="Bag"]');
  const parts = {
    picker: page.getByTestId(TID.bagPicker),
    version: page.getByTestId(TID.activeVersion),
    newBag: header.getByRole('button', { name: 'New bag' }),
  };
  // No Undo: the coach brings an earlier version back (D300).
  await expect(header.getByRole('button')).toHaveCount(1);
  await expect(parts.newBag).toHaveAttribute('data-testid', TID.newBag);
  const row = (await header.boundingBox())!;
  for (const [name, part] of Object.entries(parts)) {
    await expect(part, name).toBeInViewport({ ratio: 1 });
    const box = (await part.boundingBox())!;
    // One row: each part's middle on the header's middle, and inside the header.
    expect(Math.abs(box.y + box.height / 2 - (row.y + row.height / 2)), `${name} sits on the header's one row`).toBeLessThanOrEqual(4);
    expect(box.x + box.width, `${name} ends inside the header`).toBeLessThanOrEqual(row.x + row.width);
  }
  const newBag = (await parts.newBag.boundingBox())!;
  expect(newBag.width).toBeGreaterThanOrEqual(47.5);
  expect(newBag.height).toBeGreaterThanOrEqual(47.5);
  expect(row.height, 'the header is one row tall').toBeLessThanOrEqual(65);
  await expectNoSidewaysOverflow(page, 'the coach with a bag');
});

/** Each of the top bar's buttons, by its name, whole on screen and a 44 px target; and the bar holds nothing past its sides. */
async function expectBarFits(page: Page, where: string): Promise<void> {
  const bar = page.getByRole('banner');
  const buttons = bar.locator('button, a[href]');
  const count = await buttons.count();
  expect(count, `${where}: the bar has its buttons`).toBeGreaterThanOrEqual(3);
  for (let i = 0; i < count; i += 1) {
    const button = buttons.nth(i);
    const name = `${where}: ${await button.getAttribute('aria-label') ?? await button.textContent()}`;
    await expect(button, name).toBeInViewport({ ratio: 1 });
    const box = (await button.boundingBox())!;
    expect(Math.min(box.width, box.height), `${name} is a full touch target`).toBeGreaterThanOrEqual(43.5);
  }
  const row = bar.locator(':scope > div').first();
  expect(await row.evaluate((el) => el.scrollWidth - el.clientWidth), `${where}: the bar's row holds nothing past its sides`).toBeLessThanOrEqual(0);
  await expectNoSidewaysOverflow(page, where);
}

test("a 320 px phone's top bar fits: the row, Sleep, Decaid settings and Exit, each a 44 px target", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone-390x844', 'sets its own window');
  await page.setViewportSize({ width: 320, height: 640 });
  await openApp(page, '#/', 2);
  const row = machineRow(page);
  await expect(row.getByRole('button')).toHaveCount(5);
  for (const screen of ['coach', 'shot', 'history', 'settings'] as const) {
    await goTo(page, screen);
    await expectBarFits(page, `the ${screen} tab`);
  }

  // Steam: Stop in its place, the same size; then back.
  await row.getByTestId(TID.steamButton).tap();
  await expect(row.getByTestId(TID.stopButton)).toBeVisible();
  await expectBarFits(page, 'while steaming');
  await row.getByTestId(TID.stopButton).tap();
  await expect(row.getByTestId(TID.stopButton)).toHaveCount(0);

  // Asleep: Wake alone, in Sleep's place.
  const sleepWake = row.getByTestId(TID.sleepWakeButton);
  await expect(sleepWake).toBeEnabled();
  await sleepWake.tap();
  await expect(sleepWake).toHaveAccessibleName('Wake');
  await expectBarFits(page, 'asleep');
});
