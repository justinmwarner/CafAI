// @vitest-environment jsdom
import '../testing/setup.ts';
import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { DiffStatus } from '../../../app/types.ts';
import { TID } from '../../testIds.ts';
import { renderThemed } from '../testing/render.tsx';
import { DiffCard } from './DiffCard.tsx';
import type { DiffPart } from './types.ts';

function part(overrides: Partial<DiffPart> = {}): DiffPart {
  return {
    kind: 'diff',
    requestId: 'tu-1',
    summary: 'Raise brew temperature by 1 °C',
    lines: ['Brew temperature: 92.0 °C -> 93.0 °C (all steps)', 'Profile notes updated'],
    manualSteps: [],
    rationale: 'Sour and fast.',
    expectedEffect: 'More extraction at the same flow.',
    versionLabel: 'Kiambu AA v3',
    status: 'pending',
    error: null,
    ...overrides,
  };
}

function setup(diff: DiffPart, extra: { disabled?: boolean } = {}) {
  const handlers = { onConfirm: vi.fn(), onDecline: vi.fn() };
  renderThemed(<DiffCard part={diff} disabled={extra.disabled} {...handlers} />);
  return handlers;
}

describe('DiffCard', () => {
  it('shows the change in plain words with before and after', () => {
    setup(part());
    const card = screen.getByTestId(TID.diffCard);
    expect(within(card).getByRole('heading', { name: 'Raise brew temperature by 1 °C' })).toBeInTheDocument();
    expect(within(card).getByText('92.0 °C')).toHaveStyle({ textDecoration: 'line-through' });
    expect(within(card).getByText('93.0 °C (all steps)')).toBeInTheDocument();
    expect(within(card).getByText('Profile notes updated')).toBeInTheDocument();
    expect(within(card).getByText('Sour and fast.')).toBeInTheDocument();
    expect(within(card).getByText('More extraction at the same flow.')).toBeInTheDocument();
    expect(within(card).getByText(/saves this as Kiambu AA v3/)).toBeInTheDocument();
  });

  it('labels the effect as what the change does, never as a taste to expect (D127)', () => {
    setup(part());
    const reason = screen.getByTestId(TID.diffReason);
    expect(reason).toHaveTextContent('Why: Sour and fast.');
    expect(reason).toHaveTextContent('What it changes: More extraction at the same flow.');
    expect(reason).not.toHaveTextContent(/Expect/);
  });

  it('lists the manual steps of a grinder change', () => {
    setup(part({ lines: [], manualSteps: ['Grind 1 step finer'], versionLabel: null }));
    expect(screen.getByRole('list', { name: 'By hand' })).toHaveTextContent('Grind 1 step finer');
    expect(screen.getByText(/change you make by hand/)).toBeInTheDocument();
  });

  it('confirms or declines while pending', async () => {
    const handlers = setup(part());
    await userEvent.click(screen.getByTestId(TID.diffConfirm));
    await userEvent.click(screen.getByTestId(TID.diffCancel));
    expect(handlers.onConfirm).toHaveBeenCalledTimes(1);
    expect(handlers.onDecline).toHaveBeenCalledTimes(1);
  });

  it('blocks Confirm and Not now while the coach is busy', () => {
    setup(part(), { disabled: true });
    expect(screen.getByTestId(TID.diffConfirm)).toBeDisabled();
    expect(screen.getByTestId(TID.diffCancel)).toBeDisabled();
  });

  it('shows progress while applying, without buttons', () => {
    setup(part({ status: 'applying' }));
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.getByText('Loading Kiambu AA v3 onto the machine…')).toBeInTheDocument();
    expect(screen.queryByTestId(TID.diffConfirm)).toBeNull();
  });

  it('says where an applied change was saved, with no button: going back is the coach\'s (D-QAU-1)', () => {
    setup(part({ status: 'applied' }));
    expect(screen.getByText('Saved as Kiambu AA v3')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows a version brought back as the change it is (D-QAU-2)', () => {
    setup(
      part({
        summary: 'Go back to v1',
        lines: ['The recipe of Kiambu AA v1', 'Brew temperature: 93.0 °C -> 92.0 °C (every step -1.0 °C)'],
        versionLabel: 'Kiambu AA v4',
      }),
    );
    const card = screen.getByTestId(TID.diffCard);
    expect(within(card).getByRole('heading', { name: 'Go back to v1' })).toBeInTheDocument();
    expect(within(card).getByText('The recipe of Kiambu AA v1')).toBeInTheDocument();
    expect(within(card).getByText(/saves this as Kiambu AA v4/)).toBeInTheDocument();
    expect(screen.getByTestId(TID.diffConfirm)).toBeEnabled();
  });

  it.each<[DiffStatus, string | RegExp]>([
    ['declined', 'Not applied. Nothing changed on the machine. Changed your mind? Ask the coach for it.'],
    // A card from a chat stored before CafAI dropped Undo (D-QAU-1).
    ['undone', 'Undone. Back on the previous version.'],
  ])('describes the %s status', (status, text) => {
    setup(part({ status }));
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.queryByTestId(TID.diffConfirm)).toBeNull();
    expect(screen.getByTestId(TID.diffCard)).toHaveAttribute('data-status', status);
  });

  it('shows the error of a failed change', () => {
    setup(part({ status: 'failed', error: 'Decaid did not answer.' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Decaid did not answer.');
  });

  it('confirms a manual change without a version label', () => {
    setup(part({ status: 'applied', versionLabel: null }));
    expect(screen.getByText('Confirmed. Make the change before your next shot.')).toBeInTheDocument();
  });

  const keep = (overrides: Partial<DiffPart> = {}) =>
    part({ summary: 'Keep this recipe', lines: [], manualSteps: [], versionLabel: null, keep: true, ...overrides });

  it('says a card that keeps the recipe changes nothing, not that it is a change by hand', () => {
    setup(keep());
    expect(screen.getByText('Nothing to change: keep this recipe.')).toBeInTheDocument();
    expect(screen.queryByText(/by hand/)).toBeNull();
    expect(screen.getByTestId(TID.diffConfirm)).toBeEnabled();
  });

  it('says to pull the next shot the same way once keeping the recipe is confirmed', () => {
    setup(keep({ status: 'applied' }));
    expect(screen.getByText('Kept. Pull the next shot the same way.')).toBeInTheDocument();
    expect(screen.queryByText(/Make the change/)).toBeNull();
  });

  it.each<[DiffPart['setAsideReason'], string]>([
    ['typed', 'Set aside: the conversation moved on. Nothing changed on the machine.'],
    ['undo', 'Set aside when you tapped Undo. Nothing changed on the machine.'],
    ['shot', 'Set aside: a new shot came in. Nothing changed on the machine.'],
    ['other', 'Set aside: the conversation moved on. Nothing changed on the machine.'],
    // A chat stored before CafAI recorded why.
    [undefined, 'Set aside: the conversation moved on. Nothing changed on the machine.'],
  ])('says why it was set aside (%s)', (reason, text) => {
    setup(part({ status: 'expired', ...(reason ? { setAsideReason: reason } : {}) }));
    expect(screen.getByRole('status')).toHaveTextContent(text);
    expect(screen.queryByTestId(TID.diffConfirm)).toBeNull();
  });

  it('puts the decision before the reasoning, so Confirm stays in view on the longest card', () => {
    setup(part({ rationale: 'r'.repeat(400), expectedEffect: 'e'.repeat(200) }));
    const confirm = screen.getByTestId(TID.diffConfirm);
    const reason = screen.getByTestId(TID.diffReason);
    expect(confirm.compareDocumentPosition(reason) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(reason).toHaveTextContent('r'.repeat(400));
    expect(reason).toHaveTextContent('e'.repeat(200));
  });
});
