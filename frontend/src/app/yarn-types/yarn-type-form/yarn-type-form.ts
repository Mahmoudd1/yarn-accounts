import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { apiErrorMessage } from '../../core/api-error';
import { YarnTypeService } from '../yarn-type.service';

@Component({
  selector: 'app-yarn-type-form',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe],
  templateUrl: './yarn-type-form.html',
  styleUrl: './yarn-type-form.css',
})
export class YarnTypeForm implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly yarnTypeService = inject(YarnTypeService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly isEditMode = signal(false);

  private yarnTypeId: number | null = null;

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
    defaultUnit: [''],
    notes: [''],
  });

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.yarnTypeId = Number(idParam);
      this.isEditMode.set(true);
      this.yarnTypeService.getById(this.yarnTypeId).subscribe({
        next: (yarnType) =>
          this.form.patchValue({
            name: yarnType.name ?? '',
            defaultUnit: yarnType.defaultUnit ?? '',
            notes: yarnType.notes ?? '',
          }),
        error: () => this.errorMessage.set('yarnTypes.loadOneError'),
      });
    }
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);
    const value = this.form.getRawValue();

    const request$ =
      this.isEditMode() && this.yarnTypeId !== null
        ? this.yarnTypeService.update(this.yarnTypeId, value)
        : this.yarnTypeService.create(value);

    request$.subscribe({
      next: () => this.router.navigate(['/yarn-types']),
      error: (error) => {
        this.errorMessage.set(
          apiErrorMessage(error, 'yarnTypes.saveError'),
        );
        this.submitting.set(false);
      },
    });
  }
}
