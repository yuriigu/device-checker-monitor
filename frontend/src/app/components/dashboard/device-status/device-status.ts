import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  PLATFORM_ID,
  SimpleChanges,
  ViewChild,
  inject,
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Chart, ChartConfiguration, registerables } from 'chart.js';
import { BlockState, DeviceStatusSummary } from '../../../models/dashboard.models';
import { DASHBOARD_COLORS } from '../dashboard.tokens';

Chart.register(...registerables);

@Component({
  selector: 'app-device-status',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './device-status.html',
})
export class DeviceStatusComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input({ required: true }) state!: BlockState<DeviceStatusSummary>;
  @Input() selectedPlaceId: number | null = null;

  @ViewChild('donutCanvas') canvasRef?: ElementRef<HTMLCanvasElement>;

  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private chart: Chart | null = null;
  private viewReady = false;

  ngAfterViewInit(): void {
    this.viewReady = true;
    this.renderChart();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['state'] && this.viewReady) {
      this.renderChart();
    }
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
    this.chart = null;
  }

  formatPercent(value: number): string {
    return (
      new Intl.NumberFormat('pt-BR', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }).format(value) + '%'
    );
  }

  formatNumber(value: number): string {
    return new Intl.NumberFormat('pt-BR').format(value);
  }

  private renderChart(): void {
    if (!this.isBrowser) {
      return;
    }

    const data = this.state?.data;
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas || !data || data.total === 0) {
      this.chart?.destroy();
      this.chart = null;
      return;
    }

    const config: ChartConfiguration<'doughnut'> = {
      type: 'doughnut',
      data: {
        labels: ['Online', 'Atenção', 'Offline', 'Sem coleta'],
        datasets: [
          {
            data: [data.online, data.warning, data.offline, data.unknown],
            backgroundColor: [
              DASHBOARD_COLORS.success,
              DASHBOARD_COLORS.warning,
              DASHBOARD_COLORS.danger,
              DASHBOARD_COLORS.neutral,
            ],
            borderColor: DASHBOARD_COLORS.donutBorder,
            borderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '72%',
        plugins: {
          legend: {
            display: false,
          },
          tooltip: {
            backgroundColor: '#0f172a',
            borderColor: '#334155',
            borderWidth: 1,
            titleColor: '#f8fafc',
            bodyColor: '#cbd5e1',
          },
        },
      },
    };

    this.chart?.destroy();
    this.chart = new Chart(canvas, config);
  }
}
