import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { TranslateService } from '@ngx-translate/core';
import { loadTestTranslations, provideTestTranslate } from '../testing/translate-testing';
import { PurchaseService } from '../purchases/purchase.service';
import { SupplierService } from '../suppliers/supplier.service';
import { YarnTypeService } from '../yarn-types/yarn-type.service';
import { QuickAddPurchase } from './quick-add-purchase';

const SUPPLIERS = [
  { id: 1, name: 'Nile Yarns' },
  { id: 2, name: 'Delta Fibres' },
  { id: 3, name: 'شركة الغزل المصرية' },
];
const YARN_TYPES = [{ id: 1, name: 'Cotton 30/1' }];

function todayLocal(): string {
  const now = new Date();
  return `${now.getFullYear()}-${`${now.getMonth() + 1}`.padStart(2, '0')}-${`${now.getDate()}`.padStart(2, '0')}`;
}

function setup(quickAdd: ReturnType<typeof vi.fn>) {
  TestBed.configureTestingModule({
    imports: [QuickAddPurchase],
    providers: [
      provideRouter([]),
      provideTestTranslate(),
      { provide: PurchaseService, useValue: { quickAdd } },
      { provide: SupplierService, useValue: { getAll: () => of(SUPPLIERS) } },
      { provide: YarnTypeService, useValue: { getAll: () => of(YARN_TYPES) } },
    ],
  });

  loadTestTranslations(TestBed.inject(TranslateService));
  const fixture = TestBed.createComponent(QuickAddPurchase);
  fixture.detectChanges();
  return fixture;
}

function type(fixture: ReturnType<typeof setup>, inputId: string, value: string) {
  const input: HTMLInputElement = fixture.nativeElement.querySelector(`#${inputId}`);
  input.value = value;
  input.dispatchEvent(new Event('input'));
  fixture.detectChanges();
  return input;
}

function optionTexts(fixture: ReturnType<typeof setup>): string[] {
  return Array.from(fixture.nativeElement.querySelectorAll('.combo .options li')).map((li) =>
    (li as HTMLElement).textContent!.trim(),
  );
}

const successResponse = {
  purchase: {
    id: 1,
    supplierId: 9,
    supplierName: 'New Supplier Co',
    yarnTypeId: 9,
    yarnTypeName: 'Silk 40',
    quantity: 10,
    unitPrice: 12.5,
    transportFee: 30,
    totalCost: 155,
    purchaseDate: '2026-08-01',
  },
  supplierCreated: true,
  yarnTypeCreated: true,
  paymentCreated: true,
  balance: {
    supplierId: 9,
    supplierName: 'New Supplier Co',
    totalPurchases: 155,
    totalPaid: 100,
    balance: 55,
  },
};

