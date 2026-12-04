// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent } from '@testing-library/react';
import { holdFocusPlace } from './focusFallback.ts';

beforeEach(() => {
  document.body.innerHTML = '<div id="row" tabindex="-1"></div><div id="box"><button id="go">Go</button><button id="other">Other</button></div>';
  fireEvent.pointerDown(document.body);
});
afterEach(() => {
  document.body.innerHTML = '';
});

const byId = (id: string) => document.getElementById(id)!;
const row = () => byId('row');
const go = () => byId('go') as HTMLButtonElement;
/** MutationObserver's records arrive in a microtask. */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

function focusFromKeyboard(element: HTMLElement) {
  fireEvent.keyDown(document.body, { key: 'Tab' });
  element.focus();
  holdFocusPlace(element, row);
}

describe('holdFocusPlace', () => {
  it('hands the focus on when the control a key is on goes', async () => {
    focusFromKeyboard(go());
    go().remove();
    await settle();
    expect(document.activeElement).toBe(row());
  });

  it('hands the focus on when it is disabled under the key, before the browser drops it', async () => {
    focusFromKeyboard(go());
    go().disabled = true;
    await settle();
    expect(document.activeElement).toBe(row());
  });

  it('moves nothing after a tap', async () => {
    go().focus();
    holdFocusPlace(go(), row);
    go().remove();
    await settle();
    expect(document.activeElement).not.toBe(row());
  });

  it('moves nothing once the focus has gone elsewhere', async () => {
    focusFromKeyboard(go());
    byId('other').focus();
    go().remove();
    await settle();
    expect(document.activeElement).toBe(byId('other'));
  });

  it('lets go when the focus leaves for nothing, so a later change moves nothing', async () => {
    focusFromKeyboard(go());
    go().blur();
    await settle();
    go().disabled = true;
    await settle();
    expect(document.activeElement).toBe(document.body);
  });
});
