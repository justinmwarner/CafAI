import { expect, test, type Locator, type Page } from '@playwright/test';
import type { CafaiMockWindow } from '../mock/browser.ts';
import { TID } from '../src/ui/testIds.ts';
import { composerField, goTo, isPhone, machineRow, openApp, pullShot, pullShotOnMachine, saveApiKey, sendChat, statsCard } from './helpers.ts';

/**
 * Shot focus (D85), in every layout. A shot that starts shows itself: the
 * Shot view, in a tablet's main pane or as a phone's Shot tab, with the
 * coach's note. Once the chat has the shot's card the coach comes back by
 * itself, but only from a switch the app made. A shot that starts while the
 * barista types leaves the coach where it is.
 *
 * The shot starts from Espresso in the top bar's machine row, there on every
 * screen of both layouts (D90). One that starts while the barista types is
 * started on the machine itself, as the group-head button does: a tap on
 * Espresso would take the focus from the field.
 *
 * mockSpeed 10 plays the scripted shot (about 30 s of data) in about 3 s:
 * short, but long enough to look at it and move around while it runs.
 */
const SPEED = 10;

type HashLog = Window & { __hashChanges?: string[] };

async function loadFirstVersion(page: Page): Promise<void> {
  await openApp(page, '#/', SPEED);
  await saveApiKey(page);
  await goTo(page, 'coach');
  await page.getByTestId(TID.newBag).click();
  await expect(page.getByTestId(TID.chat)).toContainText('origin');
  await sendChat(page, 'Kiambu AA, light roast, washed, blackcurrant and grapefruit');
  await page.getByTestId(TID.templatePick('blooming-espresso')).click();
  await expect(page.getByTestId(TID.activeVersion)).toContainText('Kiambu AA v1');
  await expect(page.getByText('Loaded Kiambu AA v1 on the machine.')).toBeVisible();
}

/** The screen a shot takes: the Shot view, in a tablet's main pane and on a phone's Shot tab alike. */
function shotScreen(page: Page): Locator {
  return page.getByTestId(TID.shotView);
}

