import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { LanguageService } from './core/language.service';
import { SupplierService } from './suppliers/supplier.service';
import { SupplierList } from './suppliers/supplier-list/supplier-list';
import { loadTestTranslations, provideTestTranslate } from './testing/translate-testing';

/**
 * This test environment ships no localStorage at all, so the persistence tests
 * install a minimal in-memory stand-in. `storageless()` covers the opposite
 * case -- the real behaviour here when nothing is available.
 */
function store(): Storage {
  const win = document.defaultView as unknown as { localStorage?: Storage };
  if (!win.localStorage) {
    const map = new Map<string, string>();
    Object.defineProperty(win, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => map.get(key) ?? null,
        setItem: (key: string, value: string) => void map.set(key, String(value)),
        removeItem: (key: string) => void map.delete(key),
        clear: () => map.clear(),
        key: (index: number) => [...map.keys()][index] ?? null,
        get length() {
          return map.size;
        },
      } satisfies Storage,
    });
  }
  return win.localStorage!;
}

function storageless(run: () => void): void {
  const win = document.defaultView as unknown as { localStorage?: Storage };
  const saved = Object.getOwnPropertyDescriptor(win, 'localStorage');
  Object.defineProperty(win, 'localStorage', {
    configurable: true,
    get() {
      throw new Error('storage disabled');
    },
  });
  try {
    run();
  } finally {
    if (saved) {
      Object.defineProperty(win, 'localStorage', saved);
    } else {
      delete win.localStorage;
    }
  }
}

const SUPPLIER = { id: 1, name: 'شركة الغزل المصرية', phone: '0100', address: 'المحلة' };

function configure() {
  TestBed.configureTestingModule({
    imports: [SupplierList],
    providers: [
      provideRouter([]),
      provideTestTranslate(),
      {
        provide: SupplierService,
        useValue: {
          getAll: () => of([SUPPLIER]),
          getBalance: () =>
            of({ supplierId: 1, supplierName: SUPPLIER.name, totalPurchases: 0, totalPaid: 0, balance: 0 }),
        },
      },
    ],
  });
  loadTestTranslations(TestBed.inject(TranslateService));
}

describe('UI language', () => {
  beforeEach(() => {
    store().clear();
    document.documentElement.removeAttribute('dir');
    document.documentElement.removeAttribute('lang');
    TestBed.resetTestingModule();
  });

  it('defaults to English and marks the document left-to-right', () => {
    configure();
    const language = TestBed.inject(LanguageService);

    expect(language.current()).toBe('en');
    expect(document.documentElement.getAttribute('dir')).toBe('ltr');
    expect(document.documentElement.getAttribute('lang')).toBe('en');
  });

  it('switches the document to right-to-left for Arabic and back', () => {
    configure();
    const language = TestBed.inject(LanguageService);

    language.use('ar');
    expect(language.current()).toBe('ar');
    expect(language.isRightToLeft()).toBe(true);
    expect(document.documentElement.getAttribute('dir')).toBe('rtl');
    expect(document.documentElement.getAttribute('lang')).toBe('ar');

    language.use('en');
    expect(document.documentElement.getAttribute('dir')).toBe('ltr');
    expect(language.isRightToLeft()).toBe(false);
  });

  it('persists the choice and restores it on the next startup', () => {
    configure();
    TestBed.inject(LanguageService).use('ar');
    expect(store().getItem('app.language')).toBe('ar');

    // A fresh injector stands in for a page load.
    TestBed.resetTestingModule();
    configure();
    expect(TestBed.inject(LanguageService).current()).toBe('ar');
    expect(document.documentElement.getAttribute('dir')).toBe('rtl');
  });

  it('still works when storage is unavailable', () => {
    storageless(() => {
      configure();
      const language = TestBed.inject(LanguageService);

      expect(language.current()).toBe('en');
      // Switching must not throw just because the choice cannot be saved.
      expect(() => language.use('ar')).not.toThrow();
      expect(language.current()).toBe('ar');
      expect(document.documentElement.getAttribute('dir')).toBe('rtl');
    });
  });

  it('ignores an unrecognised stored value and falls back to English', () => {
    store().setItem('app.language', 'fr');
    configure();
    expect(TestBed.inject(LanguageService).current()).toBe('en');
  });

  it('retranslates visible text immediately, with no reload', () => {
    configure();
    const language = TestBed.inject(LanguageService);
    const fixture = TestBed.createComponent(SupplierList);
    fixture.detectChanges();

    const headings = () =>
      Array.from(fixture.nativeElement.querySelectorAll('th')).map((th) => (th as HTMLElement).textContent?.trim());

    expect(fixture.nativeElement.querySelector('h2').textContent.trim()).toBe('Suppliers');
    expect(headings()).toContain('Balance');

    language.use('ar');
    fixture.detectChanges();

    // Same component instance, no re-creation: the rendered text changed in place.
    expect(fixture.nativeElement.querySelector('h2').textContent.trim()).toBe('الموردون');
    expect(headings()).toContain('الرصيد');
    expect(headings()).toContain('الاسم');

    language.use('en');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h2').textContent.trim()).toBe('Suppliers');
  });

  it('leaves per-field dir="auto" alone whatever the UI language is', () => {
    configure();
    const language = TestBed.inject(LanguageService);
    const fixture = TestBed.createComponent(SupplierList);
    fixture.detectChanges();

    const nameCell = () => fixture.nativeElement.querySelector('tbody td');

    expect(nameCell().getAttribute('dir')).toBe('auto');
    expect(nameCell().textContent.trim()).toBe(SUPPLIER.name);

    language.use('ar');
    fixture.detectChanges();

    expect(nameCell().getAttribute('dir')).toBe('auto');
    expect(nameCell().textContent.trim()).toBe(SUPPLIER.name);
  });
});
