// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GatewayError, type MachineSnapshot, type TelemetryState } from '../../api/types.ts';
import { TID } from '../testIds.ts';
import { createFakeServices, IDLE_TELEMETRY, type FakeServices } from '../testing/fakeServices.ts';
import { renderWithServices } from '../testing/renderWithServices.tsx';
import { MachineRow, STARTS_HOLD_MS } from './MachineRow.tsx';

const withState = (state: string, substate = 'pouring'): Partial<TelemetryState> => ({
  machine: { ...IDLE_TELEMETRY.machine!, state: { state, substate } as MachineSnapshot['state'] },
});

const DISCONNECTED: Partial<TelemetryState> = { machineConnected: false, scaleConnected: false, scale: null };
const START_IDS = [TID.espressoButton, TID.steamButton, TID.flushButton, TID.hotWaterButton];

async function renderRow(services: FakeServices = createFakeServices(), icons = false) {
  const view = renderWithServices(<MachineRow icons={icons} />, services);
  // Let the machine-info request settle so its state update lands inside act().
  await act(async () => {});
  return view;
}

const row = () => screen.getByTestId(TID.machineRow);
/** Held for the moment after a run or a turn: softly, so still a Tab stop (D-QLF-1), and a press does nothing. */
function expectHeld(button: HTMLElement, message?: string) {
  expect(button, message).toBeEnabled();
  expect(button, message).toHaveAttribute('aria-disabled', 'true');
}
function expectLive(button: HTMLElement, message?: string) {
  expect(button, message).toBeEnabled();
  expect(button, message).not.toHaveAttribute('aria-disabled');
}
const labels = () => within(row()).queryAllByRole('button').map((b) => b.textContent);
const stateCalls = (services: FakeServices) =>
  services.decaid.calls.filter((call) => call.method === 'setMachineState').map((call) => call.args[0]);

function groupHead(services: FakeServices = createFakeServices()): FakeServices {
  services.decaid.getMachineInfo = async () => ({ version: '1358', model: 'DE1XL', serialNumber: '7', GHC: true });
  return services;
}

beforeEach(() => {
  localStorage.clear();
  // Every test starts with a finger, not a key.
  fireEvent.pointerDown(document.body);
});
afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

