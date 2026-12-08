import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, catchError } from 'rxjs';
import { environment } from '../../environments/environment';

export interface BrandResponse {
  id: number;
  name: string;
}

export interface ModelResponse {
  id: number;
  idBrand: number;
  name: string;
}

export interface RoleResponse {
  id: number;
  name: string;
  description: string;
}

export interface PlaceResponse {
  id: number;
  name: string;
  fullPath?: string;
}

@Injectable({
  providedIn: 'root',
})
export class CatalogService {
  private readonly http = inject(HttpClient);
  private readonly catalogUrl = `${environment.apiUrl}/catalog`;
  private readonly placesUrl = `${environment.apiUrl}/places`;

  getBrands(): Observable<BrandResponse[]> {
    return this.http.get<BrandResponse[]>(`${this.catalogUrl}/brands`).pipe(
      catchError((error) => {
        console.error('Erro ao buscar fabricantes:', error);
        return of([]);
      }),
    );
  }

  getModels(): Observable<ModelResponse[]> {
    return this.http.get<ModelResponse[]>(`${this.catalogUrl}/models`).pipe(
      catchError((error) => {
        console.error('Erro ao buscar modelos:', error);
        return of([]);
      }),
    );
  }

  getRoles(): Observable<RoleResponse[]> {
    return this.http.get<RoleResponse[]>(`${this.catalogUrl}/roles`).pipe(
      catchError((error) => {
        console.error('Erro ao buscar permissões:', error);
        return of([]);
      }),
    );
  }

  getPlaces(): Observable<PlaceResponse[]> {
    return this.http.get<PlaceResponse[]>(this.placesUrl).pipe(
      catchError((error) => {
        console.error('Erro ao buscar localizações:', error);
        return of([]);
      }),
    );
  }
}
