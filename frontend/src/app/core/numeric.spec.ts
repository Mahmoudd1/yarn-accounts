import { normalizeNumericText, parseNumeric } from './numeric';

describe('numeric entry', () => {
  it('accepts Arabic-Indic digits', () => {
    // The reason type="number" had to go: a browser rejects these outright.
    expect(normalizeNumericText('٥')).toBe('5');
    expect(normalizeNumericText('١٢٣')).toBe('123');
    expect(normalizeNumericText('٠')).toBe('0');
    expect(parseNumeric('٤٥')).toBe(45);
  });

  it('accepts Extended Arabic-Indic digits', () => {
    expect(normalizeNumericText('۵۶۷')).toBe('567');
    expect(parseNumeric('۱۰')).toBe(10);
  });

  it('handles the Arabic decimal and thousands separators', () => {
    expect(parseNumeric('٥٫٥')).toBe(5.5);
    expect(parseNumeric('١٬٢٣٤٫٥')).toBe(1234.5);
  });

  it('treats a lone comma as a decimal point but grouped commas as thousands', () => {
    expect(parseNumeric('1,5')).toBe(1.5);
    expect(parseNumeric('1,234.56')).toBe(1234.56);
    expect(parseNumeric('1,234,567')).toBe(1234567);
  });

  it('still accepts ordinary ASCII entry', () => {
    expect(parseNumeric('12.5')).toBe(12.5);
    expect(parseNumeric('0')).toBe(0);
    expect(parseNumeric(7)).toBe(7);
  });

  it('ignores spaces, including the ones pasted from spreadsheets', () => {
    expect(parseNumeric(' 1 234 ')).toBe(1234);
    expect(parseNumeric('1 234')).toBe(1234);
  });

  it('returns null for blank or half-typed values rather than NaN', () => {
    expect(parseNumeric('')).toBeNull();
    expect(parseNumeric(null)).toBeNull();
    expect(parseNumeric('-')).toBeNull();
    expect(parseNumeric('.')).toBeNull();
    expect(parseNumeric('abc')).toBeNull();
  });

  it('keeps a negative sign, so validation can reject it with a message', () => {
    // Silently dropping the sign would let "-5" submit as 5.
    expect(parseNumeric('-5')).toBe(-5);
    expect(parseNumeric('؜-٥')).toBe(-5);
  });
});
