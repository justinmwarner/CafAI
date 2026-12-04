import { describe, expect, it } from 'vitest';
import { layoutFor, layoutMode, phoneNav, topBarFit } from './layout.ts';

describe('topBarFit', () => {
  const fit = (width: number, height: number) => topBarFit(layoutFor(width, height));

  it("keeps the machine row's words wherever they fit, and the state beside it, on a tablet and a phone on its side", () => {
    expect(fit(1920, 1200)).toEqual({ navWords: true, rowWords: true, brandWord: true, exitWords: true, stateBelow: false, tight: false });
    expect(fit(1180, 820)).toEqual({ navWords: true, rowWords: true, brandWord: true, exitWords: true, stateBelow: false, tight: false });
    expect(fit(1140, 712)).toEqual({ navWords: true, rowWords: true, brandWord: true, exitWords: true, stateBelow: false, tight: false });
    // Decent's smallest tablet: the places give their labels to the state.
    expect(fit(962, 602)).toEqual({ navWords: false, rowWords: true, brandWord: true, exitWords: true, stateBelow: false, tight: false });
    // An iPad upright.
    expect(fit(820, 1180)).toEqual({ navWords: false, rowWords: false, brandWord: false, exitWords: false, stateBelow: false, tight: false });
    expect(fit(844, 390)).toEqual({ navWords: false, rowWords: true, brandWord: true, exitWords: false, stateBelow: false, tight: false });
    expect(fit(568, 320).rowWords).toBe(false);
  });

  it('gives an upright phone icons and a line of its own for the state', () => {
    expect(fit(390, 844)).toEqual({ navWords: false, rowWords: false, brandWord: true, exitWords: false, stateBelow: true, tight: false });
    expect(fit(360, 780).stateBelow).toBe(true);
    expect(fit(600, 960).rowWords).toBe(true);
  });

  it("closes up an upright phone's bar under 360 px, and only there", () => {
    expect(fit(320, 640).tight).toBe(true);
    expect(fit(359, 740).tight).toBe(true);
    expect(fit(360, 780).tight).toBe(false);
    // On its side the rail's bar has room.
    expect(fit(640, 320).tight).toBe(false);
  });
});

describe('layoutMode', () => {
  it('is a tablet at 800 x 500 and up, a phone below', () => {
    for (const [w, h] of [[962, 602], [1007, 602], [1140, 712], [1280, 800], [1920, 1200], [1024, 768], [820, 1180]] as const) {
      expect(layoutMode(w, h)).toBe('tablet');
    }
    for (const [w, h] of [[390, 844], [844, 390], [744, 1133], [799, 600], [1000, 499]] as const) {
      expect(layoutMode(w, h)).toBe('phone');
    }
  });
});

describe('phoneNav', () => {
  it('is a bottom bar, or a side rail when the phone lies on its side', () => {
    expect(phoneNav(390, 844)).toBe('bar');
    expect(phoneNav(844, 390)).toBe('rail');
    expect(phoneNav(700, 499)).toBe('rail');
    expect(phoneNav(700, 500)).toBe('bar');
  });
});

describe('layoutFor', () => {
  it('is the mode and the phone navigation for a window of that size', () => {
    expect(layoutFor(962, 602)).toEqual({ mode: 'tablet', nav: 'bar', width: 962, height: 602 });
    expect(layoutFor(390, 844)).toEqual({ mode: 'phone', nav: 'bar', width: 390, height: 844 });
    expect(layoutFor(844, 390)).toEqual({ mode: 'phone', nav: 'rail', width: 844, height: 390 });
  });
});