describe('QuickAddPurchase', () => {
  it('defaults the date to today and the amount paid to 0', () => {
    const fixture = setup(vi.fn());
    const form = fixture.componentInstance['form'];

    expect(form.controls.purchaseDate.value).toBe(todayLocal());
    expect(form.controls.amountPaid.value).toBe(0);
    expect(form.controls.transportFee.value).toBe(0);
  });

  it('filters supplier suggestions as you type', () => {
    const fixture = setup(vi.fn());

    type(fixture, 'supplierName', 'del');
    expect(optionTexts(fixture)).toEqual(['Delta Fibres']);

    type(fixture, 'supplierName', 'الغزل');
    expect(optionTexts(fixture)).toEqual(['شركة الغزل المصرية']);
  });

  it('accepts a typed value that matches no existing option and flags it as new', () => {
    const fixture = setup(vi.fn());

    type(fixture, 'supplierName', 'Brand New Supplier');

    expect(fixture.componentInstance['form'].controls.supplierName.value).toBe('Brand New Supplier');
    expect(fixture.nativeElement.querySelector('.new-hint').textContent).toContain('New supplier');
  });

  it('does not flag an exact existing match as new, ignoring case', () => {
    const fixture = setup(vi.fn());

    type(fixture, 'supplierName', 'nile yarns');

    expect(fixture.nativeElement.querySelector('.new-hint')).toBeNull();
  });

  it('accepts Arabic-Indic digits in the numeric fields', () => {
    const fixture = setup(vi.fn());
    const form = fixture.componentInstance['form'];

    // The whole reason these are not type="number": a browser rejects these
    // keystrokes outright, so the field looked broken on an Arabic keyboard.
    type(fixture, 'quantity', '١٠');
    type(fixture, 'unitPrice', '١٢٫٥');
    type(fixture, 'transportFee', '٣٠');

    expect(form.controls.quantity.value).toBe(10);
    expect(form.controls.unitPrice.value).toBe(12.5);
    expect(form.controls.transportFee.value).toBe(30);
    expect(fixture.componentInstance['totalCost']()).toBe(155);
  });

  it('normalises what was typed in place, so the field shows ASCII digits', () => {
    const fixture = setup(vi.fn());
    const input = type(fixture, 'quantity', '٤٥');
    expect(input.value).toBe('45');
  });

  it('leaves a half-typed or blank value as null rather than NaN', () => {
    const fixture = setup(vi.fn());
    const form = fixture.componentInstance['form'];

    type(fixture, 'quantity', '');
    expect(form.controls.quantity.value).toBeNull();

    type(fixture, 'quantity', '-');
    expect(form.controls.quantity.value).toBeNull();
    expect(fixture.componentInstance['totalCost']()).toBe(0);
  });

  it('still rejects a negative quantity typed in Arabic digits', () => {
    const quickAdd = vi.fn();
    const fixture = setup(quickAdd);

    type(fixture, 'supplierName', 'Some Supplier');
    type(fixture, 'yarnTypeName', 'Some Yarn');
    type(fixture, 'quantity', '-٥');
    type(fixture, 'unitPrice', '١٠');
    fixture.componentInstance.submit();

    expect(fixture.componentInstance['form'].controls.quantity.value).toBe(-5);
    expect(fixture.componentInstance['form'].controls.quantity.hasError('positive')).toBe(true);
  });

  it('previews the total cost live as quantity, price and fee change', () => {
    const fixture = setup(vi.fn());

    type(fixture, 'quantity', '10');
    type(fixture, 'unitPrice', '12.5');
    type(fixture, 'transportFee', '30');

    expect(fixture.componentInstance['totalCost']()).toBe(155);
    expect(fixture.nativeElement.querySelector('.total').textContent).toContain('155.00');
  });

  it('blocks submit and calls nothing while required fields are empty', () => {
    const quickAdd = vi.fn();
    const fixture = setup(quickAdd);

    fixture.componentInstance.submit();

    expect(quickAdd).not.toHaveBeenCalled();
  });

  it('reports what was created and resets everything but the date on success', () => {
    const quickAdd = vi.fn().mockReturnValue(of(successResponse));
    const fixture = setup(quickAdd);
    const form = fixture.componentInstance['form'];

    type(fixture, 'supplierName', 'New Supplier Co');
    type(fixture, 'yarnTypeName', 'Silk 40');
    type(fixture, 'quantity', '10');
    type(fixture, 'unitPrice', '12.5');
    type(fixture, 'transportFee', '30');
    type(fixture, 'amountPaid', '100');

    const dateBefore = form.controls.purchaseDate.value;
    fixture.componentInstance.submit();
    fixture.detectChanges();

    expect(quickAdd).toHaveBeenCalledTimes(1);
    expect(quickAdd.mock.calls[0][0]).toMatchObject({
      supplierName: 'New Supplier Co',
      yarnTypeName: 'Silk 40',
      quantity: 10,
      unitPrice: 12.5,
      transportFee: 30,
      amountPaid: 100,
    });

    const success = fixture.nativeElement.querySelector('.success').textContent;
    expect(success).toContain('Purchase added');
    expect(success).toContain('New supplier added:');
    expect(success).toContain('New Supplier Co');
    expect(success).toContain('New yarn type added:');
    expect(success).toContain('Silk 40');
    expect(success).toContain('55.00');
    expect(success).toContain('owed');

    // Date survives; everything else is cleared for the next entry.
    expect(form.controls.purchaseDate.value).toBe(dateBefore);
    expect(form.controls.supplierName.value).toBe('');
    expect(form.controls.yarnTypeName.value).toBe('');
    expect(form.controls.quantity.value).toBeNull();
    expect(form.controls.unitPrice.value).toBeNull();
    expect(form.controls.transportFee.value).toBe(0);
    expect(form.controls.amountPaid.value).toBe(0);
    expect(fixture.componentInstance['totalCost']()).toBe(0);
  });

  it('surfaces the backend message and keeps the input on failure', () => {
    const quickAdd = vi
      .fn()
      .mockReturnValue(throwError(() => ({ error: { error: 'Supplier name is required' } })));
    const fixture = setup(quickAdd);

    type(fixture, 'supplierName', 'Some Supplier');
    type(fixture, 'yarnTypeName', 'Some Yarn');
    type(fixture, 'quantity', '5');
    type(fixture, 'unitPrice', '5');

    fixture.componentInstance.submit();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.error')).not.toBeNull();
    // The typed values must survive a failure so nothing has to be re-entered.
    expect(fixture.componentInstance['form'].controls.supplierName.value).toBe('Some Supplier');
  });
});