describe('MachineRow', () => {
  it('offers the four starts while the machine is ready', async () => {
    await renderRow();
    expect(labels()).toEqual(['Espresso', 'Steam', 'Flush', 'Hot water', 'Sleep']);
    for (const id of START_IDS) {
      expect(screen.getByTestId(id)).toBeEnabled();
    }
    expect(screen.queryByTestId(TID.stopButton)).not.toBeInTheDocument();
  });

  it('sends the right state for each start', async () => {
    const { services } = await renderRow();
    const user = userEvent.setup();
    for (const [testId, state] of [
      [TID.espressoButton, 'espresso'],
      [TID.steamButton, 'steam'],
      [TID.flushButton, 'flush'],
      [TID.hotWaterButton, 'hotWater'],
    ] as const) {
      await user.click(screen.getByTestId(testId));
      await act(async () => {});
      expect(stateCalls(services).at(-1)).toBe(state);
    }
    expect(stateCalls(services)).toEqual(['espresso', 'steam', 'flush', 'hotWater']);
  });

  it('turns the running start into Stop in its own place and holds the others', async () => {
    await renderRow(createFakeServices({ telemetry: withState('steam') }));
    expect(labels()).toEqual(['Espresso', 'Stop', 'Flush', 'Hot water', 'Sleep']);
    expect(screen.getByTestId(TID.stopButton)).toBeEnabled();
    expect(screen.getByTestId(TID.espressoButton)).toBeDisabled();
    expect(screen.getByTestId(TID.flushButton)).toBeDisabled();
    expect(screen.getByTestId(TID.hotWaterButton)).toBeDisabled();
  });

  it('is the very same button: the start becomes Stop where the finger already is', async () => {
    const { services } = await renderRow();
    const espresso = screen.getByTestId(TID.espressoButton);
    act(() => services.telemetry.setState(withState('espresso', 'preinfusion')));
    expect(screen.getByTestId(TID.stopButton)).toBe(espresso);
    expect(espresso).toHaveTextContent('Stop');
  });

  it("puts Stop in the place of whatever runs, and anything else that runs in the first place", async () => {
    const places = ['Espresso', 'Steam', 'Flush', 'Hot water'];
    for (const [state, place] of [
      ['espresso', 0],
      ['skipStep', 0],
      ['steam', 1],
      ['steamRinse', 1],
      ['flush', 2],
      ['airPurge', 2],
      ['hotWater', 3],
      ['cleaning', 0],
      ['descaling', 0],
    ] as const) {
      const { unmount } = await renderRow(createFakeServices({ telemetry: withState(state) }));
      expect(labels(), state).toEqual([...places.map((label, index) => (index === place ? 'Stop' : label)), 'Sleep']);
      unmount();
    }
  });

  it('shows Stop for a state it does not know, in the first place, and stops it (D97)', async () => {
    const { services } = await renderRow(createFakeServices({ telemetry: withState('brewing') }));
    expect(labels()).toEqual(['Stop', 'Steam', 'Flush', 'Hot water', 'Sleep']);
    for (const id of [TID.steamButton, TID.flushButton, TID.hotWaterButton]) expect(screen.getByTestId(id)).toBeDisabled();
    await userEvent.click(screen.getByTestId(TID.stopButton));
    expect(stateCalls(services)).toEqual(['idle']);
  });

  it('never offers Stop during a firmware upgrade, a calibration or a self test', async () => {
    for (const state of ['fwUpgrade', 'calibration', 'selfTest']) {
      const { unmount } = await renderRow(createFakeServices({ telemetry: withState(state, 'idle') }));
      expect(labels(), state).toEqual(['Espresso', 'Steam', 'Flush', 'Hot water', 'Sleep']);
      expect(screen.queryByTestId(TID.stopButton), state).not.toBeInTheDocument();
      for (const id of START_IDS) expect(screen.getByTestId(id), state).toBeDisabled();
      unmount();
    }
  });

  it('on a group-head machine too: Stop alone for a state it does not know, nothing during a firmware upgrade', async () => {
    const services = groupHead();
    await renderRow(services);
    act(() => services.telemetry.setState(withState('brewing')));
    expect(labels()).toEqual(['Stop', 'Sleep']);
    act(() => services.telemetry.setState(withState('fwUpgrade', 'idle')));
    expect(labels()).toEqual(['Sleep']);
  });

  it('stops the machine from Stop', async () => {
    const { services } = await renderRow(createFakeServices({ telemetry: withState('espresso') }));
    await userEvent.click(screen.getByTestId(TID.stopButton));
    expect(stateCalls(services)).toEqual(['idle']);
  });

  it('never blocks Stop behind a command in flight', async () => {
    const services = createFakeServices();
    services.decaid.setMachineState = (state) => {
      services.decaid.calls.push({ method: 'setMachineState', args: [state] });
      // The start's request never answers, and the machine starts anyway; Stop's answers.
      return state === 'espresso' ? new Promise<void>(() => {}) : Promise.resolve();
    };
    await renderRow(services);
    act(() => screen.getByTestId(TID.espressoButton).click());
    act(() => services.telemetry.setState(withState('espresso')));
    expect(screen.getByTestId(TID.stopButton)).toBeEnabled();
    await userEvent.click(screen.getByTestId(TID.stopButton));
    expect(stateCalls(services)).toEqual(['espresso', 'idle']);
  });

  it('holds the starts for a moment after a run ends, so a second tap on Stop cannot start again', async () => {
    vi.useFakeTimers();
    const { services } = await renderRow(createFakeServices({ telemetry: withState('espresso') }));
    act(() => services.telemetry.setState(withState('idle', 'idle')));
    expect(labels()).toEqual(['Espresso', 'Steam', 'Flush', 'Hot water', 'Sleep']);
    for (const id of START_IDS) expectHeld(screen.getByTestId(id), id);
    act(() => screen.getByTestId(TID.espressoButton).click());
    act(() => vi.advanceTimersByTime(STARTS_HOLD_MS - 1));
    expectHeld(screen.getByTestId(TID.espressoButton));
    act(() => vi.advanceTimersByTime(1));
    for (const id of START_IDS) expectLive(screen.getByTestId(id), id);
    expect(stateCalls(services)).toEqual([]);
  });

  it('shows Wake alone while the machine sleeps', async () => {
    const { services } = await renderRow(createFakeServices({ telemetry: withState('sleeping', 'idle') }));
    expect(labels()).toEqual(['Wake']);
    await userEvent.click(screen.getByRole('button', { name: 'Wake' }));
    expect(stateCalls(services)).toEqual(['idle']);
  });

  it('holds the starts for a moment after the machine wakes, so a second tap on Wake starts nothing', async () => {
    vi.useFakeTimers();
    const { services } = await renderRow(createFakeServices({ telemetry: withState('sleeping', 'idle') }));
    act(() => services.telemetry.setState(withState('idle', 'idle')));
    expectHeld(screen.getByTestId(TID.espressoButton));
    act(() => vi.advanceTimersByTime(STARTS_HOLD_MS));
    expectLive(screen.getByTestId(TID.espressoButton));
  });

  it('holds every start while the machine is not connected, and says why to a screen reader', async () => {
    await renderRow(createFakeServices({ telemetry: DISCONNECTED }));
    expect(labels()).toEqual(['Espresso', 'Steam', 'Flush', 'Hot water', 'Sleep']);
    for (const id of START_IDS) {
      expect(screen.getByTestId(id)).toBeDisabled();
      expect(screen.getByTestId(id)).toHaveAccessibleDescription(/not connected\. wake the DE1/i);
    }
    expect(screen.queryByTestId(TID.stopButton)).not.toBeInTheDocument();
  });

  it("holds every start of a connected machine while Decaid can't be reached, and says why to a screen reader", async () => {
    const { services } = await renderRow();
    act(() => services.telemetry.setState({ unreachable: true, sockets: { ...IDLE_TELEMETRY.sockets, devices: 'closed' } }));
    expect(labels()).toEqual(['Espresso', 'Steam', 'Flush', 'Hot water', 'Sleep']);
    for (const id of START_IDS) {
      expect(screen.getByTestId(id)).toBeDisabled();
      expect(screen.getByTestId(id)).toHaveAccessibleDescription("Can't reach Decaid.");
    }
    // Decaid answers again: live at once.
    act(() => services.telemetry.setState({ unreachable: false, sockets: IDLE_TELEMETRY.sockets }));
    for (const id of START_IDS) expect(screen.getByTestId(id)).toBeEnabled();

    // Asleep when Decaid went away: Wake waits too.
    act(() => services.telemetry.setState({ ...withState('sleeping', 'idle'), unreachable: true }));
    expect(labels()).toEqual(['Wake']);
    expect(screen.getByRole('button', { name: 'Wake' })).toBeDisabled();
  });

  it("keeps Stop where it was, live, while Decaid can't be reached (D90, D97), and sends it", async () => {
    const { services } = await renderRow(createFakeServices({ telemetry: { ...withState('steam'), unreachable: true } }));
    expect(labels()).toEqual(['Espresso', 'Stop', 'Flush', 'Hot water', 'Sleep']);
    expect(screen.getByTestId(TID.stopButton)).toBeEnabled();
    expect(screen.getByTestId(TID.espressoButton)).toBeDisabled();
    await userEvent.click(screen.getByTestId(TID.stopButton));
    expect(stateCalls(services)).toEqual(['idle']);
  });

  it('shows nothing on a group-head machine until something runs, then Stop alone', async () => {
    const services = groupHead();
    await renderRow(services);
    expect(labels()).toEqual(['Sleep']);
    expect(row()).toHaveTextContent('Start on the machine');

    act(() => services.telemetry.setState(withState('espresso')));
    expect(labels()).toEqual(['Stop', 'Sleep']);
    await userEvent.click(screen.getByTestId(TID.stopButton));
    expect(stateCalls(services)).toEqual(['idle']);
  });

  it('remembers a group-head machine across loads, so four starts never flash before it answers', async () => {
    const first = await renderRow(groupHead());
    first.unmount();
    // Next load, before the machine has answered (it is still connecting).
    await renderRow(createFakeServices({ telemetry: DISCONNECTED }));
    expect(labels()).toEqual(['Sleep']);
  });

  it('ignores a second tap while a command is in flight', async () => {
    const services = createFakeServices();
    let release: () => void = () => {};
    services.decaid.setMachineState = (state) => {
      services.decaid.calls.push({ method: 'setMachineState', args: [state] });
      return new Promise<void>((resolve) => {
        release = resolve;
      });
    };
    await renderRow(services);
    const espresso = screen.getByTestId(TID.espressoButton);
    const steam = screen.getByTestId(TID.steamButton);
    // Two taps before React re-renders: the second still hits an enabled button.
    act(() => {
      espresso.click();
      steam.click();
    });
    expect(stateCalls(services)).toEqual(['espresso']);
    expect(steam).toBeDisabled();
    await act(async () => release());
    expect(steam).toBeEnabled();
  });

  it('sends a failed start once and never again on its own', async () => {
    const services = createFakeServices();
    services.decaid.failNext(
      'setMachineState',
      new GatewayError(400, '/api/v1/machine/state/espresso', 'Connect a scale before pulling a shot (Decaid is set to require one).', 'block_no_scale'),
    );
    await renderRow(services);
    await userEvent.click(screen.getByTestId(TID.espressoButton));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(stateCalls(services)).toEqual(['espresso']);
    // The top bar has no room for the sentence: MachineAlerts shows it (MachineAlerts.test.tsx).
    expect(within(row()).queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByTestId(TID.espressoButton)).toBeEnabled();
  });

  it('names each button for screen readers when it shows icons only', async () => {
    await renderRow(createFakeServices(), true);
    expect(row()).toHaveAttribute('data-icons', 'true');
    for (const name of ['Espresso', 'Steam', 'Flush', 'Hot water', 'Sleep']) {
      const button = screen.getByRole('button', { name });
      expect(button).toBeInTheDocument();
      expect(button).toHaveTextContent('');
    }
  });

  it('names Stop and Wake too when it shows icons only', async () => {
    vi.useFakeTimers();
    const { services } = await renderRow(createFakeServices({ telemetry: withState('flush') }), true);
    expect(screen.getByRole('button', { name: 'Stop' })).toBe(screen.getByTestId(TID.stopButton));
    act(() => services.telemetry.setState(withState('sleeping', 'idle')));
    act(() => vi.advanceTimersByTime(STARTS_HOLD_MS));
    expect(screen.getByRole('button', { name: 'Wake' })).toBeEnabled();
  });

  it('shows each icon its name in a tooltip on hover, and none beside a label', async () => {
    await renderRow(createFakeServices(), true);
    fireEvent.mouseOver(screen.getByTestId(TID.sleepWakeButton));
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Sleep');
    fireEvent.mouseLeave(screen.getByTestId(TID.sleepWakeButton));
    fireEvent.mouseOver(screen.getByTestId(TID.steamButton));
    expect(await screen.findByRole('tooltip', { name: 'Steam' })).toBeInTheDocument();
    cleanup();

    await renderRow(createFakeServices(), false);
    fireEvent.mouseOver(screen.getByTestId(TID.steamButton));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 250));
    });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    // Its words are its name, not a tooltip's.
    expect(screen.getByTestId(TID.steamButton)).toHaveAccessibleName('Steam');
    expect(screen.getByTestId(TID.steamButton)).not.toHaveAttribute('aria-label');
  });
});

