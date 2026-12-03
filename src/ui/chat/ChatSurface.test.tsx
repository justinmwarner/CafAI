// @vitest-environment jsdom
import './testing/setup.ts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { CoachUiMessage } from '../../app/types.ts';
import { TID } from '../testIds.ts';
import {
  ChatSurface,
  THINKING_NOTE_AFTER_S,
  THINKING_SLOW_AFTER_S,
  toChatMessages,
  type ChatSurfaceProps,
} from './ChatSurface.tsx';
import { BAG_FROM_PHOTO, BEAN_OPTIONS, conversation, sampleSummary } from './testing/fixtures.ts';
import { previewTheme } from './testing/previewTheme.ts';
import { renderWithServices } from './testing/render.tsx';

function textMessage(id: string, role: CoachUiMessage['role'], text: string, streaming = false): CoachUiMessage {
  return { id, role, parts: [{ kind: 'text', text, ...(streaming ? { streaming } : {}) }], createdAt: '2026-10-03T08:00:00.000Z' };
}

function shotMessage(id: string, shotId: string): CoachUiMessage {
  return { id, role: 'assistant', parts: [{ kind: 'shot', shotId, summary: sampleSummary({ shotId }) }], createdAt: '2026-10-03T08:00:00.000Z' };
}

function progressMessage(id: string, text: string, value: number | null, label: string | null): CoachUiMessage {
  return {
    id,
    role: 'system',
    parts: [{ kind: 'notice', tone: 'info', text, progress: { value, label } }],
    createdAt: '2026-10-03T08:00:00.000Z',
  };
}

function noticeMessage(id: string, text: string): CoachUiMessage {
  return { id, role: 'system', parts: [{ kind: 'notice', tone: 'success', text }], createdAt: '2026-10-03T08:00:00.000Z' };
}

/** The thread's rows (x-chat's articles), oldest first. */
function rows(): HTMLElement[] {
  return within(screen.getByTestId(TID.chat)).getAllByRole('article');
}

function lastRow(): HTMLElement {
  const all = rows();
  return all[all.length - 1]!;
}

// With services: the stats card reads the machine.
function renderSurface(props: Partial<ChatSurfaceProps> = {}) {
  const handlers = {
    onSend: vi.fn(),
    onPickTemplate: vi.fn(),
    onAnswerOptions: vi.fn(),
    onConfirm: vi.fn(),
    onDecline: vi.fn(),
    onRateShot: vi.fn(),
  };
  const all: ChatSurfaceProps = {
    messages: conversation('diff'),
    busy: false,
    placeholder: 'Ask the coach',
    ...handlers,
    ...props,
  };
  const result = renderWithServices(<ChatSurface {...all} />);
  const rerender = (next: Partial<ChatSurfaceProps>) => result.rerender(<ChatSurface {...all} {...next} />);
  return { ...result, handlers, rerender };
}

