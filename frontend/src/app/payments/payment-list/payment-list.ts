import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { apiErrorMessage } from '../../core/api-error';
import { SupplierService } from '../../suppliers/supplier.service';
import { Payment } from '../payment.model';
import { PaymentService } from '../payment.service';

type Scope = 'all' | 'supplier';

@Component({
  selector: 'app-payment-list',
  imports: [RouterLink, DatePipe, DecimalPipe, TranslatePipe],
  templateUrl: './payment-list.html',
  styleUrl: './payment-list.css',
})
export class PaymentList implements OnInit {
  private readonly paymentService = inject(PaymentService);
  private readonly supplierService = inject(SupplierService);
  private readonly route = inject(ActivatedRoute);
  private readonly translate = inject(TranslateService);

  protected readonly payments = signal<Payment[]>([]);
  protected readonly loading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly scope = signal<Scope>('all');
  protected readonly filterName = signal<string | null>(null);

  /** Key + params so the translate pipe can re-render it on a language change. */
  protected readonly headingKey = computed(() => {
    if (this.scope() !== 'supplier') {
      return 'payments.title';
    }
    return this.filterName() !== null ? 'payments.titleForSupplier' : 'payments.titleForSupplierGeneric';
  });

  protected readonly headingParams = computed(() => ({ name: this.filterName() ?? '' }));

  protected readonly backLink = computed(() => (this.scope() === 'supplier' ? '/suppliers' : null));

  /** Pre-selects the supplier when adding from a supplier-scoped list. */
  protected readonly addLinkParams = computed(() =>
    this.scope() === 'supplier' && this.filterId !== null ? { supplierId: this.filterId } : {},
  );

  protected readonly total = computed(() =>
    this.payments().reduce((sum, payment) => sum + (payment.amount ?? 0), 0),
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

    const request$: Observable<Payment[]> =
      this.scope() === 'supplier' && this.filterId !== null
        ? this.supplierService.getPayments(this.filterId)
        : this.paymentService.getAll();

    request$.subscribe({
      next: (payments) => {
        this.payments.set(payments);
        this.loading.set(false);
      },
      error: (error) => {
        this.errorMessage.set(apiErrorMessage(error, 'payments.loadError'));
        this.loading.set(false);
      },
    });
  }

  remove(payment: Payment): void {
    if (payment.id === undefined) {
      return;
    }
    if (!confirm(this.translate.instant('payments.deleteConfirm'))) {
      return;
    }
    this.errorMessage.set(null);
    this.paymentService.delete(payment.id).subscribe({
      next: () => this.load(),
      error: (error) => this.errorMessage.set(apiErrorMessage(error, 'payments.deleteError')),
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
