import { Component, computed, forwardRef, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/**
 * Text field that suggests existing values as you type but does not restrict you
 * to them: anything typed can be submitted as a new name.
 *
 * Written by hand rather than pulled from a component library -- the app has no
 * UI framework, and this needs to behave like the plain inputs around it.
 */
@Component({
  selector: 'app-combo-box',
  imports: [],
  templateUrl: './combo-box.html',
  styleUrl: './combo-box.css',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => ComboBox),
      multi: true,
    },
  ],
})
export class ComboBox implements ControlValueAccessor {
  readonly options = input<string[]>([]);
  readonly placeholder = input('');
  readonly inputId = input('');
  /**
   * Shown under the field when the typed value is not one of the options.
   * Supplied already translated by the caller; empty hides the hint.
   */
  readonly newValueHint = input('');

  protected readonly text = signal('');
  protected readonly open = signal(false);
  protected readonly disabled = signal(false);
  protected readonly highlighted = signal(-1);

  protected readonly filtered = computed(() => {
    const query = this.text().trim().toLowerCase();
    const options = this.options();
    if (!query) {
      return options;
    }
    return options.filter((option) => option.toLowerCase().includes(query));
  });

  /** True once the typed text matches no existing option, case-insensitively. */
  protected readonly isNewValue = computed(() => {
    const query = this.text().trim().toLowerCase();
    if (!query) {
      return false;
    }
    return !this.options().some((option) => option.trim().toLowerCase() === query);
  });

  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(value: string | null): void {
    this.text.set(value ?? '');
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }

  protected onInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.text.set(value);
    this.onChange(value);
    this.open.set(true);
    this.highlighted.set(-1);
  }

  protected onBlur(): void {
    this.open.set(false);
    this.highlighted.set(-1);
    this.onTouched();
  }

  protected select(option: string): void {
    this.text.set(option);
    this.onChange(option);
    this.open.set(false);
    this.highlighted.set(-1);
  }

  protected onKeydown(event: KeyboardEvent): void {
    const options = this.filtered();

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this.open.set(true);
        if (options.length > 0) {
          this.highlighted.set((this.highlighted() + 1) % options.length);
        }
        break;
      case 'ArrowUp':
        event.preventDefault();
        if (options.length > 0) {
          this.highlighted.set((this.highlighted() - 1 + options.length) % options.length);
        }
        break;
      case 'Enter': {
        const index = this.highlighted();
        // Only intercept Enter while a suggestion is picked; otherwise let the form submit.
        if (this.open() && index >= 0 && index < options.length) {
          event.preventDefault();
          this.select(options[index]);
        }
        break;
      }
      case 'Escape':
        this.open.set(false);
        this.highlighted.set(-1);
        break;
    }
  }
}
