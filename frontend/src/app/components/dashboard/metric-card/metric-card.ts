import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

export type MetricCardTone = 'neutral' | 'success' | 'warning' | 'danger';

@Component({
  selector: 'app-metric-card',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './metric-card.html',
})
export class MetricCardComponent {
  @Input({ required: true }) title!: string;
  @Input() primaryValue: string | null = null;
  @Input() subtitle = '';
  @Input() tone: MetricCardTone = 'neutral';
  @Input() icon: 'devices' | 'availability' | 'alerts' | 'tickets' = 'devices';
  @Input() loading = false;
  @Input() refreshing = false;
  @Input() error: string | null = null;
  @Input() stale = false;
  @Input() routeLink: string | null = null;
  @Input() queryParams: Record<string, string | number | null> | null = null;

  get badgeToneClass(): string {
    switch (this.tone) {
      case 'success':
        return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
      case 'warning':
        return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
      case 'danger':
        return 'bg-red-500/15 text-red-400 border-red-500/30';
      default:
        return 'bg-slate-800 text-slate-300 border-slate-700';
    }
  }
}
