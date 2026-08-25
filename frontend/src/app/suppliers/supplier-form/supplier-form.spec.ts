import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { SupplierForm } from './supplier-form';
import { SupplierService } from '../supplier.service';
import { TranslateService } from '@ngx-translate/core';
import { loadTestTranslations, provideTestTranslate } from '../../testing/translate-testing';

@Component({ template: '' })
class StubSuppliersPage {}

describe('SupplierForm', () => {
  let createSpy: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    createSpy = vi.fn().mockReturnValue(of({ id: 1, name: 'x' }));

    await TestBed.configureTestingModule({
      imports: [SupplierForm],
      providers: [
        provideRouter([{ path: 'suppliers', component: StubSuppliersPage }]),
        provideTestTranslate(),
        { provide: SupplierService, useValue: { create: createSpy, getById: () => of({}) } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => null } } } },
      ],
    }).compileComponents();

    loadTestTranslations(TestBed.inject(TranslateService));
  });

  it('blocks submit and does not call the API when name is blank', () => {
    const fixture = TestBed.createComponent(SupplierForm);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component['form'].controls.name.value).toBe('');
    component.submit();

    expect(createSpy).not.toHaveBeenCalled();
    expect(component['form'].controls.name.touched).toBe(true);
    expect(component['form'].invalid).toBe(true);
  });

  it('calls create when name is filled in', () => {
    const fixture = TestBed.createComponent(SupplierForm);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component['form'].controls.name.setValue('Acme Corp');
    component.submit();

    expect(createSpy).toHaveBeenCalledTimes(1);
  });
});
