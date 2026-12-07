import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  AuthorizedPlace,
  AvailabilitySeries,
  DashboardPeriod,
  DashboardSummary,
  DeviceStatusSummary,
  InventorySummary,
  PriorityIncident,
} from '../models/dashboard.models';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class DashboardApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/dashboard`;

  getAuthorizedPlaces(): Observable<AuthorizedPlace[]> {
    return this.http.get<AuthorizedPlace[]>(`${this.baseUrl}/places`);
  }

  getSummary(placeId: number | null, period: DashboardPeriod): Observable<DashboardSummary> {
    const params = this.buildParams(placeId, period);
    return this.http.get<DashboardSummary>(`${this.baseUrl}/summary`, { params });
  }

  getAvailability(placeId: number | null, period: DashboardPeriod): Observable<AvailabilitySeries> {
    const params = this.buildParams(placeId, period);
    return this.http.get<AvailabilitySeries>(`${this.baseUrl}/availability`, { params });
  }

  getDeviceStatus(placeId: number | null): Observable<DeviceStatusSummary> {
    const params = this.buildParams(placeId);
    return this.http.get<DeviceStatusSummary>(`${this.baseUrl}/device-status`, { params });
  }

  getPriorityIncidents(placeId: number | null, limit = 5): Observable<PriorityIncident[]> {
    let params = this.buildParams(placeId);
    params = params.set('limit', String(limit));
    return this.http.get<PriorityIncident[]>(`${this.baseUrl}/incidents`, { params });
  }

  getInventorySummary(placeId: number | null): Observable<InventorySummary> {
    const params = this.buildParams(placeId);
    return this.http.get<InventorySummary>(`${this.baseUrl}/inventory`, { params });
  }

  private buildParams(placeId: number | null, period?: DashboardPeriod): HttpParams {
    let params = new HttpParams();
    if (placeId !== null) {
      params = params.set('placeId', String(placeId));
    }
    if (period) {
      params = params.set('period', period);
    }
    return params;
  }
}
