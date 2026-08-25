import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Payment } from '../payments/payment.model';
import { YarnPurchase } from '../purchases/purchase.model';
import { Refund } from '../refunds/refund.model';
import {
  Supplier,
  SupplierBalance,
  SupplierHistoryEntry,
  SupplierYarnTypeTotal,
} from './supplier.model';

@Injectable({ providedIn: 'root' })
export class SupplierService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/api/suppliers`;

  getAll(): Observable<Supplier[]> {
    return this.http.get<Supplier[]>(this.baseUrl);
  }

  getById(id: number): Observable<Supplier> {
    return this.http.get<Supplier>(`${this.baseUrl}/${id}`);
  }

  getPurchases(id: number): Observable<YarnPurchase[]> {
    return this.http.get<YarnPurchase[]>(`${this.baseUrl}/${id}/purchases`);
  }

  getPayments(id: number): Observable<Payment[]> {
    return this.http.get<Payment[]>(`${this.baseUrl}/${id}/payments`);
  }

  getRefunds(id: number): Observable<Refund[]> {
    return this.http.get<Refund[]>(`${this.baseUrl}/${id}/refunds`);
  }

  getBalance(id: number): Observable<SupplierBalance> {
    return this.http.get<SupplierBalance>(`${this.baseUrl}/${id}/balance`);
  }

  getHistory(id: number): Observable<SupplierHistoryEntry[]> {
    return this.http.get<SupplierHistoryEntry[]>(`${this.baseUrl}/${id}/history`);
  }

  getYarnTypeTotals(id: number): Observable<SupplierYarnTypeTotal[]> {
    return this.http.get<SupplierYarnTypeTotal[]>(`${this.baseUrl}/${id}/yarn-totals`);
  }

  create(supplier: Supplier): Observable<Supplier> {
    return this.http.post<Supplier>(this.baseUrl, supplier);
  }

  update(id: number, supplier: Supplier): Observable<Supplier> {
    return this.http.put<Supplier>(`${this.baseUrl}/${id}`, supplier);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}
