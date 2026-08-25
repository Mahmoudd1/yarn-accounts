import { Component, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { apiErrorMessage } from '../../core/api-error';
import { Supplier, SupplierBalance } from '../supplier.model';
import { SupplierService } from '../supplier.service';

@Component({
  selector: 'app-supplier-list',
  imports: [RouterLink, DecimalPipe, TranslatePipe],
  templateUrl: './supplier-list.html',
  styleUrl: './supplier-list.css',
})
export class SupplierList implements OnInit {
  private readonly supplierService = inject(SupplierService);
  private readonly translate = inject(TranslateService);

  protected readonly suppliers = signal<Supplier[]>([]);
  protected readonly balances = signal<Map<number, SupplierBalance>>(new Map());
  protected readonly loading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.errorMessage.set(null);
    this.supplierService.getAll().subscribe({
      next: (suppliers) => {
        this.suppliers.set(suppliers);
        this.loading.set(false);
        this.loadBalances(suppliers);
      },
      error: () => {
        this.errorMessage.set('suppliers.loadError');
        this.loading.set(false);
      },
    });
  }

  balanceOf(supplier: Supplier): SupplierBalance | undefined {
    return supplier.id === undefined ? undefined : this.balances().get(supplier.id);
  }

  remove(supplier: Supplier): void {
    if (supplier.id === undefined) {
      return;
    }
    if (!confirm(this.translate.instant('suppliers.deleteConfirm', { name: supplier.name }))) {
      return;
    }
    this.errorMessage.set(null);
    this.supplierService.delete(supplier.id).subscribe({
      next: () => this.load(),
      error: (error) => this.errorMessage.set(apiErrorMessage(error, 'suppliers.deleteError')),
    });
  }

  /**
   * Balances are computed per supplier by the API, so fetch them alongside the
   * list. A failed balance leaves that row blank rather than breaking the table.
   */
  private loadBalances(suppliers: Supplier[]): void {
    const withIds = suppliers.filter((supplier): supplier is Supplier & { id: number } => supplier.id !== undefined);
    if (withIds.length === 0) {
      this.balances.set(new Map());
      return;
    }

    forkJoin(
      withIds.map((supplier) =>
        this.supplierService.getBalance(supplier.id).pipe(catchError(() => of(null))),
      ),
    ).subscribe((results) => {
      const balances = new Map<number, SupplierBalance>();
      results.forEach((balance, index) => {
        if (balance) {
          balances.set(withIds[index].id, balance);
        }
      });
      this.balances.set(balances);
    });
  }
}