/** The shot route is up with the big graph (its five readouts) and the coach's note, over the hidden coach. */
async function expectShotOnScreen(page: Page): Promise<void> {
  await expect(page).toHaveURL(/#\/shot$/);
  await expect(shotScreen(page)).toBeVisible();
  await expect(page.getByRole('list', { name: 'Shot readouts' })).toBeVisible();
  await expect(page.getByTestId(isPhone(page) ? TID.tabShot : TID.navShot)).toHaveAttribute('aria-current', 'page');
  const note = page.getByTestId(TID.coachNote);
  await expect(note).toBeVisible();
  // Watching the pour, or once it is over, reading the shot.
  await expect(note).toContainText(/watching|Reading the shot/);
  // Still mounted under the shot, so its scroll and draft survive; just not on screen.
  await expect(page.getByTestId(TID.chat)).toBeAttached();
  await expect(page.getByTestId(TID.chat)).toBeHidden();
}

test('a shot takes the screen by itself, and the coach comes back with its card', async ({ page }) => {
  // Two shots on a phone.
  test.setTimeout(150_000);
  await loadFirstVersion(page);
  const composer = await composerField(page);
  // Nobody is typing, so the shot may take the screen.
  await expect(composer).not.toBeFocused();
  const cards = page.getByTestId(TID.shotCard);

  await pullShot(page);
  await expectShotOnScreen(page);

  // The card in the chat brings the coach back by itself, the shot's view gone.
  await expect(cards).toBeVisible({ timeout: 60_000 });
  await expect(page).toHaveURL(/#\/$/);
  await expect(shotScreen(page)).toHaveCount(0);
  await expect(page.getByTestId(TID.coachNote)).toHaveCount(0);
  await expect(page.getByTestId(TID.chat)).toBeVisible();
  await expect(page.getByTestId(isPhone(page) ? TID.tabCoach : TID.navCoach)).toHaveAttribute('aria-current', 'page');

  // The newest card opens that shot's big graph, and the coach is a tap away.
  await cards.getByTestId(TID.openShotGraph).click();
  await expect(page).toHaveURL(/#\/shot$/);
  await expect(shotScreen(page)).toContainText('Last shot');
  await goTo(page, 'coach');
  await expect(cards).toBeVisible();

  // Shot (the tablet's top bar item, the phone's tab) opens the last shot's graph too, and Coach goes back.
  await goTo(page, 'shot');
  await expect(page).toHaveURL(/#\/shot$/);
  await expect(shotScreen(page)).toContainText('Last shot');
  await goTo(page, 'coach');
  await expect(page).toHaveURL(/#\/$/);
  await expect(cards).toBeVisible();
  // The live strip below is the phone's.
  if (!isPhone(page)) return;

  // A phone: a second shot started on the Shot tab, where it is on screen already, so the app switches nothing.
  await goTo(page, 'shot');
  await pullShot(page);
  await expect(page.getByTestId(TID.coachNote)).toBeVisible();
  // On the Coach tab the live strip shows the shot...
  await goTo(page, 'coach');
  const strip = page.getByTestId(TID.liveStrip);
  await expect(strip).toBeVisible();
  await expect(strip).toContainText(/Live shot|Last shot/);
  // ...and opens its graph.
  await strip.click();
  await expect(page).toHaveURL(/#\/shot$/);
  await expect(page.getByTestId(TID.liveGraph)).toBeVisible();
  await expect(page.getByRole('list', { name: 'Shot readouts' })).toBeVisible();
  // The app made no switch for this shot, so its card makes none back: the barista stays on the graph.
  await expect(cards).toHaveCount(2, { timeout: 60_000 });
  await expect(page).toHaveURL(/#\/shot$/);
  await expect(page.getByTestId(TID.liveGraph)).toBeVisible();
  await goTo(page, 'coach');
  await expect(cards.last()).toBeVisible();
  // Its outcome is in the chat, so the strip is gone.
  await expect(strip).toHaveCount(0);
});

test('a shot that starts while the barista types leaves the coach on screen', async ({ page }) => {
  await loadFirstVersion(page);
  // Every route change from here on.
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as HashLog).__hashChanges = seen;
    window.addEventListener('hashchange', () => seen.push(window.location.hash));
  });
  const composer = await composerField(page);
  await composer.click();
  await composer.pressSequentially('Sour');
  await expect(composer).toBeFocused();

  // The group head starts it: a tap on Espresso would take the focus from the field.
  await pullShotOnMachine(page);
  // The shot runs: Stop has taken Espresso's place in the top bar, and on a phone the Coach tab has the live strip.
  await expect(machineRow(page).getByTestId(TID.stopButton)).toBeVisible();
  if (isPhone(page)) await expect(page.getByTestId(TID.liveStrip)).toBeVisible();
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.getByTestId(TID.chat)).toBeVisible();
  await expect(page.getByTestId(TID.shotView)).toHaveCount(0);
  await expect(composer).toBeFocused();
  await expect(composer).toHaveValue('Sour');

  // Its card lands in the chat on screen, with the draft untouched and still being typed.
  await expect(page.getByTestId(TID.shotCard)).toBeVisible({ timeout: 60_000 });
  await expect(page).toHaveURL(/#\/$/);
  await expect(composer).toHaveValue('Sour');
  await expect(composer).toBeFocused();
  expect(await page.evaluate(() => (window as HashLog).__hashChanges)).toEqual([]);
});

/**
 * The live view holds still while a run is on: nothing that shows or goes
 * under the top bar moves it, and the Weight readout says itself why it has
 * no number. At wall-clock speed, so there is a shot to lose the scale in.
 */
test.describe('the live view holds still', () => {
  const heading = (page: Page) => shotScreen(page).getByRole('heading', { name: /Live shot|Last shot/ });
  const weight = (page: Page) => page.getByRole('list', { name: 'Shot readouts' }).getByRole('listitem').filter({ hasText: /^Weight(?! flow)/ });
  const setScale = (page: Page, connected: boolean) =>
    page.evaluate((on) => (window as CafaiMockWindow).__CAFAI_MOCK__!.state.setScaleConnected(on), connected);
  const top = async (locator: Locator) => Math.round((await locator.boundingBox())!.y);

  async function startShot(page: Page): Promise<number> {
    await openApp(page, '#/shot', 1);
    await pullShot(page);
    await expect(weight(page)).toContainText(/\d g/, { timeout: 20_000 });
    return top(heading(page));
  }

  test('a scale lost mid-shot: Weight says so at once, the view does not move, and Connect scale waits for the end', async ({ page }) => {
    const y = await startShot(page);
    await setScale(page, false);
    await expect(weight(page)).toContainText('Scale lost', { timeout: 1500 });
    await expect(weight(page)).not.toContainText(' of ', { useInnerText: true });
    // Within its own column, whole.
    const overflow = await weight(page).evaluate((li) => {
      const words = li.querySelector('[data-missing]')!.getBoundingClientRect();
      return words.right - li.getBoundingClientRect().right;
    });
    expect(overflow).toBeLessThanOrEqual(0);
    // Past the 3 s the scale's strip waits before it shows.
    const until = Date.now() + 4500;
    while (Date.now() < until) {
      expect(await top(heading(page))).toBe(y);
      await page.waitForTimeout(250);
    }
    await expect(page.getByTestId(TID.machineAlerts)).toHaveCount(0);
    await machineRow(page).getByTestId(TID.stopButton).click();
    const alert = page.getByTestId(TID.machineAlerts);
    await expect(alert).toContainText('Switch it on and tap Connect scale');
    await expect(alert.getByTestId(TID.connectScale)).toBeEnabled();
  });

  test('a scale away as the shot starts: the strip stays where it was and says why Connect scale waits', async ({ page }) => {
    await openApp(page, '#/shot', 1);
    const alert = page.getByTestId(TID.machineAlerts);
    await setScale(page, false);
    await expect(alert.getByTestId(TID.connectScale)).toBeEnabled();
    const y = await top(page.getByTestId(TID.shotTimer));
    await pullShot(page);
    await expect(alert).toContainText('Connect scale waits until the machine is done.');
    await expect(alert.getByTestId(TID.connectScale)).toBeDisabled();
    await expect(weight(page)).toContainText('No scale', { timeout: 20_000 });
    expect(await top(page.getByTestId(TID.shotTimer))).toBe(y);
    // The scale back: the strip goes, its room stays.
    await setScale(page, true);
    await expect(alert).toHaveCount(0);
    expect(await top(page.getByTestId(TID.shotTimer))).toBe(y);
  });

  test('a problem that cannot wait shows over the view, which still does not move', async ({ page }) => {
    const y = await startShot(page);
    await page.evaluate(() => (window as CafaiMockWindow).__CAFAI_MOCK__!.setDecaidAway(true));
    const alert = page.getByTestId(TID.machineAlerts);
    await expect(alert).toHaveText("Can't reach Decaid. Trying again…");
    expect(await top(heading(page))).toBe(y);
    // On top: what is drawn at the strip's middle is the strip.
    expect(
      await alert.evaluate((strip) => {
        const { left, top: at, width, height } = strip.getBoundingClientRect();
        return strip.contains(document.elementFromPoint(left + width / 2, at + height / 2));
      }),
    ).toBe(true);
    await expect(machineRow(page).getByTestId(TID.stopButton)).toBeEnabled();
  });

  test('a machine that drops mid-shot: its alert shows over the view, which does not move (D-QLS-1)', async ({ page }) => {
    const y = await startShot(page);
    await page.evaluate(() => (window as CafaiMockWindow).__CAFAI_MOCK__!.state.setMachineConnected(false));
    const alert = page.getByTestId(TID.machineAlerts);
    await expect(alert).toContainText('The machine disconnected.');
    // Past the second "Not connected" waits for, should the report be closed.
    const until = Date.now() + 2000;
    while (Date.now() < until) {
      expect(await top(heading(page))).toBe(y);
      await page.waitForTimeout(250);
    }
    expect(
      await alert.evaluate((strip) => {
        const { left, top: at, width, height } = strip.getBoundingClientRect();
        return strip.contains(document.elementFromPoint(left + width / 2, at + height / 2));
      }),
    ).toBe(true);
    // Closed, what to do about it takes its place, over the view still.
    await alert.getByRole('button', { name: 'Close' }).click();
    await expect(alert).toContainText('Not connected.');
    expect(await top(heading(page))).toBe(y);
  });

  test('turned mid-run, the room held for the strip fits its new lines, and the view sits right under it (D-QLS-2)', async ({ page }) => {
    await openApp(page, '#/shot', 1);
    const alert = page.getByTestId(TID.machineAlerts);
    await setScale(page, false);
    await expect(alert.getByTestId(TID.connectScale)).toBeEnabled();
    await pullShot(page);
    await expect(alert).toContainText('Connect scale waits until the machine is done.');
    await expect(weight(page)).toContainText('No scale', { timeout: 20_000 });
    /** From the strip's bottom to the view's top: nothing between them, and no overlap. */
    const gap = async () => {
      const strip = (await alert.boundingBox())!;
      return Math.round((await shotScreen(page).boundingBox())!.y - (strip.y + strip.height));
    };
    const before = await gap();
    const stripBefore = Math.round((await alert.boundingBox())!.height);
    const { width, height } = page.viewportSize()!;
    await page.setViewportSize({ width: height, height: width });
    await expect(machineRow(page).getByTestId(TID.stopButton)).toBeVisible();
    await expect.poll(gap).toBe(before);
    test.info().annotations.push({ type: 'strip', description: `${stripBefore} px, then ${Math.round((await alert.boundingBox())!.height)} px` });
    await expect(alert).toContainText('Connect scale waits until the machine is done.');
  });
});

/**
 * From a keyboard the focus stays on the machine's buttons: on the one
 * pressed, through its command and onto the one that takes its place. In a
 * browser, as only a browser moves the focus off a disabled button and makes
 * clicks of a key held down.
 */
test.describe('the machine from a keyboard', () => {
  const commands = (page: Page) => page.evaluate(() => [...(window as CafaiMockWindow).__CAFAI_MOCK__!.state.machineCommands]);
  /** The focus on a control, as Tab leaves it: a key was the last thing pressed. */
  async function tabTo(page: Page, target: Locator): Promise<void> {
    await page.keyboard.press('Tab');
    await target.focus();
    await expect(target).toBeFocused();
  }

  test('a run and its Stop from one place: Enter starts it, Enter stops it, and no Enter after that starts another', async ({ page }) => {
    await openApp(page, '#/', 1);
    const row = machineRow(page);
    for (const [id, state] of [
      [TID.steamButton, 'steam'],
      [TID.flushButton, 'flush'],
      [TID.hotWaterButton, 'hotWater'],
      [TID.espressoButton, 'espresso'],
    ] as const) {
      const before = (await commands(page)).length;
      const sent = async () => (await commands(page)).slice(before);
      await expect(row.getByTestId(id)).toBeEnabled();
      await tabTo(page, row.getByTestId(id));
      // Held down: the browser repeats it, through the button's change into Stop.
      await page.keyboard.down('Enter');
      const stop = row.getByTestId(TID.stopButton);
      await expect(stop).toBeFocused();
      for (let i = 0; i < 5; i += 1) await page.keyboard.down('Enter');
      await page.keyboard.up('Enter');
      expect(await sent()).toEqual([state]);
      // The keyboard's ring.
      expect(await stop.evaluate((button) => getComputedStyle(button).outlineStyle)).toBe('solid');
      await page.keyboard.press('Enter');
      await expect.poll(sent).toEqual([state, 'idle']);
      await expect(row).toBeFocused();
      // Once the starts are back, too.
      await expect(row.getByTestId(id)).toBeEnabled();
      await page.keyboard.press('Enter');
      await page.keyboard.press('Space');
      await expect(row).toBeFocused();
      expect(await sent()).toEqual([state, 'idle']);
      // And Tab goes on into the row.
      await page.keyboard.press('Tab');
      await expect(row.getByTestId(TID.espressoButton)).toBeFocused();
    }
  });

  test('Space works the same way', async ({ page }) => {
    await openApp(page, '#/', 1);
    const row = machineRow(page);
    await tabTo(page, row.getByTestId(TID.flushButton));
    await page.keyboard.press('Space');
    await expect(row.getByTestId(TID.stopButton)).toBeFocused();
    await page.keyboard.press('Space');
    await expect(row).toBeFocused();
    expect((await commands(page)).slice(-2)).toEqual(['flush', 'idle']);
  });

  test("a tap draws no ring and gives the row no focus", async ({ page }) => {
    await openApp(page, '#/', 1);
    const row = machineRow(page);
    await row.getByTestId(TID.flushButton).tap();
    const stop = row.getByTestId(TID.stopButton);
    await expect(stop).toBeEnabled();
    expect(await stop.evaluate((button) => getComputedStyle(button).outlineStyle)).toBe('none');
    await stop.tap();
    await expect(row.getByTestId(TID.flushButton)).toBeEnabled();
    await expect(row).not.toBeFocused();
    expect(await row.evaluate((group) => getComputedStyle(group).outlineStyle)).toBe('none');
  });

  test("the top bar's Sleep, held as Wake, hands the focus to the row, and a held Enter wakes nothing", async ({ page }) => {
    await openApp(page, '#/', 1);
    const row = machineRow(page);
    const button = row.getByTestId(TID.sleepWakeButton);
    await tabTo(page, button);
    await page.keyboard.down('Enter');
    await expect(button).toHaveAccessibleName('Wake');
    for (let i = 0; i < 5; i += 1) await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
    await expect(row).toBeFocused();
    expect((await commands(page)).filter((command) => command === 'sleeping' || command === 'idle')).toEqual(['sleeping']);
    // Once it is live, Tab goes on into the row: Wake is all there is.
    await expect(button).toBeEnabled();
    await page.keyboard.press('Tab');
    await expect(button).toBeFocused();
  });

  test("the row's Wake hands the focus to the row", async ({ page }) => {
    await openApp(page, '#/', 1);
    await page.getByTestId(TID.sleepWakeButton).click();
    const wake = machineRow(page).getByRole('button', { name: 'Wake' });
    await expect(wake).toBeEnabled();
    await tabTo(page, wake);
    await page.keyboard.press('Enter');
    await expect(machineRow(page).getByTestId(TID.espressoButton)).toBeEnabled();
    await expect(machineRow(page)).toBeFocused();
  });

  test('a shot started on the machine takes the screen, and Tab is Stop', async ({ page }) => {
    await openApp(page, '#/', 1);
    const row = machineRow(page);
    // Somewhere in the coach's pane, which the shot hides: the stats card's Tare.
    await page.keyboard.press('Tab');
    await statsCard(page).getByTestId(TID.tareButton).focus();
    await pullShotOnMachine(page);
    await expect(page).toHaveURL(/#\/shot$/);
    await expect(row).toBeFocused();
    // Nothing a stray key does here stops the shot.
    await page.keyboard.press('Enter');
    await page.keyboard.press('Space');
    const before = await commands(page);
    expect(before).not.toContain('idle');
    await page.keyboard.press('Tab');
    await expect(row.getByTestId(TID.stopButton)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await commands(page)).at(-1)).toBe('idle');
  });

  test('after a tap the same shot moves no focus', async ({ page }) => {
    await openApp(page, '#/', 1);
    await page.keyboard.press('Tab');
    await page.getByTestId(TID.machineState).tap();
    await pullShotOnMachine(page);
    await expect(page).toHaveURL(/#\/shot$/);
    await expect(machineRow(page).getByTestId(TID.stopButton)).toBeVisible();
    await expect(machineRow(page)).not.toBeFocused();
  });

  test('typing keeps the field: the shot takes neither the screen nor the focus', async ({ page }) => {
    await loadFirstVersion(page);
    const composer = await composerField(page);
    await page.keyboard.press('Tab');
    await composer.focus();
    await page.keyboard.type('a bit sour');
    await pullShotOnMachine(page);
    await expect(machineRow(page).getByTestId(TID.stopButton)).toBeVisible();
    await expect(composer).toBeFocused();
  });
});

/**
 * Escape is Stop while the machine runs (D-QLS-3), wherever the focus is,
 * unless something else has a use for it: a text field (the composer), a
 * dialog, a menu, a tooltip.
 */
test.describe('Escape stops the run', () => {
  const commands = (page: Page) => page.evaluate(() => [...(window as CafaiMockWindow).__CAFAI_MOCK__!.state.machineCommands]);

  test('on the shot screen, with nothing focused', async ({ page }) => {
    await openApp(page, '#/shot', 1);
    await pullShotOnMachine(page);
    const stop = machineRow(page).getByTestId(TID.stopButton);
    await expect(stop).toBeVisible();
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await commands(page)).at(-1)).toBe('idle');
    await expect(stop).toHaveCount(0);
  });

  test('never from the composer, whose Escape is its own; from anywhere else once it is left', async ({ page }) => {
    await loadFirstVersion(page);
    const composer = await composerField(page);
    await composer.focus();
    await page.keyboard.type('a bit sour');
    await pullShotOnMachine(page);
    const stop = machineRow(page).getByTestId(TID.stopButton);
    await expect(stop).toBeVisible();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    expect(await commands(page)).not.toContain('idle');
    await expect(stop).toBeVisible();
    await expect(composer).toHaveValue('a bit sour');
    await composer.evaluate((field) => (field as HTMLElement).blur());
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await commands(page)).at(-1)).toBe('idle');
  });
});
