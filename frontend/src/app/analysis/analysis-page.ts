import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { apiErrorMessage } from '../core/api-error';
import { SupplierPriceStats, YarnTypeAnalysis } from './analysis.model';
import { AnalysisService } from './analysis.service';

/**
 * Price comparison across suppliers, per yarn type.
 *
 * Opens as an overview of every yarn type with its cheapest supplier; selecting
 * one expands the full supplier comparison for it.
 */
@Component({
  selector: 'app-analysis-page',
  imports: [RouterLink, DecimalPipe, DatePipe, TranslatePipe],
  templateUrl: './analysis-page.html',
  styleUrl: './analysis-page.css',
})
export class AnalysisPage implements OnInit {
  private readonly analysisService = inject(AnalysisService);
  private readonly route = inject(ActivatedRoute);

  protected readonly rows = signal<YarnTypeAnalysis[]>([]);
  protected readonly loading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly selectedId = signal<number | null>(null);
  protected readonly suppliers = signal<SupplierPriceStats[]>([]);
  protected readonly suppliersLoading = signal(false);

  protected readonly selected = computed(() =>
    this.rows().find((row) => row.yarnTypeId === this.selectedId()) ?? null,
  );

  /** Types nobody has bought yet: listed apart, since they have nothing to compare. */
  protected readonly purchased = computed(() => this.rows().filter((row) => row.purchaseCount > 0));
  protected readonly neverPurchased = computed(() =>
    this.rows().filter((row) => row.purchaseCount === 0),
  );

  /** Spread between the cheapest and dearest supplier, i.e. what switching is worth. */
  protected spread(row: YarnTypeAnalysis): number | null {
    if (row.minUnitPrice === null || row.maxUnitPrice === null || row.supplierCount < 2) {
      return null;
    }
    return row.maxUnitPrice - row.minUnitPrice;
  }

  ngOnInit(): void {
    this.load();
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.select(Number(idParam));
    }
  }

  load(): void {
    this.loading.set(true);
    this.errorMessage.set(null);
    this.analysisService.getYarnTypeAnalysis().subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.loading.set(false);
      },
      error: (error) => {
        this.errorMessage.set(apiErrorMessage(error, 'analysis.loadError'));
        this.loading.set(false);
      },
    });
  }

  protected select(yarnTypeId: number): void {
    if (this.selectedId() === yarnTypeId) {
      this.selectedId.set(null);
      this.suppliers.set([]);
      return;
    }

    this.selectedId.set(yarnTypeId);
    this.suppliersLoading.set(true);
    this.analysisService.getSuppliersFor(yarnTypeId).subscribe({
      next: (suppliers) => {
        this.suppliers.set(suppliers);
        this.suppliersLoading.set(false);
      },
      error: (error) => {
        this.errorMessage.set(apiErrorMessage(error, 'analysis.loadError'));
        this.suppliersLoading.set(false);
      },
    });
  }
}
