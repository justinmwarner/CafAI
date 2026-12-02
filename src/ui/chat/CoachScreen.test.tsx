// @vitest-environment jsdom
import './testing/setup.ts';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { CoachState, CoachUiMessage } from '../../app/types.ts';
import type { LiveSample, ShotStateEvent } from '../../api/types.ts';
import { createFakeServicesShowing } from '../testing/displayServices.ts';
import { createFakeServices, createFakeUsage, IDLE_TELEMETRY, type FakeServices } from '../testing/fakeServices.ts';
import { LoadedProfileContextForTests } from '../machine/LoadedProfileContext.tsx';
import { TID } from '../testIds.ts';
import { THINKING_SLOW_AFTER_S } from './ChatSurface.tsx';
import { bagLabels, CoachScreen } from './CoachScreen.tsx';
import { formatDateTime } from './format.ts';
import { BAG_FROM_PHOTO, BEAN_OPTIONS, KIAMBU, SANTOS, coachStateFor } from './testing/fixtures.ts';
import { renderWithServices } from './testing/render.tsx';

function renderCoach(coach: Partial<CoachState>): FakeServices {
  const services = createFakeServices({ coach });
  renderWithServices(<CoachScreen />, services);
  return services;
}

const methods = (services: FakeServices) => services.coach.calls.map((c) => c.method);

function shotStateEvent(state: ShotStateEvent['state']): ShotStateEvent {
  return {
    event: 'state',
    timestamp: '2026-10-03T08:00:00.000000',
    shotId: 'shot-1',
    state,
    machineState: null,
    machineSubstate: null,
    profileFrame: null,
    scaleConnected: true,
    scaleLost: false,
    machineHasAutonomousSAW: false,
    decision: null,
  };
}

/** jsdom's own window size (a tablet), restored after each test. */
const JSDOM_VIEWPORT = { width: window.innerWidth, height: window.innerHeight };

/** Makes the window another size for a test, as a phone or a rotation would. */
function setViewport(width: number, height: number) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height });
  window.dispatchEvent(new Event('resize'));
}

/** A pouring frame, minimal enough for the shot trace to record it. */
function sample(tS: number): LiveSample {
  return {
    tS,
    machine: { ...IDLE_TELEMETRY.machine!, state: { state: 'espresso', substate: 'pouring' }, pressure: 9, flow: 2 },
    scale: { timestamp: '', weight: tS * 1.5, weightFlow: 1.5, battery: null, timerValue: null },
  };
}

function said(id: string, role: CoachUiMessage['role'], text: string): CoachUiMessage {
  return { id, role, parts: [{ kind: 'text', text }], createdAt: '2026-10-03T09:00:00.000Z' };
}

/** A transient progress notice, which the engine removes once the work is done. */
function progress(id: string): CoachUiMessage {
  return {
    id,
    role: 'system',
    parts: [{ kind: 'notice', tone: 'info', text: 'Looking for that shot in Decaid…', progress: { value: null, label: null } }],
    createdAt: '2026-10-03T09:00:00.000Z',
  };
}

/** The thread's rows (x-chat's articles), oldest first. */
function rows(): HTMLElement[] {
  return within(screen.getByTestId(TID.chat)).getAllByRole('article');
}

/** The stats card is in the chat once, as its newest row. */
function expectCardLast() {
  const all = rows();
  expect(screen.getAllByTestId(TID.statsCard)).toHaveLength(1);
  expect(within(all[all.length - 1]!).getByTestId(TID.statsCard)).toBeInTheDocument();
}

const SANTOS_CHAT: CoachUiMessage[] = [said('s-1', 'assistant', 'Santos v1 is on the machine. Pull a shot when you are ready.')];

