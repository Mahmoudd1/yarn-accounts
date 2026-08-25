import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { SupplierService } from '../suppliers/supplier.service';
import { loadTestTranslations, provideTestTranslate } from '../testing/translate-testing';
import { SupplierHistory } from './supplier-history';

const BALANCE = {
  supplierId: 1,
  supplierName: 'Nile Yarns',
  totalPurchases: 155,
  totalPaid: 100,
  totalRefunded: 20,
  balance: 35,
};

const ENTRIES = [
  {
    id: 1,
    date: '2026-08-01',
    type: 'PURCHASE' as const,
    description: 'Cotton 30/1 x 10',
    amount: 155,
    direction: 'DEBIT' as const,
    runningBalance: 155,
  },
  {
    id: 2,
    date: '2026-08-05',
    type: 'PAYMENT' as const,
    description: 'bank transfer',
    amount: 100,
    direction: 'CREDIT' as const,
    runningBalance: 55,
  },
  {
    id: 3,
    date: '2026-08-10',
    type: 'REFUND' as const,
    description: 'Damaged cones',
    amount: 20,
    direction: 'CREDIT' as const,
    runningBalance: 35,
  },
];

const YARN_TOTALS = [
  {
    yarnTypeId: 5,
    yarnTypeName: 'Acrylic 20/2',
    defaultUnit: 'meters',
    totalQuantity: 7.5,
    totalCost: 15,
    purchaseCount: 1,
  },
  {
    yarnTypeId: 2,
    yarnTypeName: 'Cotton 30/1',
    defaultUnit: 'kg',
    totalQuantity: 14,
    totalCost: 175,
    purchaseCount: 2,
  },
];

function setup(yarnTotals = YARN_TOTALS) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [SupplierHistory],
    providers: [
      provideRouter([]),
      provideTestTranslate(),
      {
        provide: SupplierService,
        useValue: {
          getHistory: () => of(ENTRIES),
          getBalance: () => of(BALANCE),
          getYarnTypeTotals: () => of(yarnTotals),
        },
      },
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '1' } } } },
    ],
  });
  loadTestTranslations(TestBed.inject(TranslateService));
  const fixture = TestBed.createComponent(SupplierHistory);
  fixture.detectChanges();
  return fixture;
}

function rows(fixture: ReturnType<typeof setup>): HTMLTableRowElement[] {
  return Array.from(fixture.nativeElement.querySelectorAll('.ledger tbody tr'));
}

function cells(row: HTMLTableRowElement): string[] {
  return Array.from(row.querySelectorAll('td')).map((td) => td.textContent!.trim());
}