describe('ChatSurface', () => {
  it('renders the messages in order', () => {
    renderSurface({
      messages: [
        textMessage('a', 'assistant', 'First from the coach'),
        textMessage('b', 'user', 'Second, typed by me'),
        textMessage('c', 'assistant', 'Third from the coach'),
      ],
    });
    const texts = screen.getAllByText(/First from|Second, typed|Third from/).map((el) => el.textContent);
    expect(texts).toEqual(['First from the coach', 'Second, typed by me', 'Third from the coach']);
    expect(screen.getByTestId(TID.chat)).toBeInTheDocument();
  });

  it('masks the chat for Clarity and keeps the composer out of it entirely (D214)', () => {
    renderSurface();
    expect(screen.getByTestId(TID.chat)).toHaveAttribute('data-clarity-mask', 'true');
    expect(screen.getByTestId(TID.composerInput)).toHaveAttribute('data-private', 'secret');
  });

  it('renders every part kind through the cafai part components', () => {
    renderSurface({ messages: conversation('applied') });
    expect(screen.getByTestId(TID.templateCard('blooming-espresso'))).toBeInTheDocument();
    expect(screen.getByTestId(TID.shotCard)).toBeInTheDocument();
    expect(screen.getByTestId(TID.optionChip('Sour / sharp'))).toBeInTheDocument();
    expect(screen.getByTestId(TID.diffCard)).toBeInTheDocument();
    expect(screen.getByText('Kiambu AA v1 is on the machine.')).toBeInTheDocument();
  });

  it('sends typed text with Enter and with the send button', async () => {
    const { handlers } = renderSurface();
    const input = screen.getByTestId(TID.composerInput);
    expect(input.tagName).toBe('TEXTAREA');
    expect(input).toHaveAttribute('placeholder', 'Ask the coach');
    await userEvent.type(input, 'Kenya, washed{Enter}');
    await waitFor(() => expect(handlers.onSend).toHaveBeenCalledWith('Kenya, washed'));

    await userEvent.type(screen.getByTestId(TID.composerInput), 'Why the bloom?');
    await userEvent.click(screen.getByTestId(TID.composerSend));
    await waitFor(() => expect(handlers.onSend).toHaveBeenLastCalledWith('Why the bloom?'));
  });

  it("empties the box on Send and leaves the thread to the coach: no copy of x-chat's own (D317)", async () => {
    const { handlers } = renderSurface({ messages: [] });
    const input = screen.getByTestId(TID.composerInput);
    // Shift+Enter is a new line; an Enter that ends an IME composition is the composition's.
    await userEvent.type(input, 'Kenya{Shift>}{Enter}{/Shift}washed');
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    // WebKit ends the composition before its Enter, and marks that Enter only with keyCode 229.
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 });
    expect(handlers.onSend).not.toHaveBeenCalled();
    expect(input).toHaveValue('Kenya\nwashed');
    // Whitespace alone sends nothing.
    await userEvent.clear(input);
    await userEvent.type(input, '   {Enter}');
    expect(handlers.onSend).not.toHaveBeenCalled();

    await userEvent.clear(input);
    await userEvent.type(input, '  Kenya, washed  ');
    await userEvent.click(screen.getByTestId(TID.composerSend));
    expect(handlers.onSend).toHaveBeenCalledTimes(1);
    expect(handlers.onSend).toHaveBeenCalledWith('Kenya, washed');
    expect(input).toHaveValue('');
    // The coach's messages are the thread: the mock engine added none, so there is none.
    expect(screen.queryByText('Kenya, washed')).toBeNull();
  });

  it("draws the composer's placeholder in the muted ink at full strength, not x-chat's faded grey", () => {
    renderSurface();
    // jsdom computes no ::placeholder style, so read the rule the page was given.
    const css = [...document.head.querySelectorAll('style')].map((style) => style.textContent).join('');
    const muted = previewTheme.palette.text.secondary;
    expect(css).toContain(` .MuiChatComposer-textArea::placeholder{color:${muted};opacity:1;}`);
  });

  it('keeps typing allowed but blocks sending while busy', async () => {
    const { handlers } = renderSurface({ busy: true });
    const input = screen.getByTestId(TID.composerInput);
    expect(input).toBeEnabled();
    await userEvent.type(input, 'Is it done?{Enter}');
    expect(input).toHaveValue('Is it done?');
    expect(screen.getByTestId(TID.composerSend)).toBeDisabled();
    expect(handlers.onSend).not.toHaveBeenCalled();
  });

  it('blocks sending when input is disabled, then sends the kept draft once enabled', async () => {
    const { handlers, rerender } = renderSurface({ inputDisabled: true });
    await userEvent.type(screen.getByTestId(TID.composerInput), 'Hello{Enter}');
    expect(handlers.onSend).not.toHaveBeenCalled();
    rerender({ inputDisabled: false });
    await userEvent.click(screen.getByTestId(TID.composerSend));
    await waitFor(() => expect(handlers.onSend).toHaveBeenCalledWith('Hello'));
  });

  it('has no attach button or file input', () => {
    renderSurface();
    expect(document.querySelector('input[type="file"]')).toBeNull();
    expect(screen.queryByRole('button', { name: /attach/i })).toBeNull();
  });

  it('reports a template pick with its request id', async () => {
    const { handlers } = renderSurface({ messages: conversation('templates') });
    await userEvent.click(screen.getByTestId(TID.templatePick('d-flow')));
    expect(handlers.onPickTemplate).toHaveBeenCalledWith('tu-templates', 'd-flow');
  });

  it('reports an option answer with its request id', async () => {
    const { handlers } = renderSurface({ messages: conversation('options') });
    await userEvent.click(screen.getByTestId(TID.optionChip('Sour / sharp')));
    expect(handlers.onAnswerOptions).toHaveBeenCalledWith('tu-ask', ['Sour / sharp'], null);
  });

  it('reports Confirm and Not now with the request id', async () => {
    const { handlers } = renderSurface({ messages: conversation('diff') });
    await userEvent.click(screen.getByTestId(TID.diffConfirm));
    await userEvent.click(screen.getByTestId(TID.diffCancel));
    expect(handlers.onConfirm).toHaveBeenCalledWith('tu-adjust');
    expect(handlers.onDecline).toHaveBeenCalledWith('tu-adjust');
  });

  it('blocks card taps while busy', () => {
    renderSurface({ messages: conversation('diff'), busy: true });
    expect(screen.getByTestId(TID.diffConfirm)).toBeDisabled();
  });

  describe("a new bag's first cards (6.1, 6.8)", () => {
    const beanCard: CoachUiMessage = {
      id: 'm-bean',
      role: 'assistant',
      parts: [{ kind: 'beanPicker', options: BEAN_OPTIONS, choice: null }],
      createdAt: '2026-10-03T08:00:00.000Z',
    };
    const confirmCard: CoachUiMessage = {
      id: 'm-confirm',
      role: 'assistant',
      parts: [{ kind: 'bagConfirm', details: BAG_FROM_PHOTO, confirmed: false }],
      createdAt: '2026-10-03T08:01:00.000Z',
    };

    it('shows "Which coffee is it?" and passes a pick and Type the details on', async () => {
      const onPickBean = vi.fn();
      const onTypeBagDetails = vi.fn();
      renderSurface({ messages: [beanCard, textMessage('m-q', 'assistant', 'New bag!')], onPickBean, onTypeBagDetails });
      const card = screen.getByTestId(TID.beanCard);
      await userEvent.click(within(card).getAllByTestId(TID.beanOption)[0]!);
      expect(onPickBean).toHaveBeenCalledWith('batch-red');
      await userEvent.click(within(card).getByTestId(TID.beanTypeDetails));
      expect(onTypeBagDetails).toHaveBeenCalledTimes(1);
    });

    it('blocks the bean card while the coach works', () => {
      renderSurface({ messages: [beanCard], busy: true });
      expect(screen.getByTestId(TID.bagPhoto)).toBeDisabled();
    });

    it("opens a new bag's chat at the top of the card, keeps it there while its rows arrive, and follows once it is answered", async () => {
      const onTypeBagDetails = vi.fn();
      const question = textMessage('m-q', 'assistant', 'New bag! Tell me about it.');
      const looking: CoachUiMessage = { ...beanCard, parts: [{ kind: 'beanPicker', options: [], choice: null, loading: true }] };
      const { rerender } = renderSurface({ messages: conversation('options'), onTypeBagDetails, statsCard: true });
      const scroller = screen.getByTestId(TID.chat).querySelector<HTMLElement>('.MuiChatMessageList-scroller')!;
      // jsdom lays nothing out: a 300 px view over 1000 px of thread, read to its end.
      Object.defineProperty(scroller, 'scrollHeight', { configurable: true, get: () => 1000 });
      Object.defineProperty(scroller, 'clientHeight', { configurable: true, get: () => 300 });
      Object.defineProperty(scroller, 'scrollTop', { configurable: true, writable: true, value: 700 });

      rerender({ messages: [looking, question], onTypeBagDetails, statsCard: true });
      expect(scroller.scrollTop).toBe(0);
      rerender({ messages: [beanCard, question], onTypeBagDetails, statsCard: true });
      expect(scroller.scrollTop).toBe(0);

      await userEvent.click(screen.getByTestId(TID.beanTypeDetails));
      expect(onTypeBagDetails).toHaveBeenCalledTimes(1);
      const skipped: CoachUiMessage = { ...beanCard, parts: [{ kind: 'beanPicker', options: BEAN_OPTIONS, choice: { kind: 'typed' } }] };
      rerender({ messages: [skipped, question], onTypeBagDetails, statsCard: true });
      expect(scroller.scrollTop).toBe(700);
    });

    it("keeps a new bag's card at its top when x-chat draws the new thread only after it was handed over", () => {
      // As in a browser: the thread's resizes reach the follower (jsdom has no ResizeObserver).
      const observers: ResizeObserverCallback[] = [];
      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(callback: ResizeObserverCallback) {
            observers.push(callback);
          }
          observe() {}
          disconnect() {}
        },
      );
      const resized = () => act(() => observers.forEach((callback) => callback([], {} as ResizeObserver)));
      try {
        const question = textMessage('m-q', 'assistant', 'New bag! Tell me about it.');
        const looking: CoachUiMessage = { ...beanCard, parts: [{ kind: 'beanPicker', options: [], choice: null, loading: true }] };
        const { rerender } = renderSurface({ messages: conversation('options') });
        const scroller = screen.getByTestId(TID.chat).querySelector<HTMLElement>('.MuiChatMessageList-scroller')!;
        Object.defineProperty(scroller, 'scrollHeight', { configurable: true, get: () => 1000 });
        Object.defineProperty(scroller, 'clientHeight', { configurable: true, get: () => 300 });
        Object.defineProperty(scroller, 'scrollTop', { configurable: true, writable: true, value: 700 });

        // The old bag's thread, read to its end, gives way to the new bag's: drawn by x-chat a moment later.
        rerender({ messages: [looking, question] });
        resized();
        expect(scroller.scrollTop).toBe(0);
        rerender({ messages: [beanCard, question] });
        resized();
        expect(scroller.scrollTop).toBe(0);
        // Something newer than the coach's question: followed.
        rerender({ messages: [beanCard, question, noticeMessage('m-n', "Added to Decaid's beans.")] });
        resized();
        expect(scroller.scrollTop).toBe(700);
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it('opens a chat at its end when its bean card was answered', () => {
      const { rerender } = renderSurface({ messages: conversation('options') });
      const scroller = screen.getByTestId(TID.chat).querySelector<HTMLElement>('.MuiChatMessageList-scroller')!;
      Object.defineProperty(scroller, 'scrollHeight', { configurable: true, get: () => 1000 });
      Object.defineProperty(scroller, 'clientHeight', { configurable: true, get: () => 300 });
      Object.defineProperty(scroller, 'scrollTop', { configurable: true, writable: true, value: 0 });
      const picked: CoachUiMessage = { ...beanCard, parts: [{ kind: 'beanPicker', options: BEAN_OPTIONS, choice: { kind: 'batch', batchId: 'batch-red' } }] };
      rerender({ messages: [picked, textMessage('m-q', 'assistant', 'New bag!'), textMessage('m-r', 'assistant', 'Lovely.')] });
      expect(scroller.scrollTop).toBe(700);
    });

    it("shows the photo's details to confirm and passes them on as confirmed", async () => {
      const onConfirmBag = vi.fn();
      renderSurface({ messages: [{ ...beanCard, parts: [{ kind: 'beanPicker', options: [], choice: { kind: 'photo' } }] }, confirmCard], onConfirmBag });
      await userEvent.click(within(screen.getByTestId(TID.bagConfirm)).getByRole('button', { name: 'Confirm' }));
      expect(onConfirmBag).toHaveBeenCalledWith(BAG_FROM_PHOTO);
    });
  });

  it("shows the coach's grinder card and passes Add and Not now on with its request (D125)", async () => {
    const onAddGrinder = vi.fn();
    const onDeclineGrinder = vi.fn();
    const grinder = { model: 'Mazzer Philos', burrs: null, settingType: null, smallStep: null, bigStep: null, values: null };
    const offer: CoachUiMessage = {
      id: 'm-grinder',
      role: 'assistant',
      parts: [{ kind: 'grinderOffer', requestId: 't-grinder', grinder, status: 'pending', error: null }],
      createdAt: '2026-10-03T08:00:00.000Z',
    };
    renderSurface({ messages: [offer], onAddGrinder, onDeclineGrinder });
    const card = screen.getByTestId(TID.grinderOffer);
    await userEvent.click(within(card).getByTestId(TID.grinderOfferAdd));
    expect(onAddGrinder).toHaveBeenCalledWith('t-grinder');
    await userEvent.click(within(card).getByTestId(TID.grinderOfferDecline));
    expect(onDeclineGrinder).toHaveBeenCalledWith('t-grinder');
  });

  it("shows On Visualizer on a shot's card once it has the link (6.4)", () => {
    const url = 'https://visualizer.coffee/shots/viz-1';
    renderSurface({ messages: [{ ...shotMessage('m-shot', 'shot-1'), parts: [{ kind: 'shot', shotId: 'shot-1', summary: sampleSummary(), visualizerUrl: url }] }] });
    expect(within(screen.getByTestId(TID.shotCard)).getByTestId(TID.visualizerLink)).toHaveAttribute('href', url);
  });

  it('offers no Undo on an applied card: the coach brings an earlier version back (D300)', () => {
    renderSurface({ messages: conversation('applied') });
    const card = screen.getByTestId(TID.diffCard);
    expect(card).toHaveAttribute('data-status', 'applied');
    expect(within(card).queryByRole('button', { name: /undo/i })).toBeNull();
  });

  it('never turns model text into HTML', () => {
    renderSurface({
      messages: [textMessage('a', 'assistant', '<img src=x onerror="alert(1)"> **Grind finer** [site](https://example.com)')],
    });
    expect(document.querySelector('img')).toBeNull();
    expect(document.querySelector('a[href]')).toBeNull();
    expect(screen.getByText('Grind finer').tagName).toBe('STRONG');
    expect(screen.getByText(/<img src=x onerror="alert\(1\)">/)).toBeInTheDocument();
  });

  it('reports a verdict with the shot id, and blocks it while busy (D126)', async () => {
    const { handlers, rerender } = renderSurface({ messages: conversation('options') });
    const card = screen.getByTestId(TID.shotCard);
    await userEvent.click(within(card).getByRole('radio', { name: 'Better' }));
    expect(handlers.onRateShot).toHaveBeenCalledWith('shot-1', 'better');
    rerender({ messages: conversation('options'), busy: true });
    expect(within(screen.getByTestId(TID.shotCard)).getByRole('radio', { name: 'Better' })).toBeDisabled();
  });

  it('reports a TDS saved on a card with the shot id, and offers no Add without a handler (D162)', async () => {
    const onShotTds = vi.fn();
    const { rerender } = renderSurface({ messages: conversation('options'), onShotTds });
    const card = screen.getByTestId(TID.shotCard);
    await userEvent.click(within(card).getByRole('button', { name: 'Add TDS' }));
    await userEvent.type(within(card).getByRole('textbox', { name: 'TDS' }), '9.25{Enter}');
    expect(onShotTds).toHaveBeenCalledWith('shot-1', 9.25);
    rerender({ messages: conversation('options'), onShotTds: undefined });
    expect(within(screen.getByTestId(TID.shotCard)).queryByRole('button', { name: 'Add TDS' })).toBeNull();
  });

  // x-chat's messages keep a roving focus: an Escape from inside one moves the focus to the whole message.
  describe("a card's TDS field keeps its keys inside x-chat's message (D164)", () => {
    const article = (card: HTMLElement) => card.closest<HTMLElement>('[role="article"]')!;

    it('closes on Escape and gives the focus back to the TDS cell, from the field or its buttons, when a keyboard opened it', async () => {
      const user = userEvent.setup();
      const onShotTds = vi.fn();
      renderSurface({ messages: conversation('options'), onShotTds });
      const card = screen.getByTestId(TID.shotCard);
      const cell = within(card).getByTestId(TID.tdsCell);
      cell.focus();
      await user.keyboard('{Enter}');
      expect(within(card).getByTestId(TID.tdsInput)).toHaveFocus();
      await user.keyboard('9.3{Escape}');
      expect(within(card).queryByTestId(TID.tdsInput)).toBeNull();
      expect(cell).toHaveFocus();
      expect(article(card)).not.toHaveFocus();

      // From Save, a Tab away from the field.
      await user.keyboard('{Enter}');
      await user.tab();
      expect(within(card).getByTestId(TID.tdsSave)).toHaveFocus();
      await user.keyboard('{Escape}');
      expect(within(card).queryByTestId(TID.tdsInput)).toBeNull();
      expect(cell).toHaveFocus();
      expect(onShotTds).not.toHaveBeenCalled();
    });

    it('saves on Enter and gives the focus back to the TDS cell', async () => {
      const user = userEvent.setup();
      const onShotTds = vi.fn();
      renderSurface({ messages: conversation('options'), onShotTds });
      const card = screen.getByTestId(TID.shotCard);
      within(card).getByTestId(TID.tdsCell).focus();
      await user.keyboard('{Enter}');
      await user.keyboard('9.3{Enter}');
      expect(onShotTds).toHaveBeenCalledWith('shot-1', 9.3);
      expect(within(screen.getByTestId(TID.shotCard)).getByTestId(TID.tdsCell)).toHaveFocus();
    });

    it('opened by a tap, closes on Escape with the focus on nothing: no focus ring lands on the cell or the message', async () => {
      const user = userEvent.setup();
      renderSurface({ messages: conversation('options'), onShotTds: vi.fn() });
      const card = screen.getByTestId(TID.shotCard);
      await user.click(within(card).getByTestId(TID.tdsCell));
      expect(within(card).getByTestId(TID.tdsInput)).toHaveFocus();
      await user.keyboard('{Escape}');
      expect(within(card).queryByTestId(TID.tdsInput)).toBeNull();
      expect(document.body).toHaveFocus();
    });
  });

  it('shows the verdict a shot was given, under the question naming what it was compared with', () => {
    renderSurface({ messages: conversation('rated') });
    expect(screen.getByRole('radiogroup', { name: 'Compared with your last shot of Brazil Santos?' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Better' })).toHaveAttribute('aria-checked', 'true');
  });

  it('says the stars of a shot rated before shots were compared', () => {
    renderSurface({ messages: conversation('starred') });
    expect(within(screen.getByTestId(TID.shotCard)).getByText('You rated it 4 of 5 stars.')).toBeInTheDocument();
    expect(screen.queryByTestId(TID.shotRating)).toBeNull();
  });

  it('shows Graph only on the card matching graphShotId, and opens it from there', async () => {
    const onOpenGraph = vi.fn();
    renderSurface({
      messages: [shotMessage('m1', 'shot-1'), shotMessage('m2', 'shot-2')],
      graphShotId: 'shot-2',
      onOpenGraph,
    });
    const cards = screen.getAllByTestId(TID.shotCard);
    expect(cards).toHaveLength(2);
    expect(within(cards[0]!).queryByTestId(TID.openShotGraph)).toBeNull();
    await userEvent.click(within(cards[1]!).getByTestId(TID.openShotGraph));
    expect(onOpenGraph).toHaveBeenCalledTimes(1);
  });

  it('shows no Graph button when no shot matches graphShotId, or no onOpenGraph was given', () => {
    const { rerender } = renderSurface({ messages: [shotMessage('m1', 'shot-1')], graphShotId: 'shot-2', onOpenGraph: vi.fn() });
    expect(screen.queryByTestId(TID.openShotGraph)).toBeNull();
    rerender({ graphShotId: 'shot-1', onOpenGraph: undefined });
    expect(screen.queryByTestId(TID.openShotGraph)).toBeNull();
  });

  it('shows progress notices with their bar, and no thinking row beside them', () => {
    const messages = [...conversation('templates'), progressMessage('p', 'Loading Kiambu AA v1 on the machine…', null, null)];
    renderSurface({ messages, busy: true });
    expect(screen.getByRole('progressbar', { name: 'Loading Kiambu AA v1 on the machine…' })).toBeInTheDocument();
    expect(screen.queryByText('Thinking…')).toBeNull();
  });

  it('shows a thinking row while busy until text starts streaming', () => {
    const base = [textMessage('a', 'user', 'Kenya, washed')];
    const { rerender } = renderSurface({ messages: base, busy: true });
    expect(screen.getByText('Thinking…')).toBeInTheDocument();
    rerender({ messages: [...base, textMessage('b', 'assistant', 'Lovely', true)], busy: true });
    expect(screen.queryByText('Thinking…')).toBeNull();
    expect(screen.getByText('Lovely')).toBeInTheDocument();
    rerender({ messages: [...base, textMessage('b', 'assistant', 'Lovely')], busy: false });
    expect(screen.queryByText('Thinking…')).toBeNull();
  });

  it('shows no thinking row while a change card applies: the card has its own bar', () => {
    renderSurface({ messages: conversation('applying'), busy: true });
    expect(screen.getByText('Loading Kiambu AA v2 onto the machine…')).toBeInTheDocument();
    expect(screen.queryByText('Thinking…')).toBeNull();
  });

  it('never shows the marker of bold that is still streaming, and shows the text bold once it closes', () => {
    const base = [textMessage('a', 'user', 'Sour / sharp')];
    const { rerender } = renderSurface({ messages: [...base, textMessage('b', 'assistant', 'That usually means **under-extr', true)], busy: true });
    expect(screen.getByTestId(TID.chat)).toHaveTextContent('That usually means under-extr');
    expect(screen.getByTestId(TID.chat).textContent).not.toContain('*');

    rerender({ messages: [...base, textMessage('b', 'assistant', 'That usually means **under-extraction**.')], busy: false });
    expect(screen.getByText('under-extraction').tagName).toBe('STRONG');
    expect(screen.getByTestId(TID.chat).textContent).not.toContain('*');
  });

  it('shows finished text exactly as the coach wrote it, an unclosed marker included', () => {
    renderSurface({ messages: [textMessage('a', 'assistant', 'Keep the **ratio')] });
    expect(screen.getByText('Keep the **ratio')).toBeInTheDocument();
  });

  it('spaces paragraphs and lists apart, and keeps a single line break inside its paragraph', () => {
    renderSurface({ messages: [textMessage('a', 'assistant', 'It ran fast.\nAnd sour.\n\nGrind finer next.\n- same dose')] });
    const first = screen.getByText(/It ran fast\./);
    expect(first.tagName).toBe('P');
    expect(first.querySelectorAll('br')).toHaveLength(1);
    expect(getComputedStyle(first).marginTop).toBe('0px');
    const second = screen.getByText('Grind finer next.');
    expect(second.tagName).toBe('P');
    expect(getComputedStyle(second).marginTop).toBe('12px');
    const list = screen.getByText('same dose').closest('ul')!;
    expect(getComputedStyle(list).marginTop).toBe('12px');
    expect(getComputedStyle(list).marginBottom).toBe('0px');
  });

  it('tells each card why it was set aside', () => {
    const setAside = (stage: 'templates' | 'options', reason: 'shot' | 'undo') =>
      conversation(stage).map((m) => ({
        ...m,
        parts: m.parts.map((p) => (p.kind === stage ? { ...p, expired: true, setAsideReason: reason } : p)),
      }));
    const { rerender } = renderSurface({ messages: setAside('options', 'shot') });
    expect(screen.getByText('Set aside: a new shot came in.')).toBeInTheDocument();
    rerender({ messages: setAside('templates', 'undo') });
    expect(screen.getByText('Set aside when you tapped Undo. Ask the coach to suggest again.')).toBeInTheDocument();
  });
});

describe('ChatSurface: the stats card and the Stats prompt', () => {
  it('shows the stats card once, after the newest message', () => {
    renderSurface({ messages: conversation('options'), statsCard: true });
    expect(screen.getAllByTestId(TID.statsCard)).toHaveLength(1);
    expect(within(lastRow()).getByTestId(TID.statsCard)).toBeInTheDocument();
    const all = rows();
    expect(within(all[all.length - 2]!).getByTestId(TID.optionChip('Sour / sharp'))).toBeInTheDocument();
  });

  it('shows no stats card unless it is asked for', () => {
    renderSurface({ messages: conversation('options') });
    expect(screen.queryByTestId(TID.statsCard)).toBeNull();
  });

  it('keeps the thinking row last while busy', () => {
    renderSurface({ messages: [textMessage('a', 'user', 'Kenya, washed')], busy: true, statsCard: true });
    const all = rows();
    expect(all).toHaveLength(3);
    expect(within(all[1]!).getByTestId(TID.statsCard)).toBeInTheDocument();
    expect(all[2]).toHaveTextContent('Thinking…');
  });

  it('never puts an author label of its own over the card', () => {
    // "Coach" over the machine's numbers would read as advice: the card joins whatever it follows.
    const { rerender } = renderSurface({ messages: [textMessage('a', 'user', 'Kenya, washed')], statsCard: true });
    expect(screen.getByText('You')).toBeInTheDocument();
    expect(screen.queryByText('Coach')).toBeNull();
    rerender({ messages: [noticeMessage('n', 'Loaded Kiambu AA v4 on the machine.')], statsCard: true });
    expect(screen.getByText('CafAI')).toBeInTheDocument();
    expect(screen.queryByText('Coach')).toBeNull();
    // A thinking row after it is the coach's, and says so.
    rerender({ messages: [textMessage('a', 'user', 'Kenya, washed')], statsCard: true, busy: true });
    expect(screen.getAllByText('Coach')).toHaveLength(1);
  });

  it('leaves Graph on the newest real cards', () => {
    renderSurface({
      messages: conversation('applied'),
      statsCard: true,
      graphShotId: 'shot-1',
      onOpenGraph: vi.fn(),
    });
    expect(within(screen.getByTestId(TID.shotCard)).getByTestId(TID.openShotGraph)).toBeInTheDocument();
  });

  it('puts the Stats prompt between the thread and the composer, in an empty chat and mid-conversation', () => {
    const { rerender } = renderSurface({ messages: [], onStats: vi.fn() });
    const thread = screen.getByRole('log', { name: 'Conversation with the coach' });
    const check = () => {
      const prompt = screen.getByTestId(TID.statsPrompt);
      expect(prompt).toHaveTextContent('Stats');
      expect(prompt).toHaveAttribute('role', 'button');
      expect(thread.contains(prompt)).toBe(false);
      expect(thread.compareDocumentPosition(prompt) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(prompt.compareDocumentPosition(screen.getByTestId(TID.composerInput)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    };
    check();
    rerender({ messages: conversation('options'), onStats: vi.fn() });
    check();
    expect(screen.getAllByTestId(TID.statsPrompt)).toHaveLength(1);
  });

  it('shows no Stats prompt without a handler for it', () => {
    renderSurface({ messages: conversation('options') });
    expect(screen.queryByTestId(TID.statsPrompt)).toBeNull();
  });

  it('asks for the card from the prompt: no message, and the draft stays', async () => {
    const onStats = vi.fn();
    const { handlers } = renderSurface({ messages: conversation('options'), onStats });
    await userEvent.type(screen.getByTestId(TID.composerInput), 'Half a thought');
    await userEvent.click(screen.getByTestId(TID.statsPrompt));
    expect(onStats).toHaveBeenCalledTimes(1);
    expect(handlers.onSend).not.toHaveBeenCalled();
    expect(screen.getByTestId(TID.composerInput)).toHaveValue('Half a thought');
  });

  it('asks for the card even while the coach works', async () => {
    const onStats = vi.fn();
    renderSurface({ messages: [textMessage('a', 'user', 'Kenya, washed')], busy: true, onStats });
    await userEvent.click(screen.getByTestId(TID.statsPrompt));
    expect(onStats).toHaveBeenCalledTimes(1);
  });

  describe('taste words and Need help? (D127)', () => {
    it('sit beside Stats, between the thread and the composer, only while the taste question is open', () => {
      const { rerender } = renderSurface({ messages: conversation('options'), onStats: vi.fn() });
      const thread = screen.getByRole('log', { name: 'Conversation with the coach' });
      const prompt = screen.getByTestId(TID.tastePrompt);
      expect(thread.contains(prompt)).toBe(false);
      expect(screen.getByTestId(TID.statsPrompt).compareDocumentPosition(prompt) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(prompt.compareDocumentPosition(screen.getByTestId(TID.tasteHelp)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(screen.getByTestId(TID.tasteHelp).compareDocumentPosition(screen.getByTestId(TID.composerInput)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

      // Answered: gone, and Stats stays.
      rerender({ messages: conversation('diff'), onStats: vi.fn() });
      expect(screen.queryByTestId(TID.tastePrompt)).toBeNull();
      expect(screen.queryByTestId(TID.tasteHelp)).toBeNull();
      expect(screen.getByTestId(TID.statsPrompt)).toBeInTheDocument();
      // Another question: not about the taste.
      rerender({ messages: conversation('options-multi'), onStats: vi.fn() });
      expect(screen.queryByTestId(TID.tastePrompt)).toBeNull();
    });

    it('show without a Stats prompt too', () => {
      renderSurface({ messages: conversation('options') });
      expect(screen.queryByTestId(TID.statsPrompt)).toBeNull();
      expect(screen.getByTestId(TID.tastePrompt)).toBeInTheDocument();
    });

    it('put a tapped word into the composer and send nothing until Send', async () => {
      const { handlers } = renderSurface({ messages: conversation('options'), onStats: vi.fn() });
      const composer = screen.getByTestId(TID.composerInput);
      await userEvent.click(screen.getByTestId(TID.tastePrompt));
      await userEvent.click(screen.getByTestId(TID.tasteWord('sharp')));
      await userEvent.click(screen.getByTestId(TID.tasteGroup('body')));
      await userEvent.click(screen.getByTestId(TID.tasteWord('thin')));
      expect(composer).toHaveValue('sharp, thin');
      // The words only fill the draft: no message, no answer to the question.
      expect(handlers.onSend).not.toHaveBeenCalled();
      expect(handlers.onAnswerOptions).not.toHaveBeenCalled();
      // A tap leaves the keyboard down on a phone: the composer does not take the focus.
      expect(composer).not.toHaveFocus();

      await userEvent.click(screen.getByTestId(TID.composerSend));
      expect(handlers.onSend).toHaveBeenCalledWith('sharp, thin');
    });

    it('add to what the barista already typed, and keep it', async () => {
      renderSurface({ messages: conversation('options') });
      const composer = screen.getByTestId(TID.composerInput);
      await userEvent.type(composer, 'Quite bright');
      await userEvent.click(screen.getByTestId(TID.tastePrompt));
      await userEvent.click(screen.getByTestId(TID.tasteGroup('finish')));
      await userEvent.click(screen.getByTestId(TID.tasteWord('lingering')));
      expect(composer).toHaveValue('Quite bright, lingering finish');
      await userEvent.click(screen.getByTestId(TID.tasteWord('lingering')));
      expect(composer).toHaveValue('Quite bright');
    });

    it('open how to taste from Need help?, and the draft stays', async () => {
      renderSurface({ messages: conversation('options') });
      await userEvent.type(screen.getByTestId(TID.composerInput), 'Half a thought');
      await userEvent.click(screen.getByTestId(TID.tasteHelp));
      expect(screen.getByRole('dialog', { name: 'How to taste' })).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Got it' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(screen.getByTestId(TID.composerInput)).toHaveValue('Half a thought');
    });
  });

  it('brings the card into view from Stats, even after the reader scrolled up', async () => {
    const messages = conversation('options');
    const { rerender } = renderSurface({ messages, onStats: vi.fn() });
    const scroller = screen.getByTestId(TID.chat).querySelector<HTMLElement>('.MuiChatMessageList-scroller')!;
    // jsdom lays nothing out: a 300 px view over 1000 px of thread.
    Object.defineProperty(scroller, 'scrollHeight', { configurable: true, get: () => 1000 });
    Object.defineProperty(scroller, 'clientHeight', { configurable: true, get: () => 300 });
    Object.defineProperty(scroller, 'scrollTop', { configurable: true, writable: true, value: 700 });
    fireEvent.scroll(scroller);
    scroller.scrollTop = 100;
    fireEvent.scroll(scroller);

    await userEvent.click(screen.getByTestId(TID.statsPrompt));
    rerender({ messages, onStats: vi.fn(), statsCard: true });
    expect(scroller.scrollTop).toBe(700);
  });
});

describe('ChatSurface: back to the latest message (D297)', () => {
  /** jsdom lays nothing out: a 300 px view over 1000 px of thread, scrolled to `top`. */
  function scrolledTo(top: number): HTMLElement {
    const scroller = screen.getByTestId(TID.chat).querySelector<HTMLElement>('.MuiChatMessageList-scroller')!;
    Object.defineProperty(scroller, 'scrollHeight', { configurable: true, get: () => 1000 });
    Object.defineProperty(scroller, 'clientHeight', { configurable: true, get: () => 300 });
    // From the end, as a reader scrolls up.
    Object.defineProperty(scroller, 'scrollTop', { configurable: true, writable: true, value: 700 });
    fireEvent.scroll(scroller);
    scroller.scrollTop = top;
    scroller.scrollTo = ((options: ScrollToOptions) => {
      scroller.scrollTop = Math.min(700, options.top ?? 0);
      fireEvent.scroll(scroller);
    }) as typeof scroller.scrollTo;
    fireEvent.scroll(scroller);
    return scroller;
  }

  it('is in the prompt row, never over the thread, in a place kept for it whether it shows or not', () => {
    const messages = conversation('options');
    renderSurface({ messages, onStats: vi.fn() });
    const thread = screen.getByRole('log', { name: 'Conversation with the coach' });
    const slot = screen.getByTestId(TID.latestCueSlot);
    expect(slot.parentElement).toBe(screen.getByTestId(TID.statsPrompt).parentElement);
    expect(screen.queryByTestId(TID.latestCue)).toBeNull();

    scrolledTo(100);
    const cue = screen.getByTestId(TID.latestCue);
    expect(slot).toContainElement(cue);
    expect(thread.contains(cue)).toBe(false);
    expect(cue).toHaveAccessibleName('Go to the latest message');
    expect(cue).toHaveTextContent('Latest');
    // x-chat's own arrow, which lay over the thread, is gone.
    expect(document.querySelector('.MuiChatScrollToBottomAffordance-root')).toBeNull();
  });

  it('counts what arrived below the view, and goes there when tapped', async () => {
    const messages = conversation('options');
    const { rerender } = renderSurface({ messages, onStats: vi.fn() });
    const scroller = scrolledTo(100);
    rerender({ messages: [...messages, textMessage('new-1', 'assistant', 'One more thing.')], onStats: vi.fn() });
    const cue = screen.getByTestId(TID.latestCue);
    expect(cue).toHaveTextContent('1 new');
    expect(cue).toHaveAccessibleName('Go to the latest message, 1 new');

    await userEvent.click(cue);
    expect(scroller.scrollTop).toBe(700);
    expect(screen.queryByTestId(TID.latestCue)).toBeNull();
  });

  it('is there without a Stats prompt too', () => {
    renderSurface({ messages: conversation('options') });
    scrolledTo(100);
    expect(screen.getByTestId(TID.latestCue)).toBeInTheDocument();
  });
});

describe('ChatSurface: a long wait for the coach (D281, D282)', () => {
  /** The row's clock: its counter's ticks and the time; x-chat's own timers run as ever. Set before the row mounts. */
  const fakeClock = () => vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
  const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
  const asked = [textMessage('a', 'user', 'Kenya, washed')];
  const NOTE = 'Claude is busy right now. Trying again (3 of 10).';
  /** The row's first line: the spinner and the words, a status of its own. */
  const firstLine = () => within(lastRow()).getAllByRole('status')[0]!;
  const note = () => screen.getByTestId(TID.thinkingNote);

  afterEach(() => {
    vi.useRealTimers();
  });

  it('says Thinking… with the seconds from 3 s, what it waits on from 10 s, and from 45 s that it takes longer, with Stop', () => {
    fakeClock();
    const onStopReply = vi.fn();
    renderSurface({ messages: asked, busy: true, waitNote: NOTE, onStopReply });
    expect(firstLine()).toHaveTextContent(/^Thinking…$/);
    expect(note()).toBeEmptyDOMElement();
    expect(screen.queryByTestId(TID.stopReply)).toBeNull();

    wait(2999);
    expect(firstLine()).toHaveTextContent(/^Thinking…$/);
    wait(1);
    expect(firstLine()).toHaveTextContent(/^Thinking… 3 s$/);

    wait((THINKING_NOTE_AFTER_S - 3) * 1000 - 1);
    expect(firstLine()).toHaveTextContent(/^Thinking… 9 s$/);
    expect(note()).toBeEmptyDOMElement();
    wait(1);
    expect(firstLine()).toHaveTextContent(/^Thinking… 10 s$/);
    expect(note()).toHaveTextContent(NOTE);
    // The note is a status of its own, under the words: the counter's every second never reads it out again.
    expect(note()).toHaveAttribute('role', 'status');
    expect(firstLine()).not.toContainElement(note());
    expect(screen.queryByTestId(TID.stopReply)).toBeNull();

    wait((THINKING_SLOW_AFTER_S - THINKING_NOTE_AFTER_S) * 1000 - 1);
    expect(firstLine()).toHaveTextContent(/^Thinking… 44 s$/);
    expect(screen.queryByTestId(TID.stopReply)).toBeNull();
    wait(1);
    expect(firstLine()).toHaveTextContent(/^Taking longer than usual… 45 s$/);
    expect(note()).toHaveTextContent(NOTE);
    wait(7000);
    expect(firstLine()).toHaveTextContent(/^Taking longer than usual… 52 s$/);
    expect(screen.queryByText(/Thinking/)).toBeNull();

    const stop = screen.getByRole('button', { name: 'Stop waiting for the coach' });
    expect(stop).toBe(screen.getByTestId(TID.stopReply));
    expect(stop).toHaveTextContent(/^Stop$/);
    // A quiet text button, outside the status, so the counter never reads it out.
    expect(stop).toHaveClass('MuiButton-text');
    expect(firstLine()).not.toContainElement(stop);
    fireEvent.click(stop);
    expect(onStopReply).toHaveBeenCalledTimes(1);
  });

  it('follows the note as it changes, and leaves the line empty while nothing is known', () => {
    fakeClock();
    const { rerender } = renderSurface({ messages: asked, busy: true, waitNote: 'Waiting for Claude on your computer.' });
    wait(THINKING_NOTE_AFTER_S * 1000);
    expect(note()).toHaveTextContent(/^Waiting for Claude on your computer\.$/);
    rerender({ waitNote: 'Claude Code is starting on your computer.' });
    expect(note()).toHaveTextContent(/^Claude Code is starting on your computer\.$/);
    rerender({ waitNote: null });
    expect(note()).toBeEmptyDOMElement();
    rerender({ waitNote: undefined });
    expect(note()).toBeEmptyDOMElement();
    expect(firstLine()).toHaveTextContent(/^Thinking… 10 s$/);
  });

  it('offers no Stop without a way to stop', () => {
    fakeClock();
    renderSurface({ messages: asked, busy: true, waitNote: NOTE });
    wait(THINKING_SLOW_AFTER_S * 1000);
    expect(firstLine()).toHaveTextContent(/^Taking longer than usual… 45 s$/);
    expect(screen.queryByTestId(TID.stopReply)).toBeNull();
    expect(screen.queryByRole('button', { name: /Stop/ })).toBeNull();
  });

  it('counts afresh for the next reply: no note, no Stop, Thinking… again', () => {
    fakeClock();
    const onStopReply = vi.fn();
    const { rerender } = renderSurface({ messages: asked, busy: true, waitNote: NOTE, onStopReply });
    wait(50_000);
    expect(screen.getByTestId(TID.stopReply)).toBeInTheDocument();
    // The reply came; then the barista asks again.
    const replied = [...asked, textMessage('b', 'assistant', 'Grind finer.')];
    rerender({ messages: replied, busy: false, waitNote: null });
    expect(screen.queryByTestId(TID.thinkingNote)).toBeNull();
    rerender({ messages: [...replied, textMessage('c', 'user', 'Why finer?')], busy: true, waitNote: 'Waiting for Claude on your computer.' });
    expect(firstLine()).toHaveTextContent(/^Thinking…$/);
    expect(note()).toBeEmptyDOMElement();
    expect(screen.queryByTestId(TID.stopReply)).toBeNull();
  });
});

describe('toChatMessages', () => {
  it('maps text to text parts and everything else to data parts', () => {
    const [first, second] = toChatMessages(
      [textMessage('a', 'assistant', 'Hi', true), ...conversation('templates').slice(2, 3)],
      false,
    );
    expect(first).toMatchObject({ id: 'a', role: 'assistant', status: 'streaming', parts: [{ type: 'text', text: 'Hi', state: 'streaming' }] });
    expect(second?.parts.map((p) => p.type)).toEqual(['text', 'data-cafai-templates']);
  });

  it('reuses the mapped object of an unchanged message', () => {
    const messages = conversation('diff');
    const a = toChatMessages(messages, false);
    const b = toChatMessages([...messages], false);
    expect(b[0]).toBe(a[0]);
  });

  it('appends a thinking row only while busy and nothing streams', () => {
    const idle = [textMessage('a', 'user', 'Hi')];
    expect(toChatMessages(idle, true).map((m) => m.id)).toEqual(['a', 'cafai-thinking']);
    expect(toChatMessages(idle, false).map((m) => m.id)).toEqual(['a']);
    expect(toChatMessages([...idle, textMessage('b', 'assistant', 'Hel', true)], true).map((m) => m.id)).toEqual(['a', 'b']);
  });

  it('leaves the thinking row out while a progress notice says what CafAI is doing', () => {
    const searching = [textMessage('a', 'user', 'Hi'), progressMessage('p', 'Looking for that shot in Decaid…', 1 / 6, 'Try 2 of 6')];
    expect(toChatMessages(searching, true).map((m) => m.id)).toEqual(['a', 'p']);
  });

  it('leaves the thinking row out while a grinder card is being added: the card says Adding… (D125)', () => {
    const grinder = { model: 'Mazzer Philos', burrs: null, settingType: null, smallStep: null, bigStep: null, values: null };
    const offer = (status: 'adding' | 'added'): CoachUiMessage => ({
      id: 'g',
      role: 'assistant',
      parts: [{ kind: 'grinderOffer', requestId: 't-grinder', grinder, status, error: null }],
      createdAt: '2026-10-03T08:00:00.000Z',
    });
    expect(toChatMessages([textMessage('a', 'user', 'Hi'), offer('adding')], true).map((m) => m.id)).toEqual(['a', 'g']);
    // Added, the coach takes its turn: thinking again.
    expect(toChatMessages([textMessage('a', 'user', 'Hi'), offer('added')], true).map((m) => m.id)).toEqual(['a', 'g', 'cafai-thinking']);
  });

  it('puts the stats card after the messages and before the thinking row', () => {
    const idle = [textMessage('a', 'user', 'Hi')];
    expect(toChatMessages(idle, false, true).map((m) => m.id)).toEqual(['a', 'cafai-stats']);
    expect(toChatMessages(idle, true, true).map((m) => m.id)).toEqual(['a', 'cafai-stats', 'cafai-thinking']);
    expect(toChatMessages([], false, true)).toEqual([
      { id: 'cafai-stats', role: 'system', status: 'sent', parts: [{ type: 'data-cafai-stats', data: null }] },
    ]);
  });

  it('reads what the coach is doing from the real messages, not the card', () => {
    // Streaming text or a progress notice before the card still holds the thinking row back.
    const streaming = [textMessage('a', 'user', 'Hi'), textMessage('b', 'assistant', 'Hel', true)];
    expect(toChatMessages(streaming, true, true).map((m) => m.id)).toEqual(['a', 'b', 'cafai-stats']);
    const searching = [textMessage('a', 'user', 'Hi'), progressMessage('p', 'Looking for that shot in Decaid…', null, null)];
    expect(toChatMessages(searching, true, true).map((m) => m.id)).toEqual(['a', 'p', 'cafai-stats']);
  });
});

