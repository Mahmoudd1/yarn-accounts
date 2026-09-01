import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { loadTestTranslations, provideTestTranslate } from '../testing/translate-testing';
import { AnalysisPage } from './analysis-page';
import { AnalysisService } from './analysis.service';

// Delta's unit price is lower (10 vs 12), but its transport makes each
// delivered unit dearer. Nile is the better deal.
const DELTA = {
  supplierId: 1, supplierName: 'Delta Fibres', purchaseCount: 1,
  totalQuantity: 100, totalCost: 1500, minUnitPrice: 10, maxUnitPrice: 10,
  avgUnitPrice: 10, effectiveUnitCost: 15, lastUnitPrice: 10, lastPurchaseDate: '2026-08-01',
};
const NILE = {
  supplierId: 2, supplierName: 'Nile Yarns', purchaseCount: 2,
  totalQuantity: 150, totalCost: 1900, minUnitPrice: 12, maxUnitPrice: 14,
  avgUnitPrice: 12.6667, effectiveUnitCost: 12.6667, lastUnitPrice: 14, lastPurchaseDate: '2026-08-20',
};

const ROWS = [
  {
    yarnTypeId: 5, yarnTypeName: 'Cotton 30/1', defaultUnit: 'kg',
    purchaseCount: 3, supplierCount: 2, totalQuantity: 250, totalCost: 3400,
    minUnitPrice: 10, maxUnitPrice: 14, avgUnitPrice: 12, effectiveUnitCost: 13.6,
    lastPurchaseDate: '2026-08-20', bestSupplier: NILE,
  },
  {
    yarnTypeId: 9, yarnTypeName: 'Silk 40', defaultUnit: 'meters',
    purchaseCount: 0, supplierCount: 0, totalQuantity: 0, totalCost: 0,
    minUnitPrice: null, maxUnitPrice: null, avgUnitPrice: null, effectiveUnitCost: null,
    lastPurchaseDate: null, bestSupplier: null,
  },
];

function setup(id: string | null = null) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [AnalysisPage],
    providers: [
      provideRouter([]),
      provideTestTranslate(),
      {
        provide: AnalysisService,
        useValue: {
          getYarnTypeAnalysis: () => of(ROWS),
          getSuppliersFor: () => of([NILE, DELTA]),
        },
      },
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => id } } } },
    ],
  });
  loadTestTranslations(TestBed.inject(TranslateService));
  const fixture = TestBed.createComponent(AnalysisPage);
  fixture.detectChanges();
  return fixture;
}

const rows = (f: ReturnType<typeof setup>, sel = 'tbody tr'): HTMLTableRowElement[] =>
  Array.from(f.nativeElement.querySelectorAll(sel));
const cells = (row: HTMLTableRowElement) =>
  Array.from(row.querySelectorAll('td')).map((td) => td.textContent!.replace(/\s+/g, ' ').trim());

describe('AnalysisPage', () => {
  it('lists only purchased types in the table, and unbought ones separately', () => {
    const fixture = setup();

    expect(rows(fixture).length).toBe(1);
    expect(cells(rows(fixture)[0])[0]).toBe('Cotton 30/1');
    expect(fixture.nativeElement.querySelector('.never').textContent).toContain('Silk 40');
  });

  it('shows totals, cost per unit and the price range for a type', () => {
    const fixture = setup();
    const row = cells(rows(fixture)[0]);

    expect(row[1]).toContain('250');
    expect(row[1]).toContain('kg');
    expect(row[2]).toBe('3,400.00');
    expect(row[3]).toBe('13.60');
    expect(row[4]).toContain('10.00');
    expect(row[4]).toContain('14.00');
  });

  it('names the supplier that is cheapest per delivered unit, not per sticker price', () => {
    const fixture = setup();

    // The lowest unit price on record is Delta's 10, but Nile must be the pick.
    expect(cells(rows(fixture)[0])[5]).toContain('Nile Yarns');
    expect(cells(rows(fixture)[0])[5]).not.toContain('Delta');
  });

  it('expands the supplier comparison with the best one first and badged', () => {
    const fixture = setup();

    fixture.componentInstance['select'](5);
    fixture.detectChanges();

    const detail = rows(fixture, '.detail tbody tr');
    expect(detail.length).toBe(2);
    expect(cells(detail[0])[0]).toContain('Nile Yarns');
    expect(detail[0].className).toContain('best-row');
    expect(detail[0].querySelector('.badge')).not.toBeNull();

    // Delta ranks second despite the lower average unit price.
    expect(cells(detail[1])[0]).toContain('Delta Fibres');
    expect(cells(detail[1])[1]).toBe('15.00');
    expect(cells(detail[1])[2]).toBe('10.00');
  });

  it('opens straight into a comparison when given a yarn type in the route', () => {
    const fixture = setup('5');
    fixture.detectChanges();

    expect(fixture.componentInstance['selectedId']()).toBe(5);
    expect(rows(fixture, '.detail tbody tr').length).toBe(2);
  });

  it('collapses the comparison when the same type is chosen again', () => {
    const fixture = setup();

    fixture.componentInstance['select'](5);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.detail')).not.toBeNull();

    fixture.componentInstance['select'](5);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.detail')).toBeNull();
  });

  it('reports the spread only when there is more than one supplier', () => {
    const fixture = setup();
    const component = fixture.componentInstance;

    expect(component['spread'](ROWS[0])).toBeCloseTo(4);
    expect(component['spread']({ ...ROWS[0], supplierCount: 1 })).toBeNull();
    expect(component['spread'](ROWS[1])).toBeNull();
  });

  it('translates, including the note explaining the ranking', () => {
    const fixture = setup();
    fixture.componentInstance['select'](5);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.note').textContent).toContain('includes transport');

    TestBed.inject(TranslateService).use('ar');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h2').textContent.trim()).toBe('تحليل الأسعار');
    expect(fixture.nativeElement.querySelector('.note').textContent).toContain('أجور النقل');
  });
});
