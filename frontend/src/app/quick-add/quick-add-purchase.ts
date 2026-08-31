import { Component, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { apiErrorMessage } from '../core/api-error';
import { QuickPurchaseResponse } from '../purchases/purchase.model';
import { PurchaseService } from '../purchases/purchase.service';
import { ComboBox } from '../shared/combo-box/combo-box';
import { SupplierService } from '../suppliers/supplier.service';
import { YarnTypeService } from '../yarn-types/yarn-type.service';
import { NumericInput } from '../shared/numeric-input';

/** Local calendar date as yyyy-MM-dd (toISOString would shift by timezone). */
function today(): string {
  const now = new Date();
  const month = `${now.getMonth() + 1}`.padStart(2, '0');
  const day = `${now.getDate()}`.padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

function positive(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  if (value === null || value === '') {
    return null;
  }
  return Number(value) > 0 ? null : { positive: true };
}

@Component({
  selector: 'app-quick-add-purchase',
  imports: [ReactiveFormsModule, RouterLink, DecimalPipe, ComboBox, TranslatePipe, NumericInput],
  templateUrl: './quick-add-purchase.html',
  styleUrl: './quick-add-purchase.css',
})
export class QuickAddPurchase implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly purchaseService = inject(PurchaseService);
  private readonly supplierService = inject(SupplierService);
  private readonly yarnTypeService = inject(YarnTypeService);

  protected readonly supplierNames = signal<string[]>([]);
  protected readonly yarnTypeNames = signal<string[]>([]);
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly result = signal<QuickPurchaseResponse | null>(null);
  protected readonly totalCost = signal(0);

  protected readonly form = this.fb.group({
    supplierName: this.fb.nonNullable.control<string>('', [Validators.required]),
    yarnTypeName: this.fb.nonNullable.control<string>('', [Validators.required]),
    purchaseDate: this.fb.nonNullable.control<string>(today(), [Validators.required]),
    quantity: this.fb.control<number | null>(null, [Validators.required, positive]),
    unitPrice: this.fb.control<number | null>(null, [Validators.required, Validators.min(0)]),
    transportFee: this.fb.control<number | null>(0, [Validators.min(0)]),
    amountPaid: this.fb.control<number | null>(0, [Validators.min(0)]),
  });

  constructor() {
    this.form.valueChanges.subscribe(() => this.recomputeTotal());
  }

  ngOnInit(): void {
    this.loadOptions();
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);
    this.result.set(null);
    const value = this.form.getRawValue();

    this.purchaseService
      .quickAdd({
        supplierName: value.supplierName.trim(),
        yarnTypeName: value.yarnTypeName.trim(),
        purchaseDate: value.purchaseDate,
        quantity: Number(value.quantity),
        unitPrice: Number(value.unitPrice),
        transportFee: Number(value.transportFee ?? 0),
        amountPaid: Number(value.amountPaid ?? 0),
      })
      .subscribe({
        next: (response) => {
          this.result.set(response);
          this.submitting.set(false);
          this.resetForNextEntry(value.purchaseDate);
          // Newly created names should be suggestible on the next entry.
          if (response.supplierCreated || response.yarnTypeCreated) {
            this.loadOptions();
          }
        },
        error: (error) => {
          this.errorMessage.set(
            apiErrorMessage(error, 'quickAdd.saveError'),
          );
          this.submitting.set(false);
        },
      });
  }

  /** Clears everything but the date, so a run of entries can be logged quickly. */
  private resetForNextEntry(keepDate: string): void {
    this.form.reset({
      supplierName: '',
      yarnTypeName: '',
      purchaseDate: keepDate,
      quantity: null,
      unitPrice: null,
      transportFee: 0,
      amountPaid: 0,
    });
    this.recomputeTotal();
  }

  private loadOptions(): void {
    this.supplierService.getAll().subscribe({
      next: (suppliers) => this.supplierNames.set(suppliers.map((supplier) => supplier.name)),
      error: () => this.supplierNames.set([]),
    });
    this.yarnTypeService.getAll().subscribe({
      next: (yarnTypes) => this.yarnTypeNames.set(yarnTypes.map((yarnType) => yarnType.name)),
      error: () => this.yarnTypeNames.set([]),
    });
  }

  private recomputeTotal(): void {
    const { quantity, unitPrice, transportFee } = this.form.getRawValue();
    this.totalCost.set(
      (Number(quantity) || 0) * (Number(unitPrice) || 0) + (Number(transportFee) || 0),
    );
  }
}
