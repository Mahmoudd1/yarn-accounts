import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { SupplierPriceStats, YarnTypeAnalysis } from './analysis.model';

@Injectable({ providedIn: 'root' })
export class AnalysisService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/api/analysis`;

  getYarnTypeAnalysis(): Observable<YarnTypeAnalysis[]> {
    return this.http.get<YarnTypeAnalysis[]>(`${this.baseUrl}/yarn-types`);
  }

  getSuppliersFor(yarnTypeId: number): Observable<SupplierPriceStats[]> {
    return this.http.get<SupplierPriceStats[]>(`${this.baseUrl}/yarn-types/${yarnTypeId}/suppliers`);
  }
}
