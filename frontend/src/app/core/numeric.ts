/**
 * Number parsing that accepts the digits people actually type here.
 *
 * `<input type="number">` only accepts ASCII digits and a full stop, so on an
 * Arabic keyboard the browser silently discards every keystroke and the field
 * appears not to work at all. These helpers let the fields be plain text and
 * normalise what was typed instead.
 */

/** Arabic-Indic ٠-٩ and Extended Arabic-Indic ۰-۹ mapped to 0-9. */
const DIGIT_RANGES = [0x0660, 0x06f0];
const ARABIC_DECIMAL_SEPARATOR = '\u066B';
const ARABIC_THOUSANDS_SEPARATOR = '\u066C';

/**
 * Invisible bidi controls: marks (LRM/RLM/ALM), embeddings and isolates. Text
 * copied out of a right-to-left document frequently carries these, and they
 * would otherwise make an ordinary-looking number unparseable.
 */
const BIDI_CONTROLS = /[\u200E\u200F\u061C\u202A-\u202E\u2066-\u2069]/g;

/**
 * Rewrites a typed value into something `Number()` understands: Arabic digits
 * become ASCII, Arabic separators become their Latin equivalents, and spaces
 * (including the non-breaking kind pasted from spreadsheets) are dropped.
 */
export function normalizeNumericText(raw: string): string {
  if (!raw) {
    return '';
  }

  let text = '';
  for (const character of raw) {
    const code = character.codePointAt(0)!;
    let mapped = character;
    for (const base of DIGIT_RANGES) {
      if (code >= base && code <= base + 9) {
        mapped = String(code - base);
        break;
      }
    }
    text += mapped;
  }

  text = text
    .replace(BIDI_CONTROLS, '')
    .replace(new RegExp(ARABIC_DECIMAL_SEPARATOR, 'g'), '.')
    .replace(new RegExp(ARABIC_THOUSANDS_SEPARATOR, 'g'), '')
    .replace(/[\s  ]/g, '');

  // A lone comma is a decimal separator ("1,5"); commas alongside a full stop,
  // or several of them, are thousands separators ("1,234.56").
  const commas = (text.match(/,/g) ?? []).length;
  text = commas === 1 && !text.includes('.') ? text.replace(',', '.') : text.replace(/,/g, '');

  return text;
}

/** The numeric value of a typed string, or null when it is blank or not a number. */
export function parseNumeric(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined || raw === '') {
    return null;
  }
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  const normalized = normalizeNumericText(raw);
  if (normalized === '' || normalized === '-' || normalized === '.') {
    return null;
  }
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}