describe('MachineRow: Sleep and Wake', () => {
  const sleepWake = () => screen.getByTestId(TID.sleepWakeButton);

  it('ends the row with Sleep, which puts a ready machine to sleep, and Wake in its place wakes it', async () => {
    vi.useFakeTimers();
    const { services } = await renderRow();
    expect(labels().at(-1)).toBe('Sleep');
    expect(sleepWake()).toBeEnabled();
    act(() => sleepWake().click());
    await act(async () => {});
    expect(stateCalls(services)).toEqual(['sleeping']);

    const node = sleepWake();
    act(() => services.telemetry.setState(withState('sleeping', 'idle')));
    // The same button, its word changed, and the starts gone.
    expect(sleepWake()).toBe(node);
    expect(labels()).toEqual(['Wake']);
    act(() => vi.advanceTimersByTime(STARTS_HOLD_MS));
    act(() => sleepWake().click());
    await act(async () => {});
    expect(stateCalls(services)).toEqual(['sleeping', 'idle']);
  });

  it('holds Sleep or Wake for a moment after it turns, so a second tap undoes nothing', async () => {
    vi.useFakeTimers();
    const { services } = await renderRow();
    act(() => sleepWake().click());
    await act(async () => {});
    act(() => services.telemetry.setState(withState('sleeping', 'idle')));
    expect(sleepWake()).toHaveAccessibleName('Wake');
    expectHeld(sleepWake());
    act(() => sleepWake().click());
    act(() => vi.advanceTimersByTime(STARTS_HOLD_MS - 1));
    expectHeld(sleepWake());
    act(() => vi.advanceTimersByTime(1));
    expectLive(sleepWake());
    expect(stateCalls(services)).toEqual(['sleeping']);

    // And Sleep after a wake.
    act(() => sleepWake().click());
    await act(async () => {});
    act(() => services.telemetry.setState(withState('idle', 'idle')));
    expect(sleepWake()).toHaveAccessibleName('Sleep');
    expectHeld(sleepWake());
    act(() => vi.advanceTimersByTime(STARTS_HOLD_MS));
    expectLive(sleepWake());
    expect(stateCalls(services)).toEqual(['sleeping', 'idle']);
  });

  it('is not held when the machine is found asleep: its first state is no turn', async () => {
    const { services } = await renderRow(createFakeServices({ telemetry: DISCONNECTED }));
    expect(sleepWake()).toBeDisabled();
    act(() => services.telemetry.setState({ machineConnected: true, ...withState('sleeping', 'idle') }));
    expect(sleepWake()).toHaveAccessibleName('Wake');
    expect(sleepWake()).toBeEnabled();
  });

  it('holds Sleep while anything runs and for a moment after, as the starts are', async () => {
    vi.useFakeTimers();
    const { services } = await renderRow(createFakeServices({ telemetry: withState('espresso') }));
    expect(sleepWake()).toBeDisabled();
    act(() => services.telemetry.setState(withState('idle', 'idle')));
    expectHeld(sleepWake());
    act(() => vi.advanceTimersByTime(STARTS_HOLD_MS));
    expectLive(sleepWake());
  });

  it('holds Sleep during a firmware upgrade, a calibration or a self test, which nothing may interrupt', async () => {
    for (const state of ['fwUpgrade', 'calibration', 'selfTest']) {
      const { unmount } = await renderRow(createFakeServices({ telemetry: withState(state, 'idle') }));
      expect(sleepWake(), state).toBeDisabled();
      unmount();
    }
  });

  it("holds Sleep and Wake without a machine and while Decaid can't be reached", async () => {
    const { services } = await renderRow(createFakeServices({ telemetry: DISCONNECTED }));
    expect(sleepWake()).toBeDisabled();
    act(() => services.telemetry.setState({ machineConnected: true, unreachable: true }));
    expect(sleepWake()).toBeDisabled();
    act(() => services.telemetry.setState({ unreachable: false }));
    expect(sleepWake()).toBeEnabled();
  });

  it('is held while another command is in flight, and holds the starts while its own is', async () => {
    const services = createFakeServices();
    let release: () => void = () => {};
    services.decaid.setMachineState = (state) => {
      services.decaid.calls.push({ method: 'setMachineState', args: [state] });
      return new Promise<void>((resolve) => {
        release = resolve;
      });
    };
    await renderRow(services);
    act(() => screen.getByTestId(TID.espressoButton).click());
    expect(sleepWake()).toBeDisabled();
    await act(async () => release());
    expect(sleepWake()).toBeEnabled();

    act(() => sleepWake().click());
    expect(sleepWake()).toHaveAttribute('aria-disabled', 'true');
    expect(within(sleepWake()).getByRole('progressbar')).toBeInTheDocument();
    for (const id of START_IDS) expect(screen.getByTestId(id)).toBeDisabled();
    await act(async () => release());
    expect(stateCalls(services)).toEqual(['espresso', 'sleeping']);
  });

  it('is on a group-head machine too: Sleep alone between runs', async () => {
    const services = groupHead();
    await renderRow(services);
    expect(labels()).toEqual(['Sleep']);
    await userEvent.click(sleepWake());
    expect(stateCalls(services)).toEqual(['sleeping']);
  });

  it('is set apart from the starts', async () => {
    await renderRow();
    expect(sleepWake().parentElement).not.toBe(row());
    expect(getComputedStyle(sleepWake().parentElement!).marginLeft).toBe('8px');
  });
});

