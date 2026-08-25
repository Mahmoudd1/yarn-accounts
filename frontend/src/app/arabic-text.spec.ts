import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { TranslateService } from '@ngx-translate/core';
import { loadTestTranslations, provideTestTranslate } from './testing/translate-testing';
import { vi } from 'vitest';
import { SupplierForm } from './suppliers/supplier-form/supplier-form';
import { SupplierList } from './suppliers/supplier-list/supplier-list';
import { SupplierService } from './suppliers/supplier.service';
import { YarnTypeList } from './yarn-types/yarn-type-list/yarn-type-list';
import { YarnTypeService } from './yarn-types/yarn-type.service';

@Component({ template: '' })
class StubSuppliersPage {}

const SUPPLIER_NAME = 'شركة الغزل المصرية';
const SUPPLIER_ADDRESS = '١٢ شارع الجمهورية، المحلة الكبرى';
const YARN_TYPE_NAME = 'قطن ٣٠';

describe('Arabic text support', () => {
  it('renders an Arabic supplier name unaltered in a dir="auto" cell', () => {
    TestBed.configureTestingModule({
      imports: [SupplierList],
      providers: [
        provideRouter([]),
        provideTestTranslate(),
        {
          provide: SupplierService,
          useValue: {
            getAll: () => of([{ id: 1, name: SUPPLIER_NAME, phone: '0100', address: SUPPLIER_ADDRESS }]),
            getBalance: () =>
              of({
                supplierId: 1,
                supplierName: SUPPLIER_NAME,
                totalPurchases: 0,
                totalPaid: 0,
                balance: 0,
              }),
          },
        },
      ],
    });

    loadTestTranslations(TestBed.inject(TranslateService));
    const fixture = TestBed.createComponent(SupplierList);
    fixture.detectChanges();

    const cells: HTMLTableCellElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('tbody td'),
    );
    const nameCell = cells[0];
    const addressCell = cells[2];

    // Exact code points: no mangling, normalisation or entity escaping.
    expect(nameCell.textContent?.trim()).toBe(SUPPLIER_NAME);
    expect(addressCell.textContent?.trim()).toBe(SUPPLIER_ADDRESS);
    expect([...(nameCell.textContent?.trim() ?? '')].map((c) => c.codePointAt(0))).toEqual(
      [...SUPPLIER_NAME].map((c) => c.codePointAt(0)),
    );

    // Direction is resolved per cell from the content itself.
    expect(nameCell.getAttribute('dir')).toBe('auto');
    expect(addressCell.getAttribute('dir')).toBe('auto');
  });

  it('renders an Arabic yarn type name unaltered in a dir="auto" cell', () => {
    TestBed.configureTestingModule({
      imports: [YarnTypeList],
      providers: [
        provideRouter([]),
        provideTestTranslate(),
        {
          provide: YarnTypeService,
          useValue: { getAll: () => of([{ id: 1, name: YARN_TYPE_NAME, defaultUnit: 'كجم' }]) },
        },
      ],
    });

    loadTestTranslations(TestBed.inject(TranslateService));
    const fixture = TestBed.createComponent(YarnTypeList);
    fixture.detectChanges();

    const cells: HTMLTableCellElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('tbody td'),
    );
    expect(cells[0].textContent?.trim()).toBe(YARN_TYPE_NAME);
    expect(cells[0].getAttribute('dir')).toBe('auto');
    expect(cells[1].textContent?.trim()).toBe('كجم');
    expect(cells[1].getAttribute('dir')).toBe('auto');
  });

  it('marks every free-text field on the supplier form dir="auto" and submits Arabic unaltered', () => {
    const createSpy = vi.fn().mockReturnValue(of({ id: 1, name: SUPPLIER_NAME }));

    TestBed.configureTestingModule({
      imports: [SupplierForm],
      providers: [
        provideRouter([{ path: 'suppliers', component: StubSuppliersPage }]),
        provideTestTranslate(),
        { provide: SupplierService, useValue: { create: createSpy, getById: () => of({}) } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => null } } } },
      ],
    });

    loadTestTranslations(TestBed.inject(TranslateService));
    const fixture = TestBed.createComponent(SupplierForm);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const fields: HTMLElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('input, textarea'),
    );
    expect(fields.length).toBeGreaterThan(0);
    for (const field of fields) {
      expect(field.getAttribute('dir')).toBe('auto');
    }

    component['form'].controls.name.setValue(SUPPLIER_NAME);
    component['form'].controls.address.setValue(SUPPLIER_ADDRESS);
    component.submit();

    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(createSpy.mock.calls[0][0]).toMatchObject({
      name: SUPPLIER_NAME,
      address: SUPPLIER_ADDRESS,
    });
  });
});
