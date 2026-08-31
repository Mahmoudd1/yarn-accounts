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
import { PaymentService } from '../payment.service';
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
  selector: 'app-payment-form',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, NumericInput],
  templateUrl: './payment-form.html',
  styleUrl: './payment-form.css',
})
export class PaymentForm implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly paymentService = inject(PaymentService);
  private readonly supplierService = inject(SupplierService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly suppliers = signal<Supplier[]>([]);
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly isEditMode = signal(false);

  private paymentId: number | null = null;

  protected readonly form = this.fb.group({
    supplierId: this.fb.control<number | null>(null, [Validators.required]),
    amount: this.fb.control<number | null>(null, [Validators.required, positive]),
    paymentDate: this.fb.nonNullable.control<string>('', [Validators.required]),
    method: this.fb.nonNullable.control<string>(''),
    notes: this.fb.nonNullable.control<string>(''),
  });

  ngOnInit(): void {
    this.supplierService.getAll().subscribe({
      next: (suppliers) => this.suppliers.set(suppliers),
      error: () => this.errorMessage.set('payments.loadSuppliersError'),
    });

    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.paymentId = Number(idParam);
      this.isEditMode.set(true);
      this.paymentService.getById(this.paymentId).subscribe({
        next: (payment) =>
          this.form.patchValue({
            supplierId: payment.supplierId,
            amount: payment.amount,
            paymentDate: payment.paymentDate,
            method: payment.method ?? '',
            notes: payment.notes ?? '',
          }),
        error: () => this.errorMessage.set('payments.loadOneError'),
      });
      return;
    }

    // "Record payment" from a supplier row arrives with the supplier pre-selected.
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
      paymentDate: value.paymentDate,
      method: value.method.trim() || undefined,
      notes: value.notes.trim() || undefined,
    };

    const request$ =
      this.isEditMode() && this.paymentId !== null
        ? this.paymentService.update(this.paymentId, payload)
        : this.paymentService.create(payload);

    request$.subscribe({
      next: () => this.router.navigate(['/payments']),
      error: (error) => {
        this.errorMessage.set(
          apiErrorMessage(error, 'payments.saveError'),
        );
        this.submitting.set(false);
      },
    });
  }
}