describe('MachineRow from a keyboard', () => {
  /** Commands whose request answers when the test says. */
  function slowCommands() {
    const services = createFakeServices();
    const answers: (() => void)[] = [];
    services.decaid.setMachineState = (state) => {
      services.decaid.calls.push({ method: 'setMachineState', args: [state] });
      return new Promise<void>((resolve) => answers.push(resolve));
    };
    return { services, answer: () => act(async () => answers.shift()?.()) };
  }
  /** Enter on the focused control: what a browser does with it, jsdom's button does too. */
  const press = (key: 'Enter' | ' ' = 'Enter') => {
    const target = document.activeElement!;
    act(() => {
      if (fireEvent.keyDown(target, { key }) && key === 'Enter') fireEvent.click(target, { detail: 0 });
      if (fireEvent.keyUp(target, { key }) && key === ' ') fireEvent.click(target, { detail: 0 });
    });
  };
  const focus = (id: string) => act(() => screen.getByTestId(id).focus());

  it('keeps the focus on the start through its command, on Stop, and a second Enter stops the run', async () => {
    for (const [id, state] of [
      [TID.espressoButton, 'espresso'],
      [TID.steamButton, 'steam'],
      [TID.flushButton, 'flush'],
      [TID.hotWaterButton, 'hotWater'],
    ] as const) {
      const { services, answer } = slowCommands();
      const { unmount } = await renderRow(services);
      focus(id);
      press();
      // In flight: held, with its spinner, and still focused. The others are disabled.
      const start = screen.getByTestId(id);
      expect(start).toHaveFocus();
      expect(start).toBeEnabled();
      expect(start).toHaveAttribute('aria-disabled', 'true');
      expect(within(start).getByRole('progressbar')).toBeInTheDocument();
      press();
      expect(stateCalls(services), 'a second press sends nothing').toEqual([state]);
      act(() => services.telemetry.setState(withState(state)));
      expect(screen.getByTestId(TID.stopButton)).toHaveFocus();
      expect(screen.getByTestId(TID.stopButton), 'Stop is never held').not.toHaveAttribute('aria-disabled');
      await answer();
      expect(screen.getByTestId(TID.stopButton)).toHaveFocus();
      press();
      expect(stateCalls(services)).toEqual([state, 'idle']);
      unmount();
    }
  });

  it('the Enter that starts a run never stops it, however long it is held', async () => {
    const { services } = await renderRow();
    focus(TID.espressoButton);
    press();
    act(() => services.telemetry.setState(withState('espresso')));
    const stop = screen.getByTestId(TID.stopButton);
    expect(stop).toHaveFocus();
    // False: the browser is told not to make a click of it.
    expect(fireEvent.keyDown(stop, { key: 'Enter', repeat: true })).toBe(false);
    // A new press does what Stop says.
    expect(fireEvent.keyDown(stop, { key: 'Enter' })).toBe(true);
  });

  it('a Space pressed on a start and let go on Stop does not stop what something else started', async () => {
    const { services } = await renderRow();
    focus(TID.espressoButton);
    const node = screen.getByTestId(TID.espressoButton);
    fireEvent.keyDown(node, { key: ' ' });
    act(() => services.telemetry.setState(withState('espresso')));
    expect(fireEvent.keyUp(node, { key: ' ' })).toBe(false);
    fireEvent.keyDown(node, { key: ' ' });
    expect(fireEvent.keyUp(node, { key: ' ' })).toBe(true);
  });

  it('a start that fails keeps the focus, and an Enter still held does not try again', async () => {
    const services = createFakeServices();
    services.decaid.failNext('setMachineState', new GatewayError(400, '/api/v1/machine/state/espresso', 'No.', 'block_no_scale'));
    await renderRow(services);
    focus(TID.espressoButton);
    press();
    await act(async () => {});
    const start = screen.getByTestId(TID.espressoButton);
    expect(start).toHaveFocus();
    expect(start).not.toHaveAttribute('aria-disabled');
    expect(fireEvent.keyDown(start, { key: 'Enter', repeat: true })).toBe(false);
    expect(stateCalls(services)).toEqual(['espresso']);
  });

  it('when the run ends the focus goes to the row itself, never to the start that takes its place', async () => {
    vi.useFakeTimers();
    const { services } = await renderRow(createFakeServices({ telemetry: withState('espresso') }));
    focus(TID.stopButton);
    press();
    expect(stateCalls(services)).toEqual(['idle']);
    act(() => services.telemetry.setState(withState('idle', 'idle')));
    expect(row()).toHaveFocus();
    // Not once the hold is over either: a stray Enter starts nothing.
    act(() => vi.advanceTimersByTime(STARTS_HOLD_MS));
    expect(row()).toHaveFocus();
    press();
    press(' ');
    expect(stateCalls(services)).toEqual(['idle']);
  });

  it('and on a group-head machine, whose Stop goes with the run', async () => {
    const services = groupHead();
    await renderRow(services);
    act(() => services.telemetry.setState(withState('espresso')));
    focus(TID.stopButton);
    press(' ');
    act(() => services.telemetry.setState(withState('idle', 'idle')));
    expect(row()).toHaveFocus();
  });

  it('Wake keeps the focus while it is sent, and the row has it once the starts are back', async () => {
    const { services, answer } = slowCommands();
    services.telemetry.setState(withState('sleeping', 'idle'));
    await renderRow(services);
    const wake = screen.getByRole('button', { name: 'Wake' });
    act(() => wake.focus());
    press();
    expect(wake).toHaveFocus();
    act(() => services.telemetry.setState(withState('idle', 'idle')));
    await answer();
    expect(labels()).toEqual(['Espresso', 'Steam', 'Flush', 'Hot water', 'Sleep']);
    expect(row()).toHaveFocus();
  });

  it('Sleep keeps the focus while it is sent; held as Wake, it gives the focus to the row, and a held Enter wakes nothing', async () => {
    vi.useFakeTimers();
    const { services, answer } = slowCommands();
    await renderRow(services);
    focus(TID.sleepWakeButton);
    press();
    const button = screen.getByTestId(TID.sleepWakeButton);
    expect(button).toHaveFocus();
    expect(button).toHaveAttribute('aria-disabled', 'true');
    press();
    expect(stateCalls(services), 'a second press sends nothing').toEqual(['sleeping']);
    // Asleep before the request has answered, as the socket may be first.
    act(() => services.telemetry.setState(withState('sleeping', 'idle')));
    await answer();
    expect(button).toHaveAccessibleName('Wake');
    expect(row()).toHaveFocus();
    press();
    act(() => vi.advanceTimersByTime(STARTS_HOLD_MS));
    press();
    expect(stateCalls(services)).toEqual(['sleeping']);
    expect(button).toBeEnabled();
  });

  it('Wake gives the focus to the row as it turns, however long its request takes to answer', async () => {
    vi.useFakeTimers();
    const { services, answer } = slowCommands();
    services.telemetry.setState(withState('sleeping', 'idle'));
    await renderRow(services);
    focus(TID.sleepWakeButton);
    press();
    // Awake while its request is still out, and it answers only after the second's hold.
    act(() => services.telemetry.setState(withState('idle', 'idle')));
    expect(row()).toHaveFocus();
    act(() => vi.advanceTimersByTime(STARTS_HOLD_MS * 2));
    await answer();
    expect(row()).toHaveFocus();
    expect(screen.getByTestId(TID.sleepWakeButton)).toBeEnabled();
    press();
    expect(stateCalls(services)).toEqual(['idle']);
  });

  it('a start the keyboard is on, held by a run something else started, gives the focus to the row', async () => {
    const { services } = await renderRow();
    focus(TID.steamButton);
    fireEvent.keyDown(screen.getByTestId(TID.steamButton), { key: 'Tab' });
    act(() => services.telemetry.setState(withState('espresso')));
    expect(row()).toHaveFocus();
  });

  it('a tap moves no focus: the row never takes it, and the field being typed in keeps it', async () => {
    const services = createFakeServices({ telemetry: withState('espresso') });
    renderWithServices(
      <>
        <MachineRow />
        <textarea aria-label="Draft" />
      </>,
      services,
    );
    await act(async () => {});
    const user = userEvent.setup();
    await user.click(screen.getByTestId(TID.stopButton));
    act(() => services.telemetry.setState(withState('idle', 'idle')));
    expect(row()).not.toHaveFocus();

    act(() => services.telemetry.setState(withState('espresso')));
    act(() => screen.getByLabelText('Draft').focus());
    fireEvent.keyDown(screen.getByLabelText('Draft'), { key: 'Tab' });
    act(() => services.telemetry.setState(withState('idle', 'idle')));
    expect(screen.getByLabelText('Draft')).toHaveFocus();
  });

  it('a start whose request outlasts its run is held like the rest, and the focus goes to the row', async () => {
    const { services, answer } = slowCommands();
    await renderRow(services);
    focus(TID.flushButton);
    press();
    act(() => services.telemetry.setState(withState('flush')));
    act(() => services.telemetry.setState(withState('idle', 'idle')));
    expect(screen.getByTestId(TID.flushButton)).toBeDisabled();
    expect(row()).toHaveFocus();
    await answer();
    expect(row()).toHaveFocus();
  });

  it('a start reached while held keeps the focus, through the hold and after it, and a key on it starts nothing until then (D-QLF-1)', async () => {
    vi.useFakeTimers();
    const { services } = await renderRow(createFakeServices({ telemetry: withState('flush') }));
    focus(TID.stopButton);
    fireEvent.keyDown(screen.getByTestId(TID.stopButton), { key: 'Tab' });
    act(() => services.telemetry.setState(withState('idle', 'idle')));
    expect(row()).toHaveFocus();
    // The Tab that follows at once: the first start, held, not past the row.
    focus(TID.espressoButton);
    expectHeld(screen.getByTestId(TID.espressoButton));
    press();
    act(() => services.telemetry.setState(withState('idle', 'idle')));
    expect(screen.getByTestId(TID.espressoButton)).toHaveFocus();
    act(() => vi.advanceTimersByTime(STARTS_HOLD_MS));
    expect(screen.getByTestId(TID.espressoButton)).toHaveFocus();
    expect(stateCalls(services)).toEqual([]);
  });

  it('is not a Tab stop of its own', async () => {
    await renderRow();
    expect(row()).toHaveAttribute('tabindex', '-1');
  });
});

