import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { NameAvailabilityResponse, Place, PlaceRequest } from '../models/place.models';

@Injectable({ providedIn: 'root' })
export class PlaceApiService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/places`;

  getPlaces(): Observable<Place[]> {
    return this.http.get<Place[]>(this.apiUrl);
  }

  createPlace(request: PlaceRequest): Observable<Place> {
    return this.http.post<Place>(this.apiUrl, request);
  }

  updatePlace(id: number, request: PlaceRequest): Observable<Place> {
    return this.http.put<Place>(`${this.apiUrl}/${id}`, request);
  }

  deletePlace(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  checkNameAvailability(name: string, excludeId: number | null): Observable<NameAvailabilityResponse> {
    let params = new HttpParams().set('name', name);
    if (excludeId !== null) {
      params = params.set('excludeId', excludeId);
    }
    return this.http.get<NameAvailabilityResponse>(`${this.apiUrl}/name-availability`, { params });
  }
}
