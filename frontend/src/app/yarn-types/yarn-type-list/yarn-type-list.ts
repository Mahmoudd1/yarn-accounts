import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { apiErrorMessage } from '../../core/api-error';
import { YarnType } from '../yarn-type.model';
import { YarnTypeService } from '../yarn-type.service';

@Component({
  selector: 'app-yarn-type-list',
  imports: [RouterLink, TranslatePipe],
  templateUrl: './yarn-type-list.html',
  styleUrl: './yarn-type-list.css',
})
export class YarnTypeList implements OnInit {
  private readonly yarnTypeService = inject(YarnTypeService);
  private readonly translate = inject(TranslateService);

  protected readonly yarnTypes = signal<YarnType[]>([]);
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
      },
      error: () => {
        this.errorMessage.set('yarnTypes.loadError');
        this.loading.set(false);
      },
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
