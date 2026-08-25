import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { apiErrorMessage } from '../../core/api-error';
import { SupplierService } from '../../suppliers/supplier.service';
import { Refund } from '../refund.model';
import { RefundService } from '../refund.service';

type Scope = 'all' | 'supplier';

@Component({
  selector: 'app-refund-list',
  imports: [RouterLink, DatePipe, DecimalPipe, TranslatePipe],
  templateUrl: './refund-list.html',
  styleUrl: './refund-list.css',
})
export class RefundList implements OnInit {
  private readonly refundService = inject(RefundService);
  private readonly supplierService = inject(SupplierService);
  private readonly route = inject(ActivatedRoute);
  private readonly translate = inject(TranslateService);

  protected readonly refunds = signal<Refund[]>([]);
  protected readonly loading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly scope = signal<Scope>('all');
  protected readonly filterName = signal<string | null>(null);

  /** Key + params so the translate pipe can re-render it on a language change. */
  protected readonly headingKey = computed(() => {
    if (this.scope() !== 'supplier') {
      return 'refunds.title';
    }
    return this.filterName() !== null ? 'refunds.titleForSupplier' : 'refunds.titleForSupplierGeneric';
  });

  protected readonly headingParams = computed(() => ({ name: this.filterName() ?? '' }));

  protected readonly backLink = computed(() => (this.scope() === 'supplier' ? '/suppliers' : null));

  /** Pre-selects the supplier when adding from a supplier-scoped list. */
  protected readonly addLinkParams = computed(() =>
    this.scope() === 'supplier' && this.filterId !== null ? { supplierId: this.filterId } : {},
  );

  protected readonly total = computed(() =>
    this.refunds().reduce((sum, refund) => sum + (refund.amount ?? 0), 0),
  );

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

    const request$: Observable<Refund[]> =
      this.scope() === 'supplier' && this.filterId !== null
        ? this.supplierService.getRefunds(this.filterId)
        : this.refundService.getAll();

    request$.subscribe({
      next: (refunds) => {
        this.refunds.set(refunds);
        this.loading.set(false);
      },
      error: (error) => {
        this.errorMessage.set(apiErrorMessage(error, 'refunds.loadError'));
        this.loading.set(false);
      },
    });
  }

  remove(refund: Refund): void {
    if (refund.id === undefined) {
      return;
    }
    if (!confirm(this.translate.instant('refunds.deleteConfirm'))) {
      return;
    }
    this.errorMessage.set(null);
    this.refundService.delete(refund.id).subscribe({
      next: () => this.load(),
      error: (error) => this.errorMessage.set(apiErrorMessage(error, 'refunds.deleteError')),
    });
  }

  private loadFilterName(): void {
    if (this.scope() !== 'supplier' || this.filterId === null) {
      return;
    }
    this.supplierService.getById(this.filterId).subscribe({
      next: (supplier) => this.filterName.set(supplier.name),
      error: () => this.filterName.set(null),
    });
  }
}
