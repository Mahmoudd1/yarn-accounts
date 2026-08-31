import { Component, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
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
import { YarnType } from '../../yarn-types/yarn-type.model';
import { YarnTypeService } from '../../yarn-types/yarn-type.service';
import { PurchaseService } from '../purchase.service';
import { NumericInput } from '../../shared/numeric-input';

/** Quantity must be strictly positive; Validators.min(0) would let 0 through. */
function positive(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  if (value === null || value === '') {
    return null;
  }
  return Number(value) > 0 ? null : { positive: true };
}

@Component({
  selector: 'app-purchase-form',
  imports: [ReactiveFormsModule, RouterLink, DecimalPipe, TranslatePipe, NumericInput],
  templateUrl: './purchase-form.html',
  styleUrl: './purchase-form.css',
})
export class PurchaseForm implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly purchaseService = inject(PurchaseService);
  private readonly supplierService = inject(SupplierService);
  private readonly yarnTypeService = inject(YarnTypeService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly suppliers = signal<Supplier[]>([]);
  protected readonly yarnTypes = signal<YarnType[]>([]);
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly isEditMode = signal(false);
  protected readonly totalCost = signal(0);

  private purchaseId: number | null = null;

  protected readonly form = this.fb.group({
    supplierId: this.fb.control<number | null>(null, [Validators.required]),
    yarnTypeId: this.fb.control<number | null>(null, [Validators.required]),
    colorOrLot: this.fb.nonNullable.control<string>(''),
    quantity: this.fb.control<number | null>(null, [Validators.required, positive]),
    unitPrice: this.fb.control<number | null>(null, [Validators.required, Validators.min(0)]),
    transportFee: this.fb.control<number | null>(0, [Validators.min(0)]),
    purchaseDate: this.fb.nonNullable.control<string>('', [Validators.required]),
    notes: this.fb.nonNullable.control<string>(''),
  });

  constructor() {
    this.form.valueChanges.subscribe(() => this.recomputeTotal());
  }

  ngOnInit(): void {
    this.supplierService.getAll().subscribe({
      next: (suppliers) => this.suppliers.set(suppliers),
      error: () => this.errorMessage.set('payments.loadSuppliersError'),
    });
    this.yarnTypeService.getAll().subscribe({
      next: (yarnTypes) => this.yarnTypes.set(yarnTypes),
      error: () => this.errorMessage.set('yarnTypes.loadError'),
    });

    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.purchaseId = Number(idParam);
      this.isEditMode.set(true);
      this.purchaseService.getById(this.purchaseId).subscribe({
        next: (purchase) =>
          this.form.patchValue({
            supplierId: purchase.supplierId,
            yarnTypeId: purchase.yarnTypeId,
            colorOrLot: purchase.colorOrLot ?? '',
            quantity: purchase.quantity,
            unitPrice: purchase.unitPrice,
            transportFee: purchase.transportFee ?? 0,
            purchaseDate: purchase.purchaseDate,
            notes: purchase.notes ?? '',
          }),
        error: () => this.errorMessage.set('purchases.loadOneError'),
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

    const payload = {
      supplierId: Number(value.supplierId),
      yarnTypeId: Number(value.yarnTypeId),
      colorOrLot: value.colorOrLot.trim() || undefined,
      quantity: Number(value.quantity),
      unitPrice: Number(value.unitPrice),
      transportFee: Number(value.transportFee ?? 0),
      purchaseDate: value.purchaseDate,
      notes: value.notes.trim() || undefined,
    };

    const request$ =
      this.isEditMode() && this.purchaseId !== null
        ? this.purchaseService.update(this.purchaseId, payload)
        : this.purchaseService.create(payload);

    request$.subscribe({
      next: () => this.router.navigate(['/purchases']),
      error: (error) => {
        this.errorMessage.set(
          apiErrorMessage(error, 'purchases.saveError'),
        );
        this.submitting.set(false);
      },
    });
  }

  private recomputeTotal(): void {
    const { quantity, unitPrice, transportFee } = this.form.getRawValue();
    const total = (Number(quantity) || 0) * (Number(unitPrice) || 0) + (Number(transportFee) || 0);
    this.totalCost.set(total);
  }
}
