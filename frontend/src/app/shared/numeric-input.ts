import { Directive, ElementRef, forwardRef, inject } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { normalizeNumericText, parseNumeric } from '../core/numeric';

/**
 * Turns a plain text input into a numeric field that accepts Arabic-Indic
 * digits as well as ASCII ones.
 *
 * Used instead of `type="number"`, which restricts entry to ASCII digits at the
 * browser level: an Arabic keyboard cannot type into one at all. The field
 * carries `inputmode="decimal"` so phones still show a numeric keypad.
 *
 * What the user typed is normalised in place, so `٥٫٥` becomes `5.5` as they
 * type and the control always holds a real number (or null while it is blank
 * or half-typed).
 */
@Directive({
  selector: 'input[appNumeric]',
  host: {
    '(input)': 'handleInput($event)',
    '(blur)': 'handleBlur()',
    inputmode: 'decimal',
    // Numbers read left-to-right even when the surrounding UI is right-to-left.
    dir: 'ltr',
  },
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => NumericInput),
      multi: true,
    },
  ],
})
export class NumericInput implements ControlValueAccessor {
  private readonly element = inject<ElementRef<HTMLInputElement>>(ElementRef);

  private onChange: (value: number | null) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(value: number | null): void {
    this.element.nativeElement.value = value === null || value === undefined ? '' : String(value);
  }

  registerOnChange(fn: (value: number | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.element.nativeElement.disabled = isDisabled;
  }

  protected handleInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const normalized = normalizeNumericText(input.value);

    if (normalized !== input.value) {
      // Rewriting the value moves the caret to the end, so put it back where the
      // typing was -- otherwise every Arabic digit jumps the cursor.
      const offsetFromEnd = input.value.length - (input.selectionStart ?? input.value.length);
      input.value = normalized;
      const caret = Math.max(0, normalized.length - offsetFromEnd);
      input.setSelectionRange(caret, caret);
    }

    this.onChange(parseNumeric(normalized));
  }

  protected handleBlur(): void {
    this.onTouched();
  }
}
