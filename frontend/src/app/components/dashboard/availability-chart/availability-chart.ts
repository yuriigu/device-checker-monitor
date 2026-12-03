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
import { Chart, ChartConfiguration, registerables } from 'chart.js';
import { AvailabilitySeries, BlockState } from '../../../models/dashboard.models';
import { DASHBOARD_COLORS } from '../dashboard.tokens';

Chart.register(...registerables);

@Component({
  selector: 'app-availability-chart',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './availability-chart.html',
})
export class AvailabilityChartComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input({ required: true }) state!: BlockState<AvailabilitySeries>;

  @ViewChild('chartCanvas') canvasRef?: ElementRef<HTMLCanvasElement>;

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

  formatPercent(value: number | null | undefined): string {
    if (value === null || value === undefined) {
      return '—';
    }
    return (
      new Intl.NumberFormat('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(value) + '%'
    );
  }

  private renderChart(): void {
    if (!this.isBrowser) {
      return;
    }

    const data = this.state?.data;
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas || !data || data.samples.length === 0) {
      this.chart?.destroy();
      this.chart = null;
      return;
    }

    const labels = data.samples.map((s) => this.formatAxisTime(s.timestamp, data.period));
    const values = data.samples.map((s) => (s.collected ? s.availabilityPercent : null));
    const slaLine = data.samples.map(() => data.slaTarget);

    // Mapeia eventos para o ponto temporal mais próximo no eixo
    const eventPoints: (number | null)[] = data.samples.map(() => null);
    const eventDetails = new Map<number, string>();

    for (const ev of data.events) {
      const evMs = new Date(ev.occurredAt).getTime();
      let closestIdx = -1;
      let minDiff = Infinity;
      data.samples.forEach((s, idx) => {
        const diff = Math.abs(new Date(s.timestamp).getTime() - evMs);
        if (diff < minDiff) {
          minDiff = diff;
          closestIdx = idx;
        }
      });
      if (closestIdx >= 0) {
        const yVal = values[closestIdx] ?? data.slaTarget;
        eventPoints[closestIdx] = yVal;
        eventDetails.set(closestIdx, `${ev.title} (${ev.severity})`);
      }
    }

    const minSample = data.minPercent ?? 95;
    const yMin = Math.max(0, Math.floor(Math.min(minSample, data.slaTarget) - 1));

    const config: ChartConfiguration<'line'> = {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Disponibilidade (%)',
            data: values,
            borderColor: DASHBOARD_COLORS.success,
            backgroundColor: DASHBOARD_COLORS.successArea,
            borderWidth: 2,
            fill: true,
            tension: 0.28,
            spanGaps: false,
            pointRadius: 2,
            pointHoverRadius: 5,
            pointBackgroundColor: DASHBOARD_COLORS.success,
          },
          {
            label: 'Meta SLA (%)',
            data: slaLine,
            borderColor: DASHBOARD_COLORS.accent,
            borderDash: [6, 4],
            borderWidth: 1.5,
            fill: false,
            pointRadius: 0,
            pointHoverRadius: 0,
          },
          {
            label: 'Eventos',
            data: eventPoints,
            borderColor: DASHBOARD_COLORS.danger,
            backgroundColor: DASHBOARD_COLORS.danger,
            showLine: false,
            pointRadius: 6,
            pointHoverRadius: 8,
            pointStyle: 'triangle',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false,
        },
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
            callbacks: {
              label: (ctx) => {
                if (ctx.datasetIndex === 2) {
                  const detail = eventDetails.get(ctx.dataIndex);
                  return detail ? `Evento: ${detail}` : '';
                }
                if (ctx.parsed.y === null || ctx.parsed.y === undefined) {
                  return `${ctx.dataset.label}: Sem coleta`;
                }
                return `${ctx.dataset.label}: ${this.formatPercent(ctx.parsed.y)}`;
              },
            },
          },
        },
        scales: {
          x: {
            ticks: {
              color: '#94a3b8',
              maxTicksLimit: 8,
              font: { size: 11 },
            },
            grid: {
              color: 'rgba(51, 65, 85, 0.35)',
            },
          },
          y: {
            min: yMin,
            max: 100,
            ticks: {
              color: '#94a3b8',
              font: { size: 11 },
              callback: (val) => `${val}%`,
            },
            grid: {
              color: 'rgba(51, 65, 85, 0.35)',
            },
          },
        },
      },
    };

    this.chart?.destroy();
    this.chart = new Chart(canvas, config);
  }

  private formatAxisTime(iso: string, period: string): string {
    const date = new Date(iso);
    if (period === '24h') {
      return new Intl.DateTimeFormat('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      }).format(date);
    }
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: period === '7d' ? '2-digit' : undefined,
    }).format(date);
  }
}