describe('MachineRow: Stop as the first Tab stop once the app shows a run', () => {
  async function renderView(view: string | null, services = createFakeServices()) {
    const ui = (shown: string | null) => (
      <>
        <MachineRow view={shown} />
        <div data-testid="pane" style={{ visibility: shown === null ? 'visible' : 'hidden' }}>
          <button>Card</button>
        </div>
        <textarea aria-label="Draft" />
      </>
    );
    const result = renderWithServices(ui(view), services);
    await act(async () => {});
    return { ...result, show: (next: string | null) => result.rerenderWith(ui(next)) };
  }
  const tab = () => fireEvent.keyDown(document.activeElement!, { key: 'Tab' });

  it('a run that starts with nothing focused gives the row the focus, so Tab is Stop and no key has stopped it', async () => {
    const { services, show } = await renderView(null);
    tab();
    act(() => services.telemetry.setState(withState('espresso')));
    show('shot');
    expect(row()).toHaveFocus();
    const user = userEvent.setup();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(stateCalls(services)).toEqual([]);
    await user.tab();
    expect(screen.getByTestId(TID.stopButton)).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(stateCalls(services)).toEqual(['idle']);
  });

  it('whichever comes first, the view or Stop', async () => {
    const { services, show } = await renderView(null);
    tab();
    show('shot');
    expect(row()).not.toHaveFocus();
    act(() => services.telemetry.setState(withState('espresso')));
    expect(row()).toHaveFocus();
  });

  it('takes it from a control the view has hidden, never from one on screen or a field', async () => {
    const { services, show } = await renderView(null);
    act(() => screen.getByRole('button', { name: 'Card' }).focus());
    tab();
    act(() => services.telemetry.setState(withState('steam')));
    expect(row(), 'no view over the screen yet').not.toHaveFocus();
    show('steam');
    expect(row()).toHaveFocus();
    cleanup();

    const typing = await renderView(null);
    act(() => screen.getByLabelText('Draft').focus());
    tab();
    act(() => typing.services.telemetry.setState(withState('espresso')));
    typing.show('shot');
    expect(screen.getByLabelText('Draft')).toHaveFocus();
  });

  it('never after a tap', async () => {
    const { services, show } = await renderView(null);
    tab();
    fireEvent.pointerDown(document.body);
    act(() => services.telemetry.setState(withState('espresso')));
    show('shot');
    expect(row()).not.toHaveFocus();
  });

  it('leaves the focus on Stop when the keyboard started the run', async () => {
    const { services, show } = await renderView(null);
    act(() => screen.getByTestId(TID.espressoButton).focus());
    tab();
    act(() => services.telemetry.setState(withState('espresso')));
    show('shot');
    expect(screen.getByTestId(TID.stopButton)).toHaveFocus();
  });
});
