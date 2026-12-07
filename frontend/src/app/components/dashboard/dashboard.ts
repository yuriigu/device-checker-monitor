import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DashboardFacade } from '../../services/dashboard.facade';
import { DashboardFiltersComponent } from './dashboard-filters/dashboard-filters';
import { MetricCardComponent, MetricCardTone } from './metric-card/metric-card';
import { AvailabilityChartComponent } from './availability-chart/availability-chart';
import { DeviceStatusComponent } from './device-status/device-status';
import { PriorityIncidentsComponent } from './priority-incidents/priority-incidents';
import { InventorySummaryComponent } from './inventory-summary/inventory-summary';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    DashboardFiltersComponent,
    MetricCardComponent,
    AvailabilityChartComponent,
    DeviceStatusComponent,
    PriorityIncidentsComponent,
    InventorySummaryComponent,
  ],
  providers: [DashboardFacade],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class DashboardComponent implements OnInit {
  readonly facade = inject(DashboardFacade);

  ngOnInit(): void {
    this.facade.init();
  }

  formatNumber(value: number | null | undefined): string | null {
    if (value === null || value === undefined) {
      return null;
    }
    return new Intl.NumberFormat('pt-BR').format(value);
  }

  formatPercent(value: number | null | undefined): string | null {
    if (value === null || value === undefined) {
      return null;
    }
    return (
      new Intl.NumberFormat('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(value) + '%'
    );
  }

  devicesSubtitle(): string {
    const data = this.facade.summary().data;
    if (!data) {
      return 'Sem dados de cadastro no recorte';
    }
    const added = this.formatNumber(data.devicesAddedThisMonth) ?? '0';
    return `+${added} adicionado(s) neste mês`;
  }

  availabilitySubtitle(): string {
    const data = this.facade.summary().data;
    if (!data || data.availabilityVariationPp === null) {
      return 'Sem base comparativa no período anterior';
    }
    const sign = data.availabilityVariationPp > 0 ? '+' : '';
    const formatted = new Intl.NumberFormat('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(data.availabilityVariationPp);
    return `${sign}${formatted} p.p. vs. período anterior`;
  }

  availabilityTone(): MetricCardTone {
    const pct = this.facade.summary().data?.availabilityPercent;
    if (pct === null || pct === undefined) {
      return 'neutral';
    }
    if (pct >= 99.5) {
      return 'success';
    }
    if (pct >= 98.0) {
      return 'warning';
    }
    return 'danger';
  }

  alertsSubtitle(): string {
    const data = this.facade.summary().data;
    if (!data) {
      return 'Sem dados de alertas';
    }
    return `${data.openAlertsCritical} críticos · ${data.openAlertsWarning} avisos · ${data.openAlertsInfo} informativos`;
  }

  alertsTone(): MetricCardTone {
    const data = this.facade.summary().data;
    if (!data) {
      return 'neutral';
    }
    if (data.openAlertsCritical > 0) {
      return 'danger';
    }
    if (data.openAlertsWarning > 0) {
      return 'warning';
    }
    return 'success';
  }

  ticketsSubtitle(): string {
    const data = this.facade.summary().data;
    if (!data) {
      return 'Sem dados de tickets';
    }
    if (data.ticketsInProgress === 0 || data.ticketsSlaCompliancePercent === null) {
      return 'Nenhum ticket em atendimento no momento';
    }
    const sla = new Intl.NumberFormat('pt-BR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }).format(data.ticketsSlaCompliancePercent);
    return `${sla}% dentro do prazo de SLA`;
  }
}
