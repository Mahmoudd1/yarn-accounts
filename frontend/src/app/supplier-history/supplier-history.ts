import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { apiErrorMessage } from '../core/api-error';
import {
  HistoryEntryType,
  SupplierBalance,
  SupplierHistoryEntry,
  SupplierYarnTypeTotal,
} from '../suppliers/supplier.model';
import { SupplierService } from '../suppliers/supplier.service';

const ALL_TYPES: readonly HistoryEntryType[] = ['PURCHASE', 'PAYMENT', 'REFUND'];

@Component({
  selector: 'app-supplier-history',
  imports: [RouterLink, DatePipe, DecimalPipe, FormsModule, TranslatePipe],
  templateUrl: './supplier-history.html',
  styleUrl: './supplier-history.css',
})
export class SupplierHistory implements OnInit {
  private readonly supplierService = inject(SupplierService);
  private readonly route = inject(ActivatedRoute);

  protected readonly entries = signal<SupplierHistoryEntry[]>([]);
  protected readonly balance = signal<SupplierBalance | null>(null);
  protected readonly yarnTypeTotals = signal<SupplierYarnTypeTotal[]>([]);
  protected readonly loading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly types = ALL_TYPES;
  protected readonly fromDate = signal('');
  protected readonly toDate = signal('');
  protected readonly selectedTypes = signal<HistoryEntryType[]>([...ALL_TYPES]);

  private supplierId: number | null = null;

  /**
   * Filtering happens on the rendered rows only. The running balance is left as
   * the server computed it over the full ledger, so a filtered view still shows
   * each row's true account position rather than a recomputed partial one.
   */
  protected readonly visibleEntries = computed(() => {
    const from = this.fromDate();
    const to = this.toDate();
    const types = this.selectedTypes();
    return this.entries().filter((entry) => {
      if (from && entry.date < from) {
        return false;
      }
      if (to && entry.date > to) {
        return false;
      }
      return types.includes(entry.type);
    });
  });

  protected readonly isFiltered = computed(
    () => this.visibleEntries().length !== this.entries().length,
  );

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    this.supplierId = idParam ? Number(idParam) : null;
    this.load();
  }

  load(): void {
    if (this.supplierId === null) {
      return;
    }
    this.loading.set(true);
    this.errorMessage.set(null);

    this.supplierService.getHistory(this.supplierId).subscribe({
      next: (entries) => {
        this.entries.set(entries);
        this.loading.set(false);
      },
      error: (error) => {
        this.errorMessage.set(apiErrorMessage(error, 'history.loadError'));
        this.loading.set(false);
      },
    });

    this.supplierService.getBalance(this.supplierId).subscribe({
      next: (balance) => this.balance.set(balance),
      error: () => this.balance.set(null),
    });

    this.supplierService.getYarnTypeTotals(this.supplierId).subscribe({
      next: (totals) => this.yarnTypeTotals.set(totals),
      error: () => this.yarnTypeTotals.set([]),
    });
  }

  protected isTypeSelected(type: HistoryEntryType): boolean {
    return this.selectedTypes().includes(type);
  }

  protected toggleType(type: HistoryEntryType): void {
    const selected = this.selectedTypes();
    this.selectedTypes.set(
      selected.includes(type) ? selected.filter((value) => value !== type) : [...selected, type],
    );
  }

  protected clearFilters(): void {
    this.fromDate.set('');
    this.toDate.set('');
    this.selectedTypes.set([...ALL_TYPES]);
  }

  protected onFromDate(event: Event): void {
    this.fromDate.set((event.target as HTMLInputElement).value);
  }

  protected onToDate(event: Event): void {
    this.toDate.set((event.target as HTMLInputElement).value);
  }
}
