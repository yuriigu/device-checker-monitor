import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AuthorizedPlace, DashboardPeriod } from '../../../models/dashboard.models';

@Component({
  selector: 'app-dashboard-filters',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './dashboard-filters.html',
})
export class DashboardFiltersComponent {
  @Input() places: AuthorizedPlace[] = [];
  @Input() selectedPlaceId: number | null = null;
  @Input() selectedPeriod: DashboardPeriod = '24h';
  @Input() lastUpdatedAt: Date | null = null;
  @Input() isRefreshing = false;
  @Input() isStale = false;
  @Input() placesError: string | null = null;

  @Output() placeChange = new EventEmitter<number | null>();
  @Output() periodChange = new EventEmitter<DashboardPeriod>();
  @Output() refresh = new EventEmitter<void>();

  readonly periods: { value: DashboardPeriod; label: string; description: string }[] = [
    { value: '24h', label: 'Últimas 24h', description: 'Janela móvel de 24 horas' },
    { value: '7d', label: 'Últimos 7 dias', description: 'Janela móvel de 7 dias' },
    { value: '30d', label: 'Últimos 30 dias', description: 'Janela móvel de 30 dias' },
  ];

  onPlaceSelect(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.placeChange.emit(value === '' ? null : Number(value));
  }

  onPeriodSelect(period: DashboardPeriod): void {
    this.periodChange.emit(period);
  }

  formatLastUpdated(date: Date | null): string {
    if (!date) {
      return 'Sem registro recente';
    }
    return new Intl.DateTimeFormat('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(date);
  }
}
