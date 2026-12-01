/**
 * Reading a number typed in Settings (D-QAS-1, D-QAS-2). The numeric keyboard of some
 * locales offers only a comma, so a comma can be a decimal point; a reading
 * that is a guess is no reading, and the field says so rather than act on it.
 */

/**
 * The monthly budget as typed: none (an empty field), a number of dollars, or
 * not readable. One or two figures after a point or a single comma are cents
 * ("7.5", "7,50"); exactly three after each comma or space are thousands
 * ("1,000", "12,500"). "1.000" is one in some places and a thousand in others,
 * so it is not read, and neither is a "$" or a comma alone: "none" lifts the
 * cap, so only an empty field says it.
 */
export function readDollars(text: string): number | 'none' | 'invalid' {
  const trimmed = text.trim();
  if (trimmed === '') return 'none';
  const bare = trimmed.replace(/^\$\s*/, '');
  if (/^(\d+([.,]\d{0,2})?|[.,]\d{1,2})$/.test(bare)) return finite(Number(bare.replace(',', '.')));
  if (/^[1-9]\d{0,2}([,\s]\d{3})+(\.\d{1,2})?$/.test(bare)) return finite(Number(bare.replace(/[,\s]/g, '')));
  return 'invalid';
}

/** Figures past what a number holds are not a budget. */
function finite(value: number): number | 'invalid' {
  return Number.isFinite(value) ? value : 'invalid';
}

/**
 * A stepper's value as typed, or null when it is not a number: plain figures,
 * with a decimal point or, in a field that takes decimals, a comma for one.
 * In a whole-number field a comma could be thousands, so it is not read.
 */
export function readFigure(text: string, integer: boolean): number | null {
  const trimmed = text.trim();
  const shape = integer ? /^-?(\d+(\.\d*)?|\.\d+)$/ : /^-?(\d+([.,]\d*)?|[.,]\d+)$/;
  if (!shape.test(trimmed)) return null;
  const value = Number(trimmed.replace(',', '.'));
  return Number.isFinite(value) ? value : null;
}
