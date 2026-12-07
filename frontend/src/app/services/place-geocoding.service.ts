import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, of, switchMap, tap, timeout, timer } from 'rxjs';
import { GeocodedAddress } from '../models/place.models';

interface NominatimResult {
  display_name: string;
  lat: string;
  lon: string;
}

@Injectable({ providedIn: 'root' })
export class PlaceGeocodingService {
  private readonly http = inject(HttpClient);
  private readonly cache = new Map<string, GeocodedAddress[]>();
  private lastRequestAt = 0;

  searchAddress(query: string): Observable<GeocodedAddress[]> {
    const normalized = query.trim().toLocaleLowerCase();
    const cached = this.cache.get(normalized);
    if (cached) {
      return of(cached);
    }

    const delay = Math.max(0, 1000 - (Date.now() - this.lastRequestAt));
    const params = new HttpParams()
      .set('q', query.trim())
      .set('format', 'jsonv2')
      .set('limit', '5');

    return timer(delay).pipe(
      switchMap(() => {
        this.lastRequestAt = Date.now();
        return this.http.get<NominatimResult[]>('https://nominatim.openstreetmap.org/search', { params })
          .pipe(timeout({ first: 10_000 }));
      }),
      map((results) => results.flatMap((result) => {
        const latitude = Number(result.lat);
        const longitude = Number(result.lon);
        return Number.isFinite(latitude) && Number.isFinite(longitude)
          ? [{ label: result.display_name, latitude, longitude }]
          : [];
      })),
      tap((results) => this.cache.set(normalized, results))
    );
  }
}
