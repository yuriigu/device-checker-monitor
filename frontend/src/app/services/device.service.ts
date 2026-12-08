import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root',
})

export class DeviceService {
  private readonly http = inject(HttpClient);

  private readonly apiUrl = `${environment.apiUrl}/devices`;

  constructor() {}

  createDevice(deviceData: any): Observable<any> {
    return this.http.post<any>(this.apiUrl, deviceData);
  }

  getDevices(): Observable<any> {
    return this.http.get<any>(this.apiUrl);
  }

  deleteDevice(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  getDevice(id: number): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/${id}`);
  }

  updateDevice(id: number, data: any): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/${id}`, data);
  }
}
