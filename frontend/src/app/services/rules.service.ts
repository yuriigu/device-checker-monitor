import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class RulesService {
  private readonly http = inject(HttpClient);

  private readonly apiUrl = `${environment.apiUrl}/rules`;

  constructor() {}

  createRule(ruleData: any): Observable<any> {
    return this.http.post<any>(this.apiUrl, ruleData);
  }

  getRules(): Observable<RuleSummary[]> {
    return this.http.get<RuleSummary[]>(this.apiUrl);
  }

  getRule(id: number): Observable<RuleSummary> {
    return this.http.get<RuleSummary>(`${this.apiUrl}/${id}`);
  }

  updateRule(id: number, data: Omit<RuleSummary, 'id'>): Observable<RuleSummary> {
    return this.http.put<RuleSummary>(`${this.apiUrl}/${id}`, data);
  }

  deleteRule(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}

export interface RuleSummary{
  id: number;
  name: string;
  occurrence: string;
  severity: string;
  applyToAll: boolean;
  requester: string;
}


