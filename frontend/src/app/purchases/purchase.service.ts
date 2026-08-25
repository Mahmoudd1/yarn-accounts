import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  QuickPurchaseRequest,
  QuickPurchaseResponse,
  YarnPurchase,
  YarnPurchaseRequest,
} from './purchase.model';

@Injectable({ providedIn: 'root' })
export class PurchaseService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/api/purchases`;

  getAll(): Observable<YarnPurchase[]> {
    return this.http.get<YarnPurchase[]>(this.baseUrl);
  }

  getById(id: number): Observable<YarnPurchase> {
    return this.http.get<YarnPurchase>(`${this.baseUrl}/${id}`);
  }

  /** One-step entry: creates the supplier/yarn type by name if they are new. */
  quickAdd(request: QuickPurchaseRequest): Observable<QuickPurchaseResponse> {
    return this.http.post<QuickPurchaseResponse>(`${this.baseUrl}/quick`, request);
  }

  create(purchase: YarnPurchaseRequest): Observable<YarnPurchase> {
    return this.http.post<YarnPurchase>(this.baseUrl, purchase);
  }

  update(id: number, purchase: YarnPurchaseRequest): Observable<YarnPurchase> {
    return this.http.put<YarnPurchase>(`${this.baseUrl}/${id}`, purchase);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}
