// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import Dialog from '@mui/material/Dialog';
import type { TelemetryState } from '../../api/types.ts';
import { createFakeServices, IDLE_TELEMETRY, type FakeServices } from '../testing/fakeServices.ts';
import { renderWithServices } from '../testing/renderWithServices.tsx';
import { TID } from '../testIds.ts';
import { useEscapeToStop } from './useEscapeToStop.ts';

const running = (state: string): Partial<TelemetryState> => ({
  machine: { ...IDLE_TELEMETRY.machine!, state: { state, substate: 'pouring' } as NonNullable<TelemetryState['machine']>['state'] },
});

const stops = (services: FakeServices) => services.decaid.calls.filter((call) => call.method === 'setMachineState').map((call) => call.args[0]);

function Page({ children }: { children?: React.ReactNode }) {
  useEscapeToStop();
  return (
    <>
      <button type="button">Somewhere</button>
      <input aria-label="Message" />
      {children}
    </>
  );
}

async function renderPage(telemetry: Partial<TelemetryState>, children?: React.ReactNode) {
  const services = createFakeServices({ telemetry });
  renderWithServices(<Page>{children}</Page>, services);
  await act(async () => {});
  return services;
}

async function escapeOn(target: Element, init: KeyboardEventInit = {}) {
  fireEvent.keyDown(target, { key: 'Escape', ...init });
  await act(async () => {});
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Escape is Stop while the machine runs (D312)', () => {
  it('stops a shot from anywhere nothing else takes it', async () => {
    const services = await renderPage(running('espresso'));
    await escapeOn(screen.getByRole('button', { name: 'Somewhere' }));
    expect(stops(services)).toEqual(['idle']);
    await escapeOn(document.body);
    expect(stops(services)).toEqual(['idle', 'idle']);
  });

  it('stops any run Stop would, steam too', async () => {
    const services = await renderPage(running('steam'));
    await escapeOn(document.body);
    expect(stops(services)).toEqual(['idle']);
  });

  it('does nothing with nothing running', async () => {
    const services = await renderPage({});
    await escapeOn(document.body);
    expect(stops(services)).toEqual([]);
  });

  it('leaves a text field its own Escape', async () => {
    const services = await renderPage(running('espresso'));
    await escapeOn(screen.getByRole('textbox', { name: 'Message' }));
    expect(stops(services)).toEqual([]);
  });

  it('lets an open dialog have Escape, wherever it is pressed', async () => {
    // jsdom lays nothing out: every element has a box, as anything open on screen does.
    vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([new DOMRect(0, 0, 40, 20)] as unknown as DOMRectList);
    const services = await renderPage(running('espresso'), <Dialog open>{'Export'}</Dialog>);
    // The dialog's own Escape closes it (MUI stops it there).
    await escapeOn(screen.getByRole('dialog'));
    expect(stops(services)).toEqual([]);
    // Pressed outside it, with the dialog still open: still the dialog's.
    await escapeOn(document.body);
    expect(stops(services)).toEqual([]);
  });

  it("lets an expanded control's own part close first", async () => {
    const services = await renderPage(
      running('espresso'),
      <button type="button" aria-expanded="true">
        Taste words
      </button>,
    );
    await escapeOn(screen.getByRole('button', { name: 'Taste words' }));
    expect(stops(services)).toEqual([]);
  });

  it('lets a tooltip on screen close first; one hidden takes nothing', async () => {
    const services = await renderPage(running('espresso'), <div role="tooltip">Stop</div>);
    // jsdom gives no element a box: a hidden tooltip, as a closed one kept in the page.
    await escapeOn(document.body);
    expect(stops(services)).toEqual(['idle']);
    const tooltip = screen.getByRole('tooltip');
    vi.spyOn(tooltip, 'getClientRects').mockReturnValue([new DOMRect(0, 0, 40, 20)] as unknown as DOMRectList);
    await escapeOn(document.body);
    expect(stops(services)).toEqual(['idle']);
  });

  it("stops with a tooltip on screen when the focus is on the machine row, as the icon-only Stop's own name is", async () => {
    const services = await renderPage(
      running('espresso'),
      <>
        <div data-testid={TID.machineRow}>
          <button type="button">Stop</button>
        </div>
        <div role="tooltip">Stop</div>
      </>,
    );
    vi.spyOn(screen.getByRole('tooltip'), 'getClientRects').mockReturnValue([new DOMRect(0, 0, 40, 20)] as unknown as DOMRectList);
    await escapeOn(screen.getByRole('button', { name: 'Somewhere' }));
    expect(stops(services), 'elsewhere, the tooltip closes first').toEqual([]);
    await escapeOn(screen.getByRole('button', { name: 'Stop' }));
    expect(stops(services)).toEqual(['idle']);
  });

  it('takes no Escape already handled, held down, composed or with a modifier', async () => {
    const services = await renderPage(running('espresso'));
    const body = document.body;
    const handled = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    handled.preventDefault();
    act(() => void body.dispatchEvent(handled));
    await escapeOn(body, { repeat: true });
    await escapeOn(body, { isComposing: true });
    await escapeOn(body, { shiftKey: true });
    await escapeOn(body, { key: 'Enter' });
    expect(stops(services)).toEqual([]);
  });
});
