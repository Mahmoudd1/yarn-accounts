import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { SupplierService } from '../supplier.service';

@Component({
  selector: 'app-supplier-form',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe],
  templateUrl: './supplier-form.html',
  styleUrl: './supplier-form.css',
})
export class SupplierForm implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly supplierService = inject(SupplierService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly isEditMode = signal(false);

  private supplierId: number | null = null;

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
    phone: [''],
    address: [''],
    notes: [''],
  });

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.supplierId = Number(idParam);
      this.isEditMode.set(true);
      this.supplierService.getById(this.supplierId).subscribe({
        next: (supplier) =>
          this.form.patchValue({
            name: supplier.name ?? '',
            phone: supplier.phone ?? '',
            address: supplier.address ?? '',
            notes: supplier.notes ?? '',
          }),
        error: () => this.errorMessage.set('suppliers.loadOneError'),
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
      this.isEditMode() && this.supplierId !== null
        ? this.supplierService.update(this.supplierId, value)
        : this.supplierService.create(value);

    request$.subscribe({
      next: () => this.router.navigate(['/suppliers']),
      error: () => {
        this.errorMessage.set('suppliers.saveError');
        this.submitting.set(false);
      },
    });
  }
}
