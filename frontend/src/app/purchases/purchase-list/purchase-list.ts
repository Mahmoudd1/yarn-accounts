import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { apiErrorMessage } from '../../core/api-error';
import { SupplierService } from '../../suppliers/supplier.service';
import { YarnTypeService } from '../../yarn-types/yarn-type.service';
import { YarnPurchase } from '../purchase.model';
import { PurchaseService } from '../purchase.service';

type Scope = 'all' | 'supplier' | 'yarnType';

@Component({
  selector: 'app-purchase-list',
  imports: [RouterLink, DatePipe, DecimalPipe, TranslatePipe],
  templateUrl: './purchase-list.html',
  styleUrl: './purchase-list.css',
})
export class PurchaseList implements OnInit {
  private readonly purchaseService = inject(PurchaseService);
  private readonly supplierService = inject(SupplierService);
  private readonly yarnTypeService = inject(YarnTypeService);
  private readonly route = inject(ActivatedRoute);
  private readonly translate = inject(TranslateService);

  protected readonly purchases = signal<YarnPurchase[]>([]);
  protected readonly loading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly scope = signal<Scope>('all');
  protected readonly filterName = signal<string | null>(null);

  /**
   * A key plus params rather than a pre-built string: the translate pipe then
   * re-renders the heading when the language changes, with no reload.
   */
  protected readonly headingKey = computed(() => {
    const named = this.filterName() !== null;
    switch (this.scope()) {
      case 'supplier':
        return named ? 'purchases.titleForSupplier' : 'purchases.titleForSupplierGeneric';
      case 'yarnType':
        return named ? 'purchases.titleForYarnType' : 'purchases.titleForYarnTypeGeneric';
      default:
        return 'purchases.title';
    }
  });

  protected readonly headingParams = computed(() => ({ name: this.filterName() ?? '' }));

  /** Where the "Back" link goes, depending on how the list was reached. */
  protected readonly backLink = computed(() => {
    switch (this.scope()) {
      case 'supplier':
        return '/suppliers';
      case 'yarnType':
        return '/yarn-types';
      default:
        return null;
    }
  });

  protected readonly total = computed(() =>
    this.purchases().reduce((sum, purchase) => sum + (purchase.totalCost ?? 0), 0),
  );

  /**
   * Quantity and spend per yarn type for the rows on screen. Quantities are only
   * summed within a yarn type, never across them: different types are measured
   * in different units, so a combined quantity would be meaningless.
   */
  protected readonly totalsByYarnType = computed(() => {
    const totals = new Map<string, { yarnType: string; quantity: number; cost: number; count: number }>();
    for (const purchase of this.purchases()) {
      const key = purchase.yarnTypeName ?? '';
      const row = totals.get(key) ?? { yarnType: key, quantity: 0, cost: 0, count: 0 };
      row.quantity += Number(purchase.quantity) || 0;
      row.cost += Number(purchase.totalCost) || 0;
      row.count += 1;
      totals.set(key, row);
    }
    return [...totals.values()].sort((a, b) => a.yarnType.localeCompare(b.yarnType));
  });

  /** Only worth showing the breakdown when more than one type is listed. */
  protected readonly showYarnTypeTotals = computed(() => this.totalsByYarnType().length > 1);

  private filterId: number | null = null;

  ngOnInit(): void {
    this.scope.set((this.route.snapshot.data['scope'] as Scope) ?? 'all');
    const idParam = this.route.snapshot.paramMap.get('id');
    this.filterId = idParam ? Number(idParam) : null;
    this.loadFilterName();
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    let request$: Observable<YarnPurchase[]>;
    if (this.scope() === 'supplier' && this.filterId !== null) {
      request$ = this.supplierService.getPurchases(this.filterId);
    } else if (this.scope() === 'yarnType' && this.filterId !== null) {
      request$ = this.yarnTypeService.getPurchases(this.filterId);
    } else {
      request$ = this.purchaseService.getAll();
    }

    request$.subscribe({
      next: (purchases) => {
        this.purchases.set(purchases);
        this.loading.set(false);
      },
      error: (error) => {
        this.errorMessage.set(apiErrorMessage(error, 'purchases.loadError'));
        this.loading.set(false);
      },
    });
  }

  remove(purchase: YarnPurchase): void {
    if (purchase.id === undefined) {
      return;
    }
    if (!confirm(this.translate.instant('purchases.deleteConfirm'))) {
      return;
    }
    this.errorMessage.set(null);
    this.purchaseService.delete(purchase.id).subscribe({
      next: () => this.load(),
      error: (error) => this.errorMessage.set(apiErrorMessage(error, 'purchases.deleteError')),
    });
  }

  private loadFilterName(): void {
    if (this.filterId === null) {
      return;
    }
    if (this.scope() === 'supplier') {
      this.supplierService.getById(this.filterId).subscribe({
        next: (supplier) => this.filterName.set(supplier.name),
        error: () => this.filterName.set(null),
      });
    } else if (this.scope() === 'yarnType') {
      this.yarnTypeService.getById(this.filterId).subscribe({
        next: (yarnType) => this.filterName.set(yarnType.name),
        error: () => this.filterName.set(null),
      });
    }
  }
}
