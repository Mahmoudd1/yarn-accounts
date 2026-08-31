import { Component, OnInit, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { apiErrorMessage } from '../../core/api-error';
import { Supplier } from '../../suppliers/supplier.model';
import { SupplierService } from '../../suppliers/supplier.service';
import { RefundService } from '../refund.service';
import { NumericInput } from '../../shared/numeric-input';

/** Amount must be strictly positive; Validators.min(0) would let 0 through. */
function positive(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  if (value === null || value === '') {
    return null;
  }
  return Number(value) > 0 ? null : { positive: true };
}

@Component({
  selector: 'app-refund-form',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, NumericInput],
  templateUrl: './refund-form.html',
  styleUrl: './refund-form.css',
})
export class RefundForm implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly refundService = inject(RefundService);
  private readonly supplierService = inject(SupplierService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly suppliers = signal<Supplier[]>([]);
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly isEditMode = signal(false);

  private refundId: number | null = null;

  protected readonly form = this.fb.group({
    supplierId: this.fb.control<number | null>(null, [Validators.required]),
    amount: this.fb.control<number | null>(null, [Validators.required, positive]),
    refundDate: this.fb.nonNullable.control<string>('', [Validators.required]),
    reason: this.fb.nonNullable.control<string>(''),
    notes: this.fb.nonNullable.control<string>(''),
  });

  ngOnInit(): void {
    this.supplierService.getAll().subscribe({
      next: (suppliers) => this.suppliers.set(suppliers),
      error: () => this.errorMessage.set('refunds.loadSuppliersError'),
    });

    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.refundId = Number(idParam);
      this.isEditMode.set(true);
      this.refundService.getById(this.refundId).subscribe({
        next: (refund) =>
          this.form.patchValue({
            supplierId: refund.supplierId,
            amount: refund.amount,
            refundDate: refund.refundDate,
            reason: refund.reason ?? '',
            notes: refund.notes ?? '',
          }),
        error: () => this.errorMessage.set('refunds.loadOneError'),
      });
      return;
    }

    // "Record refund" from a supplier row arrives with the supplier pre-selected.
    const supplierIdParam = this.route.snapshot.queryParamMap.get('supplierId');
    if (supplierIdParam) {
      this.form.patchValue({ supplierId: Number(supplierIdParam) });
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

    const payload = {
      supplierId: Number(value.supplierId),
      amount: Number(value.amount),
      refundDate: value.refundDate,
      reason: value.reason.trim() || undefined,
      notes: value.notes.trim() || undefined,
    };

    const request$ =
      this.isEditMode() && this.refundId !== null
        ? this.refundService.update(this.refundId, payload)
        : this.refundService.create(payload);

    request$.subscribe({
      next: () => this.router.navigate(['/refunds']),
      error: (error) => {
        this.errorMessage.set(
          apiErrorMessage(error, 'refunds.saveError'),
        );
        this.submitting.set(false);
      },
    });
  }
}
