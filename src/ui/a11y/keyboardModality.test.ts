// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent } from '@testing-library/react';
import { isFocusLost, isKeyboardSession } from './keyboardModality.ts';

beforeEach(() => {
  document.body.innerHTML = '<button>Go</button><textarea></textarea><input type="checkbox">';
  fireEvent.pointerDown(document.body);
});
afterEach(() => {
  document.body.innerHTML = '';
});

const button = () => document.querySelector('button')!;
const field = () => document.querySelector('textarea')!;

describe('isKeyboardSession', () => {
  it('is true from a key until a press', () => {
    expect(isKeyboardSession()).toBe(false);
    fireEvent.keyDown(button(), { key: 'Enter' });
    expect(isKeyboardSession()).toBe(true);
    fireEvent.pointerDown(button());
    expect(isKeyboardSession()).toBe(false);
    fireEvent.keyDown(document.body, { key: 'ArrowDown' });
    expect(isKeyboardSession()).toBe(true);
    fireEvent.touchStart(button());
    expect(isKeyboardSession()).toBe(false);
  });

  it('takes typing for nothing: an on-screen keyboard sends keys too', () => {
    fireEvent.keyDown(field(), { key: 'a' });
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(isKeyboardSession()).toBe(false);
    // Tab leaves a field, which only a keyboard does.
    fireEvent.keyDown(field(), { key: 'Tab' });
    expect(isKeyboardSession()).toBe(true);
    fireEvent.keyDown(field(), { key: 'a' });
    expect(isKeyboardSession()).toBe(true);
  });

  it('a checkbox is not typing', () => {
    fireEvent.keyDown(document.querySelector('input')!, { key: ' ' });
    expect(isKeyboardSession()).toBe(true);
  });

  it('a modifier by itself says nothing', () => {
    for (const key of ['Shift', 'Control', 'Alt', 'Meta', 'Unidentified']) fireEvent.keyDown(document.body, { key });
    expect(isKeyboardSession()).toBe(false);
  });
});

describe('isFocusLost', () => {
  it('is true on the body, a disabled control and a hidden one, and false on a live one', () => {
    expect(isFocusLost()).toBe(true);
    button().focus();
    expect(isFocusLost()).toBe(false);
    button().disabled = true;
    expect(isFocusLost()).toBe(true);
    button().disabled = false;
    button().style.visibility = 'hidden';
    expect(isFocusLost()).toBe(true);
    field().focus();
    expect(isFocusLost()).toBe(false);
  });
});
