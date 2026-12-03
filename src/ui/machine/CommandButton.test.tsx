// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { CommandButton } from './CommandButton.tsx';

afterEach(cleanup);

function renderButton(held: boolean, onClick = vi.fn()) {
  const view = render(
    <CommandButton actionName="espresso" busy={false} pending={false} held={held} onClick={onClick}>
      Espresso
    </CommandButton>,
  );
  const rerender = (nextHeld: boolean) =>
    view.rerender(
      <CommandButton actionName="espresso" busy={false} pending={false} held={nextHeld} onClick={onClick}>
        Espresso
      </CommandButton>,
    );
  return { button: screen.getByRole('button', { name: 'Espresso' }), onClick, rerender };
}

describe('a softly held command button (D313)', () => {
  it('does nothing while held, and works once the hold is over', () => {
    const { button, onClick, rerender } = renderButton(true);
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
    rerender(false);
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('a press that went down during the hold does nothing when it ends after it: Space, or a pointer', () => {
    const { button, onClick, rerender } = renderButton(true);
    fireEvent.keyDown(button, { key: ' ' });
    rerender(false);
    fireEvent.keyUp(button, { key: ' ' });
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();

    rerender(true);
    fireEvent.pointerDown(button);
    rerender(false);
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();

    // The next press, wholly after the hold, works.
    fireEvent.pointerDown(button);
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
