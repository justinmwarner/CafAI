// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, screen } from '@testing-library/react';
import type { MachineFrame, TelemetryState } from '../../api/types.ts';
import { TID } from '../testIds.ts';
import { createFakeServices, IDLE_TELEMETRY } from '../testing/fakeServices.ts';
import { renderWithServices } from '../testing/renderWithServices.tsx';
import { BarState } from './BarState.tsx';

const machine = (state: string, substate: string): Partial<TelemetryState> => ({
  machine: { ...IDLE_TELEMETRY.machine!, state: { state, substate } as MachineFrame['state'] },
});

function renderState(telemetry: Partial<TelemetryState> = {}, placement: 'inline' | 'line' = 'inline') {
  return renderWithServices(<BarState placement={placement} />, createFakeServices({ telemetry }));
}

const word = () => screen.getByTestId(TID.barStateWord);
const readyIn = () => screen.queryByTestId(TID.barReadyIn);

afterEach(cleanup);

describe('BarState', () => {
  it("says the machine's state in words: Ready, Sleeping, Steaming, Not connected", () => {
    const { services } = renderState();
    expect(word()).toHaveTextContent('Ready');
    act(() => services.telemetry.setState(machine('sleeping', 'idle')));
    expect(word()).toHaveTextContent('Sleeping');
    act(() => services.telemetry.setState(machine('steam', 'pouring')));
    expect(word()).toHaveTextContent('Steaming');
    act(() => services.telemetry.setState({ machineConnected: false }));
    expect(word()).toHaveTextContent('Not connected');
  });

  it('says "Pulling a shot" for the whole shot, whatever its step', () => {
    const { services } = renderState(machine('espresso', 'preinfusion'));
    expect(word()).toHaveTextContent('Pulling a shot');
    act(() => services.telemetry.setState(machine('espresso', 'pouring')));
    expect(word()).toHaveTextContent(/^Pulling a shot$/);
  });

  it('adds the minutes until the machine is ready while it heats, and only then', () => {
    const { services } = renderState({ ...machine('idle', 'preparingForShot'), timeToReady: 150_000 });
    expect(word()).toHaveTextContent('Heating');
    expect(readyIn()).toHaveTextContent('Ready in about 3 min');
    expect(screen.getByTestId(TID.barState)).toHaveAttribute('title', 'Heating · Ready in about 3 min');
    act(() => services.telemetry.setState({ timeToReady: 30_000 }));
    expect(readyIn()).toHaveTextContent('Ready in under a minute');
    // Ready by the machine's own word: the estimate goes, whatever the plugin still says.
    act(() => services.telemetry.setState(machine('idle', 'idle')));
    expect(word()).toHaveTextContent('Ready');
    expect(readyIn()).not.toBeInTheDocument();
    // Heating without the plugin: the word stands alone.
    act(() => services.telemetry.setState({ ...machine('heating', 'idle'), timeToReady: null }));
    expect(word()).toHaveTextContent('Heating');
    expect(readyIn()).not.toBeInTheDocument();
  });

  it('is one polite live region, heard as "Machine: …"', () => {
    renderState(machine('sleeping', 'idle'));
    const live = word().parentElement!;
    expect(live).toHaveAttribute('aria-live', 'polite');
    expect(live).toHaveTextContent('Machine: Sleeping');
    expect(screen.getByTestId(TID.barState).querySelectorAll('[aria-live]')).toHaveLength(1);
  });

  it('is the same words on a line of its own', () => {
    renderState({ ...machine('heating', 'idle'), timeToReady: 120_000 }, 'line');
    expect(screen.getByTestId(TID.barState)).toHaveAttribute('data-placement', 'line');
    expect(word()).toHaveTextContent('Heating');
    expect(readyIn()).toHaveTextContent('Ready in about 2 min');
  });
});