describe('CoachScreen', () => {
  afterEach(() => {
    window.location.hash = '';
    // Unmounted first, so the resize re-renders nothing outside act().
    cleanup();
    setViewport(JSDOM_VIEWPORT.width, JSDOM_VIEWPORT.height);
  });

  it('waits for the engine to load', () => {
    renderCoach({ ready: false });
    expect(screen.getByText('Loading your bags…')).toBeInTheDocument();
    expect(screen.queryByTestId(TID.chat)).toBeNull();
  });

  it('asks about usage sharing under the key panel, before the coach is set up (D212)', () => {
    const services = createFakeServices({ coach: { ...coachStateFor('diff'), hasApiKey: false } });
    services.usage = createFakeUsage({ sharing: false, prompt: 'card', rule: 'ask' }).usage;
    renderWithServices(<CoachScreen />, services);
    expect(screen.getByText('Add your Anthropic API key to start coaching')).toBeInTheDocument();
    expect(screen.getByTestId(TID.usagePrompt)).toHaveTextContent('Help improve CafAI?');
  });

  it('asks for an API key before anything else', () => {
    renderCoach({ ...coachStateFor('diff'), hasApiKey: false });
    expect(screen.getByText('Add your Anthropic API key to start coaching')).toBeInTheDocument();
    // A phone's browser keeps its own key: the copy names no tablet. A copy in Decaid is the user's choice (D99).
    expect(
      screen.getByText(
        'The key stays on this device unless you choose in Settings to keep a copy in Decaid. You pay Anthropic directly for what the coach uses.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open Settings' })).toHaveAttribute('href', '#/settings/coach');
    expect(screen.queryByTestId(TID.chat)).toBeNull();
    expect(screen.queryByTestId(TID.newBag)).toBeNull();
    // CafAI is an everyday skin before the coach can start: the machine stays on screen.
    expect(screen.getByTestId(TID.statsCard)).toBeInTheDocument();
  });

  it("says the bags came from Decaid's backup only when they did and the key did not (5.5)", () => {
    // True after a Decaid update or cleared storage, and on a phone's first visit alike: nothing here says which.
    const again = "Your bags came from Decaid's backup. Paste your API key to go on.";
    renderCoach({ ...coachStateFor('diff'), hasApiKey: false, restoredFromBackup: true });
    expect(screen.getByText(again)).toBeInTheDocument();
    expect(screen.queryByText(/storage was cleared|key again/)).toBeNull();
    expect(screen.getByText('Add your Anthropic API key to start coaching')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open Settings' })).toHaveAttribute('href', '#/settings/coach');
    cleanup();

    renderCoach({ ...coachStateFor('diff'), hasApiKey: false });
    expect(screen.queryByText(again)).toBeNull();
    cleanup();

    renderCoach({ ...coachStateFor('diff'), hasApiKey: true, restoredFromBackup: true });
    expect(screen.queryByText(again)).toBeNull();
    expect(screen.getByTestId(TID.chat)).toBeInTheDocument();
  });

  it('offers one large New bag button when there are no bags', async () => {
    const services = renderCoach({ ready: true, hasApiKey: true, bags: [], phase: 'no_bag' });
    expect(screen.getByText('Dial in your first bag')).toBeInTheDocument();
    expect(screen.queryByTestId(TID.bagPicker)).toBeNull();
    expect(screen.getAllByTestId(TID.newBag)).toHaveLength(1);
    expect(screen.getByTestId(TID.statsCard)).toBeInTheDocument();
    await userEvent.click(screen.getByTestId(TID.newBag));
    expect(methods(services)).toEqual(['newBag']);
  });

  it('lets an existing bag be picked when none is active', async () => {
    const services = renderCoach({ ready: true, hasApiKey: true, bags: [KIAMBU, SANTOS], activeBag: null, phase: 'no_bag' });
    expect(screen.getByText('Pick a bag above, or start a new one')).toBeInTheDocument();
    expect(screen.getAllByTestId(TID.newBag)).toHaveLength(1);
    await userEvent.selectOptions(screen.getByTestId(TID.bagPicker), SANTOS.id);
    expect(services.coach.calls).toEqual([{ method: 'selectBag', args: [SANTOS.id] }]);
  });

  it('shows the bag, its active version and the chat', async () => {
    const services = renderCoach(coachStateFor('options'));
    const picker = screen.getByTestId(TID.bagPicker);
    expect(picker).toHaveValue(KIAMBU.id);
    expect(within(picker).getAllByRole('option').map((o) => o.textContent)).toEqual(['Kiambu AA', 'Brazil Santos']);
    expect(screen.getByTestId(TID.activeVersion)).toHaveTextContent('Kiambu AA v1');
    expect(screen.getByTestId(TID.chat)).toBeInTheDocument();
    expect(screen.getByTestId(TID.composerInput)).toHaveAttribute('placeholder', 'Tap an answer, say how it tasted, or ask anything');

    await userEvent.selectOptions(picker, SANTOS.id);
    expect(services.coach.calls).toEqual([{ method: 'selectBag', args: [SANTOS.id] }]);
  });

  it('shows the version quietly beside the bag, with its starting profile', () => {
    renderCoach(coachStateFor('options'));
    const version = screen.getByTestId(TID.activeVersion);
    // The whole title is still in the text for screen readers; the bag's name repeats the picker, so only "v1" shows.
    expect(version).toHaveTextContent('Kiambu AA v1 · Blooming Espresso');
    expect(within(version).getByText('v1')).toBeVisible();
  });

  it('keeps the space before the dot, so the version reads "v1 · Blooming Espresso" like the other separators', () => {
    renderCoach(coachStateFor('options'));
    const rest = [...screen.getByTestId(TID.activeVersion).children].find((child) => child.textContent === ' · Blooming Espresso');
    // A flex item drops its leading space unless white space is kept (jsdom lays nothing out to show it).
    expect(rest).toHaveStyle({ whiteSpace: 'pre' });
  });

  it('names the bag picker for screen readers without a visible label', () => {
    renderCoach(coachStateFor('options'));
    expect(screen.getByRole('combobox', { name: 'Bag' })).toBe(screen.getByTestId(TID.bagPicker));
  });

  const placeholder = () => screen.getByTestId(TID.composerInput).getAttribute('placeholder');

  it("shows the picker's bag in a label of its own, for an ellipsis, named once for a screen reader (D295)", () => {
    const services = renderCoach({ ...coachStateFor('diff'), bags: [KIAMBU, SANTOS] });
    const label = screen.getByTestId(TID.bagPickerLabel);
    expect(label).toHaveTextContent(KIAMBU.name);
    expect(label).toHaveStyle({ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' });
    expect(label).toHaveAttribute('aria-hidden', 'true');
    act(() => services.coach.setState({ activeBag: SANTOS }));
    expect(label).toHaveTextContent(SANTOS.name);
    act(() => services.coach.setState({ activeBag: null }));
    expect(screen.getByTestId(TID.bagPickerLabel)).toHaveTextContent('Choose a bag…');
  });

  it('draws a ring on the bag picker for a keyboard, as every other control has, and none for a tap (D294)', async () => {
    renderCoach(coachStateFor('diff'));
    const picker = screen.getByTestId(TID.bagPicker);
    // The outline itself is for a browser to show (e2e/coach-header.spec.ts).
    const ring = () => picker.hasAttribute('data-keyboard');
    const user = userEvent.setup();
    expect(ring()).toBe(false);
    await user.tab();
    expect(picker).toHaveFocus();
    expect(ring()).toBe(true);
    await user.tab();
    expect(ring()).toBe(false);

    await user.click(picker);
    expect(picker).toHaveFocus();
    expect(ring()).toBe(false);
    // A key pressed on it then shows where it goes.
    await user.keyboard('{ArrowDown}');
    expect(ring()).toBe(true);
    await user.click(picker);
    expect(ring()).toBe(false);
  });

  it('invites the taste in the composer only while the open question is about the taste', () => {
    renderCoach(coachStateFor('options-multi'));
    expect(placeholder()).toBe('Tap an answer, or type your own');
  });

  it('invites the taste for an open question stored before CafAI marked taste questions', () => {
    const state = coachStateFor('options-multi');
    const messages = state.messages!.map((m) => ({
      ...m,
      parts: m.parts.map((p) => (p.kind === 'options' ? { ...p, taste: undefined } : p)),
    }));
    renderCoach({ ...state, messages });
    expect(placeholder()).toBe('Tap an answer, say how it tasted, or ask anything');
  });

  it('tells same-named bags apart in the picker by when they were started', () => {
    const twin = { ...SANTOS, id: 'bag-twin', name: 'Kiambu AA', createdAt: '2026-09-20T07:00:00.000Z' };
    renderCoach({ ...coachStateFor('options'), bags: [KIAMBU, twin] });
    const labels = within(screen.getByTestId(TID.bagPicker))
      .getAllByRole('option')
      .map((o) => o.textContent ?? '');
    expect(labels).toHaveLength(2);
    expect(labels.every((label) => label.startsWith('Kiambu AA · '))).toBe(true);
    expect(new Set(labels).size).toBe(2);
  });

  it('says when they were started in the clock chosen (D245)', () => {
    const twin = { ...SANTOS, id: 'bag-twin', name: 'Kiambu AA', createdAt: '2026-09-20T07:00:00.000Z' };
    const services = createFakeServicesShowing({ clock: '12h' }, { coach: { ...coachStateFor('options'), bags: [KIAMBU, twin] } });
    renderWithServices(<CoachScreen />, services);
    const labels = within(screen.getByTestId(TID.bagPicker))
      .getAllByRole('option')
      .map((o) => o.textContent ?? '');
    expect(labels).toEqual([`Kiambu AA · ${formatDateTime(KIAMBU.createdAt, '12h')}`, `Kiambu AA · ${formatDateTime(twin.createdAt, '12h')}`]);
    expect(labels.every((label) => / [ap]m$/.test(label))).toBe(true);
    expect(bagLabels([KIAMBU, twin], '24h').get(KIAMBU.id)).toBe(`Kiambu AA · ${formatDateTime(KIAMBU.createdAt, '24h')}`);
  });

  it('says when no profile is loaded yet', () => {
    renderCoach(coachStateFor('templates'));
    expect(screen.getByTestId(TID.activeVersion)).toHaveTextContent('No profile yet');
    // Outside the shell nothing is known of the machine, so nothing more is said.
    expect(screen.queryByTestId(TID.stillOnMachine)).not.toBeInTheDocument();
  });

  it("under No profile yet, says which profile the machine still holds, only while it is connected", () => {
    const services = createFakeServices({ coach: coachStateFor('templates') });
    const onMachine = { versionId: 'ver-4', bagId: SANTOS.id, title: 'Santos v4' };
    renderWithServices(
      <LoadedProfileContextForTests.Provider value={{ title: 'Santos v4', mark: null, stepNames: null, targetYieldG: null, onMachine }}>
        <CoachScreen />
      </LoadedProfileContextForTests.Provider>,
      services,
    );
    const still = screen.getByTestId(TID.stillOnMachine);
    expect(still).toHaveTextContent('Santos v4 is still on the machine');
    expect(still).toHaveAttribute('title', 'Santos v4 is still on the machine');
    act(() => services.telemetry.setState({ machineConnected: false }));
    expect(screen.queryByTestId(TID.stillOnMachine)).not.toBeInTheDocument();
    expect(screen.getByTestId(TID.activeVersion)).toHaveTextContent('No profile yet');
  });

  it('starts a new bag from the header', async () => {
    const services = renderCoach(coachStateFor('shot'));
    await userEvent.click(screen.getByTestId(TID.newBag));
    expect(methods(services)).toEqual(['newBag']);
  });

  it('has no Undo in the header: the coach brings an earlier version back (D-QAU-1)', () => {
    renderCoach(coachStateFor('applied'));
    const header = screen.getByRole('banner', { name: 'Bag' });
    expect(within(header).queryByRole('button', { name: /undo/i })).toBeNull();
    expect(within(header).getAllByRole('button').map((button) => button.getAttribute('data-testid'))).toEqual([TID.newBag]);
  });

  it('keeps New bag as a labelled button in the header on a tablet', () => {
    renderCoach(coachStateFor('applied'));
    const button = screen.getByTestId(TID.newBag);
    expect(button).toHaveClass('MuiButton-root');
    expect(button).toHaveTextContent('New bag');
  });

  it('makes New bag a 48 px icon button on a phone, named for screen readers, so the bag header keeps to one row', async () => {
    setViewport(390, 844);
    const services = renderCoach(coachStateFor('applied'));
    const header = screen.getByRole('banner', { name: 'Bag' });
    const button = screen.getByTestId(TID.newBag);
    expect(button).toBe(within(header).getByRole('button', { name: 'New bag' }));
    expect(button).toHaveClass('MuiIconButton-root');
    expect(button).not.toHaveClass('MuiButton-root');
    // The icon alone: no visible label beside it.
    expect(button).toHaveTextContent('');
    expect(button.querySelector('svg')).not.toBeNull();
    expect(header).toHaveStyle({ flexWrap: 'nowrap' });

    await userEvent.click(screen.getByRole('button', { name: 'New bag' }));
    expect(methods(services)).toEqual(['newBag']);

    // Rotated or resized back to a tablet: the labelled buttons again.
    act(() => setViewport(1024, 768));
    expect(screen.getByTestId(TID.newBag)).toHaveClass('MuiButton-root');
    expect(screen.getByTestId(TID.newBag)).toHaveTextContent('New bag');
  });

  it('shows errors with Retry and dismiss', async () => {
    const services = renderCoach(coachStateFor('diff'));
    expect(screen.queryByTestId(TID.errorBanner)).toBeNull();
    act(() => services.coach.setState({ error: 'The coach could not be reached.' }));
    expect(screen.getByTestId(TID.errorBanner)).toHaveTextContent('The coach could not be reached.');
    await userEvent.click(screen.getByTestId(TID.retryButton));
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(methods(services)).toEqual(['retry', 'dismissError']);
  });

  it('sends what the barista types', async () => {
    const services = renderCoach(coachStateFor('intake'));
    await userEvent.type(screen.getByTestId(TID.composerInput), 'Kiambu AA, washed, light{Enter}');
    await waitFor(() => expect(services.coach.calls).toEqual([{ method: 'sendText', args: ['Kiambu AA, washed, light'] }]));
  });

  it('passes card taps to the controller', async () => {
    const services = renderCoach(coachStateFor('templates'));
    await userEvent.click(screen.getByTestId(TID.templatePick('blooming-espresso')));
    act(() => services.coach.setState(coachStateFor('diff')));
    await userEvent.click(screen.getByTestId(TID.diffConfirm));
    expect(services.coach.calls).toEqual([
      { method: 'pickTemplate', args: ['tu-templates', 'blooming-espresso'] },
      { method: 'confirmChange', args: ['tu-adjust'] },
    ]);
  });

  it("passes the bean card's answers and the photo's confirmed details to the controller (6.1, 6.8)", async () => {
    const at = '2026-10-03T09:00:00.000Z';
    const bean: CoachUiMessage = { id: 'm-bean', role: 'assistant', parts: [{ kind: 'beanPicker', options: BEAN_OPTIONS, choice: null }], createdAt: at };
    const services = createFakeServices({ coach: { ...coachStateFor('intake'), messages: [bean] } });
    const asked: Array<[string, unknown[]]> = [];
    services.coach.pickBean = async (...args) => void asked.push(['pickBean', args]);
    services.coach.typeBagDetails = async () => void asked.push(['typeBagDetails', []]);
    services.coach.confirmBag = async (...args) => void asked.push(['confirmBag', args]);
    renderWithServices(<CoachScreen />, services);
    await userEvent.click(screen.getAllByTestId(TID.beanOption)[0]!);
    await userEvent.click(screen.getByTestId(TID.beanTypeDetails));
    act(() =>
      services.coach.setState({
        messages: [bean, { id: 'm-confirm', role: 'assistant', parts: [{ kind: 'bagConfirm', details: BAG_FROM_PHOTO, confirmed: false }], createdAt: at }],
      }),
    );
    await userEvent.click(within(screen.getByTestId(TID.bagConfirm)).getByRole('button', { name: 'Confirm' }));
    expect(asked).toEqual([
      ['pickBean', ['batch-red']],
      ['typeBagDetails', []],
      ['confirmBag', [BAG_FROM_PHOTO]],
    ]);
  });

  it('passes a verdict to the controller (D126)', async () => {
    const services = renderCoach(coachStateFor('options'));
    await userEvent.click(screen.getByRole('radio', { name: 'Much better' }));
    expect(services.coach.calls).toEqual([{ method: 'rateShot', args: ['shot-1', 'muchBetter'] }]);
  });

  it('passes a TDS saved on a shot card to the controller (D162)', async () => {
    const services = renderCoach(coachStateFor('options'));
    await userEvent.click(screen.getByRole('button', { name: 'Add TDS' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'TDS' }), '9,3{Enter}');
    expect(services.coach.calls).toEqual([{ method: 'setShotTds', args: ['shot-1', 9.3] }]);
  });

  it('shows Graph on the finished shot card, and opens the shot route from it', async () => {
    const services = createFakeServices({ coach: coachStateFor('shot') });
    renderWithServices(<CoachScreen />, services);
    act(() => {
      services.telemetry.emitShot({ type: 'started', shotId: 'shot-1' });
      services.telemetry.emitSample(sample(0));
      services.telemetry.emitSample(sample(1));
      services.telemetry.emitShot({ type: 'finished', shotId: 'shot-1', stopReason: null });
    });
    const card = screen.getByTestId(TID.shotCard);
    await userEvent.click(within(card).getByTestId(TID.openShotGraph));
    expect(window.location.hash).toBe('#/shot');
  });

  it('keeps the bag on screen while a shot is pulled', () => {
    const services = createFakeServices({ coach: coachStateFor('applied') });
    renderWithServices(<CoachScreen />, services);
    expect(screen.getByTestId(TID.bagPicker)).toBeEnabled();
    act(() => services.telemetry.setState({ shotState: shotStateEvent('pouring') }));
    expect(screen.getByTestId(TID.newBag)).toBeDisabled();
    expect(screen.getByTestId(TID.bagPicker)).toBeDisabled();
    act(() => services.telemetry.setState({ shotState: shotStateEvent('finished') }));
    expect(screen.getByTestId(TID.bagPicker)).toBeEnabled();
  });

  it('disables the header actions while the coach is busy', () => {
    renderCoach({ ...coachStateFor('applied'), busy: true });
    expect(screen.getByTestId(TID.newBag)).toBeDisabled();
    expect(screen.getByTestId(TID.bagPicker)).toBeDisabled();
  });

  it("shows what the coach's reply waits on under Thinking…, as it changes, and passes Stop to the controller (D281, D282)", async () => {
    // The row's clock only: x-chat's and the clicks' timers run as ever.
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    try {
      const services = renderCoach({ ...coachStateFor('intake'), busy: true, waitNote: 'Waiting for Claude on your computer.' });
      act(() => vi.advanceTimersByTime(THINKING_SLOW_AFTER_S * 1000));
      expect(screen.getByTestId(TID.thinkingNote)).toHaveTextContent('Waiting for Claude on your computer.');
      act(() => services.coach.setState({ waitNote: 'Claude Code is starting on your computer.' }));
      expect(screen.getByTestId(TID.thinkingNote)).toHaveTextContent('Claude Code is starting on your computer.');
      await userEvent.click(screen.getByTestId(TID.stopReply));
      expect(methods(services)).toEqual(['stopReply']);
    } finally {
      vi.useRealTimers();
    }
  });

  describe('the keyboard keeps its place in the chat (D298)', () => {
    const at = '2026-10-03T09:00:00.000Z';
    /** The x-chat message (article) holding an element. */
    const messageOf = (element: HTMLElement) => element.closest<HTMLElement>('[role="article"]')!;
    const pressEnterOn = async (element: HTMLElement) => {
      element.focus();
      await userEvent.keyboard('{Enter}');
    };

    it('moves to the card whose pressed button became plain text, and only for a keyboard', async () => {
      const services = renderCoach(coachStateFor('templates'));
      const card = messageOf(screen.getByTestId(TID.templateCard('blooming-espresso')));
      await pressEnterOn(screen.getByTestId(TID.templatePick('blooming-espresso')));
      act(() => services.coach.setState(coachStateFor('machine-loading')));
      await waitFor(() => expect(document.activeElement).toBe(messageOf(screen.getByTestId(TID.templateCard('blooming-espresso')))));
      expect(card).toBeInTheDocument();
    });

    it('leaves the focus alone after a tap: no ring, no on-screen keyboard', async () => {
      const services = renderCoach(coachStateFor('templates'));
      await userEvent.click(screen.getByTestId(TID.templatePick('blooming-espresso')));
      act(() => services.coach.setState(coachStateFor('machine-loading')));
      await act(async () => {});
      expect(document.activeElement).toBe(document.body);
    });

    it('moves to the change card when its Confirm is held while the coach works, and Not now as well', async () => {
      const services = renderCoach(coachStateFor('diff'));
      const confirm = screen.getByTestId(TID.diffConfirm);
      await pressEnterOn(confirm);
      act(() => services.coach.setState({ busy: true }));
      expect(confirm).toBeDisabled();
      await waitFor(() => expect(document.activeElement).toBe(messageOf(screen.getByTestId(TID.diffCard))));
    });

    it('moves to the question once a taste chip is answered', async () => {
      const services = renderCoach(coachStateFor('options'));
      const chip = screen.getByTestId(TID.optionChip('Sour / sharp'));
      const question = messageOf(chip);
      await pressEnterOn(chip);
      expect(methods(services)).toContain('answerOptions');
      act(() => services.coach.setState({ busy: true, messages: coachStateFor('diff').messages }));
      await waitFor(() => expect(document.activeElement).toBe(messageOf(screen.getAllByTestId(TID.optionChip('Sour / sharp'))[0]!)));
      expect(question.isConnected || document.activeElement !== document.body).toBe(true);
    });

    it("opens the details card on its Name for a keyboard's Type the details", async () => {
      const bean: CoachUiMessage = { id: 'm-bean', role: 'assistant', parts: [{ kind: 'beanPicker', options: BEAN_OPTIONS, choice: null }], createdAt: at };
      const services = createFakeServices({ coach: { ...coachStateFor('intake'), messages: [bean] } });
      services.coach.typeBagDetails = async () => undefined;
      renderWithServices(<CoachScreen />, services);
      await pressEnterOn(screen.getByTestId(TID.beanTypeDetails));
      act(() => services.coach.setState({ messages: [{ ...bean, parts: [{ kind: 'beanPicker', options: BEAN_OPTIONS, choice: { kind: 'typed' } }] }] }));
      await waitFor(() => expect(document.activeElement).toBe(messageOf(screen.getByTestId(TID.beanCard))));
      act(() =>
        services.coach.setState({
          messages: [
            { ...bean, parts: [{ kind: 'beanPicker', options: BEAN_OPTIONS, choice: { kind: 'typed' } }] },
            { id: 'm-typed', role: 'assistant', parts: [{ kind: 'bagConfirm', details: { ...BAG_FROM_PHOTO, name: '' }, source: 'typed', confirmed: false }], createdAt: at },
          ],
        }),
      );
      await waitFor(() => expect(document.activeElement).toBe(within(screen.getByTestId(TID.bagConfirm)).getByRole('textbox', { name: 'Name' })));
    });

    it('never takes the focus from someone typing', async () => {
      const services = renderCoach(coachStateFor('diff'));
      await pressEnterOn(screen.getByTestId(TID.diffConfirm));
      await userEvent.click(screen.getByTestId(TID.composerInput));
      await userEvent.keyboard('and why?');
      act(() => services.coach.setState({ busy: true }));
      await act(async () => {});
      expect(screen.getByTestId(TID.composerInput)).toHaveFocus();
    });

    it('lets a held Enter do nothing more where the focus went', async () => {
      const services = renderCoach(coachStateFor('templates'));
      const pick = screen.getByTestId(TID.templatePick('blooming-espresso'));
      pick.focus();
      // Down, and the click a button makes of it; not up yet.
      fireEvent.keyDown(pick, { key: 'Enter' });
      fireEvent.click(pick);
      act(() => services.coach.setState(coachStateFor('machine-loading')));
      await waitFor(() => expect(document.activeElement).toHaveAttribute('role', 'article'));
      const card = document.activeElement as HTMLElement;
      // The key, still down, repeats on the card: x-chat would take it into the card's first control.
      const repeat = fireEvent.keyDown(card, { key: 'Enter', repeat: true });
      expect(repeat).toBe(false);
      await waitFor(() => expect(document.activeElement).toBe(card));
      fireEvent.keyUp(card, { key: 'Enter' });
    });

    it('gives the message box back after Send is pressed from the keyboard', async () => {
      renderCoach(coachStateFor('diff'));
      await userEvent.type(screen.getByTestId(TID.composerInput), 'why 2 g?');
      await userEvent.tab();
      expect(screen.getByTestId(TID.composerSend)).toHaveFocus();
      await userEvent.keyboard('{Enter}');
      await waitFor(() => expect(screen.getByTestId(TID.composerInput)).toHaveFocus());
    });
  });

  describe('the message being written (D296)', () => {
    const composer = () => screen.getByTestId(TID.composerInput);
    const visitElsewhere = (services: FakeServices) => {
      cleanup();
      renderWithServices(<CoachScreen />, services);
    };

    it('is still there after a visit to another screen', async () => {
      const services = renderCoach(coachStateFor('diff'));
      await userEvent.type(composer(), 'and 18.5 g');
      visitElsewhere(services);
      expect(composer()).toHaveValue('and 18.5 g');
      // Still the barista's to change, and to empty.
      await userEvent.type(composer(), ', please');
      visitElsewhere(services);
      expect(composer()).toHaveValue('and 18.5 g, please');
      await userEvent.clear(composer());
      visitElsewhere(services);
      expect(composer()).toHaveValue('');
    });

    it('is there in StrictMode too', async () => {
      const services = createFakeServices({ coach: coachStateFor('diff') });
      const strict = <StrictMode><CoachScreen /></StrictMode>;
      renderWithServices(strict, services);
      await userEvent.type(composer(), 'and 18.5 g');
      cleanup();
      renderWithServices(strict, services);
      expect(composer()).toHaveValue('and 18.5 g');
    });

    it('goes with Send', async () => {
      const services = renderCoach(coachStateFor('diff'));
      await userEvent.type(composer(), 'and 18.5 g{Enter}');
      await waitFor(() => expect(methods(services)).toContain('sendText'));
      visitElsewhere(services);
      expect(composer()).toHaveValue('');
    });

    it('stays with its own bag, on screen and through a visit elsewhere', async () => {
      const services = renderCoach({ ...coachStateFor('diff'), bags: [KIAMBU, SANTOS] });
      const open = (bag: typeof KIAMBU) =>
        act(() => services.coach.setState({ activeBag: bag, messages: bag === SANTOS ? SANTOS_CHAT : coachStateFor('diff').messages }));
      await userEvent.type(composer(), 'for Kiambu');
      open(SANTOS);
      expect(composer()).toHaveValue('');
      await userEvent.type(composer(), 'for Santos');
      open(KIAMBU);
      expect(composer()).toHaveValue('for Kiambu');
      // The bag changed while another screen was up.
      cleanup();
      services.coach.setState({ activeBag: SANTOS, messages: SANTOS_CHAT });
      renderWithServices(<CoachScreen />, services);
      expect(composer()).toHaveValue('for Santos');
      // No bag for a moment, then one again.
      open(KIAMBU);
      act(() => services.coach.setState({ activeBag: null }));
      open(KIAMBU);
      expect(composer()).toHaveValue('for Kiambu');
    });

    it('keeps a tapped taste word as it keeps what is typed', async () => {
      const services = renderCoach(coachStateFor('options'));
      await userEvent.click(screen.getByTestId(TID.tastePrompt));
      await userEvent.click(screen.getByTestId(TID.tasteWord('sharp')));
      visitElsewhere(services);
      expect(composer()).toHaveValue('sharp');
    });
  });

  describe('the stats card', () => {
    it('is posted after the newest message when the chat first shows', () => {
      renderCoach(coachStateFor('options'));
      expectCardLast();
      const all = rows();
      expect(within(all[all.length - 2]!).getByTestId(TID.optionChip('Sour / sharp'))).toBeInTheDocument();
    });

    it('comes before nothing but the thinking row while the coach works', () => {
      renderCoach({ ...coachStateFor('intake'), busy: true });
      const all = rows();
      expect(within(all[all.length - 2]!).getByTestId(TID.statsCard)).toBeInTheDocument();
      expect(all[all.length - 1]).toHaveTextContent('Thinking…');
    });

    it('waits for the chat: under the key card while there is no key, posted when the chat first shows', () => {
      const services = renderCoach({ ...coachStateFor('options'), hasApiKey: false });
      // Before the coach can start, the setup screen carries the machine's card itself.
      expect(screen.queryByTestId(TID.chat)).toBeNull();
      expect(screen.getByTestId(TID.statsCard)).toBeInTheDocument();
      act(() => services.coach.setState({ hasApiKey: true }));
      expectCardLast();
    });

    it('goes once a message is sent, and Stats brings it back at the end, with no coach call', async () => {
      const state = coachStateFor('intake');
      const services = renderCoach(state);
      expectCardLast();
      await userEvent.type(screen.getByTestId(TID.composerInput), 'Kiambu AA, washed{Enter}');
      await waitFor(() => expect(methods(services)).toEqual(['sendText']));
      // The engine puts the barista's words in the chat.
      act(() => services.coach.setState({ messages: [...state.messages!, said('u-1', 'user', 'Kiambu AA, washed')] }));
      expect(screen.queryByTestId(TID.statsCard)).toBeNull();

      await userEvent.click(screen.getByTestId(TID.statsPrompt));
      expectCardLast();
      expect(within(rows()[rows().length - 2]!).getByText('Kiambu AA, washed')).toBeInTheDocument();
      expect(methods(services)).toEqual(['sendText']);
    });

    it('goes for good when anything new lands, even if that goes again', () => {
      const state = coachStateFor('applied');
      const services = renderCoach(state);
      expectCardLast();
      act(() => services.coach.setState({ messages: [...state.messages!, progress('p-1')] }));
      expect(screen.queryByTestId(TID.statsCard)).toBeNull();
      // The engine removes the progress notice once the work is done: the card stays gone.
      act(() => services.coach.setState({ messages: state.messages! }));
      expect(screen.queryByTestId(TID.statsCard)).toBeNull();
    });

    it('stays where it is while the newest message only changes inside', () => {
      const state = coachStateFor('options');
      const services = renderCoach(state);
      // A verdict updates the shot card in place: nothing new landed.
      const rated = state.messages!.map((m) => ({
        ...m,
        parts: m.parts.map((p) => (p.kind === 'shot' ? { ...p, rating: { verdict: 'better' as const, score: 5 } } : p)),
      }));
      act(() => services.coach.setState({ messages: rated }));
      expectCardLast();
    });

    it('goes when another bag opens, and does not come back with the first bag', async () => {
      const services = renderCoach(coachStateFor('options'));
      expectCardLast();
      act(() => services.coach.setState({ activeBag: SANTOS, messages: SANTOS_CHAT }));
      expect(screen.queryByTestId(TID.statsCard)).toBeNull();
      act(() => services.coach.setState(coachStateFor('options')));
      expect(screen.queryByTestId(TID.statsCard)).toBeNull();
      // Stats posts it in the chat on screen.
      await userEvent.click(screen.getByTestId(TID.statsPrompt));
      expectCardLast();
    });

    it('is still there after a visit to another screen if nothing new landed', () => {
      const services = createFakeServices({ coach: coachStateFor('options') });
      renderWithServices(<CoachScreen />, services).unmount();
      renderWithServices(<CoachScreen />, services);
      expectCardLast();
    });

    it('is gone after a visit to another screen if something landed meanwhile', () => {
      const state = coachStateFor('options');
      const services = createFakeServices({ coach: state });
      renderWithServices(<CoachScreen />, services).unmount();
      act(() => services.coach.setState({ messages: [...state.messages!, said('a-9', 'assistant', 'Ready when you are.')] }));
      renderWithServices(<CoachScreen />, services);
      expect(screen.queryByTestId(TID.statsCard)).toBeNull();
      expect(screen.getByTestId(TID.statsPrompt)).toBeInTheDocument();
    });

    it('is posted once a session, and again after a reload', () => {
      const services = renderCoach(coachStateFor('options'));
      act(() => services.coach.setState({ activeBag: SANTOS, messages: SANTOS_CHAT }));
      cleanup();
      // The chat shows again in the same session: no second post.
      renderWithServices(<CoachScreen />, services);
      expect(screen.queryByTestId(TID.statsCard)).toBeNull();
      cleanup();
      // A reload builds the services anew.
      renderWithServices(<CoachScreen />, createFakeServices({ coach: { ...coachStateFor('options'), activeBag: SANTOS, messages: SANTOS_CHAT } }));
      expectCardLast();
    });

    it('shows in an empty chat until the first message', () => {
      const services = renderCoach({ ...coachStateFor('intake'), messages: [] });
      expectCardLast();
      act(() => services.coach.setState({ messages: [said('a-1', 'assistant', 'Tell me about the coffee.')] }));
      expect(screen.queryByTestId(TID.statsCard)).toBeNull();
    });

    it('never reaches the coach, the stored conversation or the export', async () => {
      const state = coachStateFor('options');
      const services = renderCoach(state);
      act(() => services.coach.setState({ messages: [...state.messages!, said('u-1', 'user', 'Sour / sharp')] }));
      await userEvent.click(screen.getByTestId(TID.statsPrompt));
      expectCardLast();
      expect(services.coach.calls).toEqual([]);
      expect(services.coach.getState().messages.map((m) => m.id)).not.toContain('cafai-stats');
      expect(JSON.stringify(services.coach.getState().messages)).not.toContain('cafai-stats');
      expect(JSON.stringify(await services.storage.porter.exportAll())).not.toContain('cafai-stats');
    });

    it('has its Stats prompt above the composer on a tablet and on a phone', () => {
      renderCoach(coachStateFor('options'));
      expect(screen.getByTestId(TID.statsPrompt)).toHaveTextContent('Stats');
      act(() => setViewport(390, 844));
      expect(screen.getByTestId(TID.statsPrompt)).toHaveTextContent('Stats');
    });
  });
});