describe('SupplierHistory', () => {
  it('summarises purchases, payments, refunds and the balance', () => {
    const fixture = setup();
    const summary = fixture.nativeElement.querySelector('.summary').textContent;

    expect(summary).toContain('155.00');
    expect(summary).toContain('100.00');
    expect(summary).toContain('20.00');
    expect(summary).toContain('35.00');
    expect(summary).toContain('owed');
  });

  it('lists entries in date order with debit, credit and running balance columns', () => {
    const fixture = setup();
    const all = rows(fixture);
    expect(all.length).toBe(3);

    // Purchase: amount in the debit column, credit column empty.
    const purchase = cells(all[0]);
    expect(purchase[1]).toBe('Purchase');
    expect(purchase[2]).toBe('Cotton 30/1 x 10');
    expect(purchase[3]).toBe('155.00');
    expect(purchase[4]).toBe('');
    expect(purchase[5]).toBe('155.00');

    // Payment: credit side.
    const payment = cells(all[1]);
    expect(payment[1]).toBe('Payment');
    expect(payment[3]).toBe('');
    expect(payment[4]).toBe('100.00');
    expect(payment[5]).toBe('55.00');

    const refund = cells(all[2]);
    expect(refund[1]).toBe('Refund');
    expect(refund[4]).toBe('20.00');
    expect(refund[5]).toBe('35.00');
  });

  it('colour-codes each row by type', () => {
    const fixture = setup();
    const all = rows(fixture);

    expect(all[0].className).toContain('row-purchase');
    expect(all[1].className).toContain('row-payment');
    expect(all[2].className).toContain('row-refund');
    expect(all[0].querySelector('.chip')!.className).toContain('purchase');
  });

  it('filters by date range', () => {
    const fixture = setup();
    const component = fixture.componentInstance;

    component['fromDate'].set('2026-08-05');
    fixture.detectChanges();
    expect(rows(fixture).length).toBe(2);

    component['toDate'].set('2026-08-05');
    fixture.detectChanges();
    expect(rows(fixture).length).toBe(1);
    expect(cells(rows(fixture)[0])[1]).toBe('Payment');
  });

  it('filters by type and can clear back to everything', () => {
    const fixture = setup();
    const component = fixture.componentInstance;

    component['toggleType']('PURCHASE');
    component['toggleType']('PAYMENT');
    fixture.detectChanges();

    const remaining = rows(fixture);
    expect(remaining.length).toBe(1);
    expect(cells(remaining[0])[1]).toBe('Refund');
    expect(fixture.nativeElement.querySelector('.filtered-note').textContent).toContain('1');

    component['clearFilters']();
    fixture.detectChanges();
    expect(rows(fixture).length).toBe(3);
    expect(fixture.nativeElement.querySelector('.filtered-note')).toBeNull();
  });

  it('keeps the server running balance on filtered rows rather than recomputing it', () => {
    const fixture = setup();
    const component = fixture.componentInstance;

    component['fromDate'].set('2026-08-10');
    fixture.detectChanges();

    // The refund alone still reports the true position, not -20.
    expect(cells(rows(fixture)[0])[5]).toBe('35.00');
  });

  it('says so when filters exclude everything', () => {
    const fixture = setup();
    const component = fixture.componentInstance;

    component['fromDate'].set('2027-01-01');
    fixture.detectChanges();

    expect(rows(fixture).length).toBe(0);
    expect(fixture.nativeElement.textContent).toContain('No entries match the current filters.');
  });

  it('breaks down total quantity per yarn type, with each type\'s own unit', () => {
    const fixture = setup();
    const rows: HTMLTableRowElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('.totals-table tbody tr'),
    );

    expect(rows.length).toBe(2);

    const acrylic = cells(rows[0]);
    expect(acrylic[0]).toBe('Acrylic 20/2');
    expect(acrylic[1].replace(/\s+/g, ' ')).toBe('7.5 meters');
    expect(acrylic[2]).toBe('1');
    expect(acrylic[3]).toBe('15.00');

    const cotton = cells(rows[1]);
    expect(cotton[0]).toBe('Cotton 30/1');
    expect(cotton[1].replace(/\s+/g, ' ')).toBe('14 kg');
    expect(cotton[2]).toBe('2');
    expect(cotton[3]).toBe('175.00');
  });

  it('hides the breakdown when the supplier has no purchases', () => {
    const fixture = setup([]);
    expect(fixture.nativeElement.querySelector('.yarn-totals')).toBeNull();
  });

  it('leaves the breakdown alone when the ledger filters change', () => {
    const fixture = setup();
    const component = fixture.componentInstance;

    component['selectedTypes'].set(['REFUND']);
    fixture.detectChanges();

    // The breakdown covers the whole account, like the summary cards above it.
    const rows = fixture.nativeElement.querySelectorAll('.totals-table tbody tr');
    expect(rows.length).toBe(2);
    expect(fixture.nativeElement.querySelector('.totals-note').textContent).toContain(
      'not affected by the filters',
    );
  });

  it('translates headers and type chips when the language changes', () => {
    const fixture = setup();
    const translate = TestBed.inject(TranslateService);

    expect(fixture.nativeElement.querySelector('.ledger thead').textContent).toContain('Running balance');

    translate.use('ar');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.ledger thead').textContent).toContain('الرصيد التراكمي');
    expect(rows(fixture)[0].querySelector('.chip')!.textContent!.trim()).toBe('شراء');
    expect(fixture.nativeElement.querySelector('.yarn-totals h3').textContent.trim()).toBe(
      'الكميات المشتراة حسب نوع الغزل',
    );
  });
});
