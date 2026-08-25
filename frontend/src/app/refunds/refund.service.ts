import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Refund, RefundRequest } from './refund.model';

@Injectable({ providedIn: 'root' })
export class RefundService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = 'http://localhost:8080/api/refunds';

  getAll(): Observable<Refund[]> {
    return this.http.get<Refund[]>(this.baseUrl);
  }

  getById(id: number): Observable<Refund> {
    return this.http.get<Refund>(`${this.baseUrl}/${id}`);
  }

  create(refund: RefundRequest): Observable<Refund> {
    return this.http.post<Refund>(this.baseUrl, refund);
  }

  update(id: number, refund: RefundRequest): Observable<Refund> {
    return this.http.put<Refund>(`${this.baseUrl}/${id}`, refund);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}
