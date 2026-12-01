import { describe, expect, it } from 'vitest';
import { readDollars, readFigure } from './readNumber.ts';

const NBSP = String.fromCharCode(0xa0);

describe('readFigure', () => {
  const READS: ReadonlyArray<[string, boolean, number]> = [
    ['1.2', false, 1.2],
    ['1,2', false, 1.2],
    [' 1,25 ', false, 1.25],
    [',8', false, 0.8],
    ['.8', false, 0.8],
    ['1,', false, 1],
    ['1.', false, 1],
    ['45', false, 45],
    ['-1', false, -1],
    ['45', true, 45],
    ['75.6', true, 75.6],
  ];
  for (const [text, integer, value] of READS) {
    it(`reads ${JSON.stringify(text)} as ${value} in ${integer ? 'a whole' : 'a decimal'} field`, () => expect(readFigure(text, integer)).toBe(value));
  }

  const REFUSED: ReadonlyArray<[string, boolean]> = [
    ['', false],
    ['abc', false],
    ['1,2,3', false],
    ['1.2.3', false],
    ['1,2.3', false],
    ['1 2', false],
    ['1.2 ml', false],
    [',', false],
    ['.', false],
    ['-', false],
    ['1e1', false],
    ['0x1', false],
    ['Infinity', false],
    ['9'.repeat(400), false],
    // A whole field's comma could be thousands.
    ['75,6', true],
    ['1,000', true],
  ];
  for (const [text, integer] of REFUSED) {
    it(`does not read ${JSON.stringify(text.slice(0, 12))} in ${integer ? 'a whole' : 'a decimal'} field`, () => expect(readFigure(text, integer)).toBeNull());
  }
});

describe('readDollars', () => {
  const READS: ReadonlyArray<[string, number]> = [
    ['7', 7],
    ['$12', 12],
    ['$ 12', 12],
    [' 12 ', 12],
    ['0', 0],
    // A point or a comma with one or two figures after it is a decimal.
    ['7.5', 7.5],
    ['7,5', 7.5],
    ['7,50', 7.5],
    ['$7,50', 7.5],
    ['1,50', 1.5],
    ['12,5', 12.5],
    [',5', 0.5],
    ['.5', 0.5],
    ['1000,5', 1000.5],
    // A separator typed and nothing after it yet.
    ['7,', 7],
    ['7.', 7],
    // A thousands comma, or space, has exactly three figures after it.
    ['1,000', 1000],
    ['12,500', 12_500],
    ['1,234,567', 1_234_567],
    ['$1,000.50', 1000.5],
    ['1 000', 1000],
    [`1${NBSP}000`, 1000],
  ];
  for (const [text, dollars] of READS) {
    it(`reads ${JSON.stringify(text)} as ${dollars}`, () => expect(readDollars(text)).toBe(dollars));
  }

  for (const text of ['', ' ', NBSP]) {
    it(`reads ${JSON.stringify(text)} as none`, () => expect(readDollars(text)).toBe('none'));
  }

  const REFUSED = [
    // One, or a thousand; a half, or five hundred.
    '1.000',
    '7.500',
    '0,500',
    '1.000,50',
    '1.234.567',
    // Thousands that are not threes.
    '1,00,000',
    '1,0000',
    '1234,567',
    '1,000,',
    '7,5,0',
    '1,000,5',
    // Figures run together across a space.
    '7 5',
    '7, 5',
    '1 00',
    // No figures at all: never "none", which would lift the cap.
    '$',
    ',',
    '.',
    'lots',
    '7 dollars',
    '-5',
    '1e3',
    '0x10',
    'Infinity',
    '9'.repeat(400),
    '7.125',
  ];
  for (const text of REFUSED) {
    it(`does not read ${JSON.stringify(text.slice(0, 12))}`, () => expect(readDollars(text)).toBe('invalid'));
  }
});
