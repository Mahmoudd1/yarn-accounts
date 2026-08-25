import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { YarnPurchase } from '../purchases/purchase.model';
import { YarnType } from './yarn-type.model';

@Injectable({ providedIn: 'root' })
export class YarnTypeService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/api/yarn-types`;

  getAll(): Observable<YarnType[]> {
    return this.http.get<YarnType[]>(this.baseUrl);
  }

  getById(id: number): Observable<YarnType> {
    return this.http.get<YarnType>(`${this.baseUrl}/${id}`);
  }

  getPurchases(id: number): Observable<YarnPurchase[]> {
    return this.http.get<YarnPurchase[]>(`${this.baseUrl}/${id}/purchases`);
  }

  create(yarnType: YarnType): Observable<YarnType> {
    return this.http.post<YarnType>(this.baseUrl, yarnType);
  }

  update(id: number, yarnType: YarnType): Observable<YarnType> {
    return this.http.put<YarnType>(`${this.baseUrl}/${id}`, yarnType);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}
