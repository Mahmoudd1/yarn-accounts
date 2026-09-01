import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { DecimalPipe } from '@angular/common';
import { AnalysisService } from '../../analysis/analysis.service';
import { YarnTypeAnalysis } from '../../analysis/analysis.model';
import { apiErrorMessage } from '../../core/api-error';
import { YarnType } from '../yarn-type.model';
import { YarnTypeService } from '../yarn-type.service';

@Component({
  selector: 'app-yarn-type-list',
  imports: [RouterLink, TranslatePipe, DecimalPipe],
  templateUrl: './yarn-type-list.html',
  styleUrl: './yarn-type-list.css',
})
export class YarnTypeList implements OnInit {
  private readonly yarnTypeService = inject(YarnTypeService);
  private readonly translate = inject(TranslateService);
  private readonly analysisService = inject(AnalysisService);

  protected readonly yarnTypes = signal<YarnType[]>([]);
  protected readonly totals = signal<Map<number, YarnTypeAnalysis>>(new Map());
  protected readonly loading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.errorMessage.set(null);
    this.yarnTypeService.getAll().subscribe({
      next: (yarnTypes) => {
        this.yarnTypes.set(yarnTypes);
        this.loading.set(false);
        this.loadTotals();
      },
      error: () => {
        this.errorMessage.set('yarnTypes.loadError');
        this.loading.set(false);
      },
    });
  }

  totalsFor(yarnType: YarnType): YarnTypeAnalysis | undefined {
    return yarnType.id === undefined ? undefined : this.totals().get(yarnType.id);
  }

  /** Purchase totals per type; a failure leaves the columns blank, not the page broken. */
  private loadTotals(): void {
    this.analysisService.getYarnTypeAnalysis().subscribe({
      next: (rows) => this.totals.set(new Map(rows.map((row) => [row.yarnTypeId, row]))),
      error: () => this.totals.set(new Map()),
    });
  }

  remove(yarnType: YarnType): void {
    if (yarnType.id === undefined) {
      return;
    }
    if (!confirm(this.translate.instant('yarnTypes.deleteConfirm', { name: yarnType.name }))) {
      return;
    }
    this.errorMessage.set(null);
    this.yarnTypeService.delete(yarnType.id).subscribe({
      next: () => this.load(),
      error: (error) => this.errorMessage.set(apiErrorMessage(error, 'yarnTypes.deleteError')),
    });
  }
}
