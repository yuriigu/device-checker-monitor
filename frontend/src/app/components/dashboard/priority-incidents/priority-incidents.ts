import { Component, DestroyRef, Input, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { interval } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BlockState, PriorityIncident } from '../../../models/dashboard.models';

@Component({
  selector: 'app-priority-incidents',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './priority-incidents.html',
})
export class PriorityIncidentsComponent implements OnInit {
  @Input({ required: true }) state!: BlockState<PriorityIncident[]>;
  @Input() selectedPlaceId: number | null = null;

  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly destroyRef = inject(DestroyRef);

  readonly nowMs = signal<number>(Date.now());
  readonly selectedIncident = signal<PriorityIncident | null>(null);

  ngOnInit(): void {
    if (this.isBrowser) {
      interval(30_000)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => this.nowMs.set(Date.now()));
    }
  }

  openDetail(incident: PriorityIncident): void {
    this.selectedIncident.set(incident);
  }

  closeDetail(): void {
    this.selectedIncident.set(null);
  }

  severityLabel(severity: string): string {
    switch (severity) {
      case 'CRITICO':
        return 'Crítico';
      case 'AVISO':
        return 'Aviso';
      case 'INFORMATIVO':
        return 'Informativo';
      default:
        return severity;
    }
  }

  severityBadgeClass(severity: string): string {
    switch (severity) {
      case 'CRITICO':
        return 'border-red-500/30 bg-red-500/15 text-red-300';
      case 'AVISO':
        return 'border-amber-500/30 bg-amber-500/15 text-amber-300';
      case 'INFORMATIVO':
      default:
        return 'border-slate-600/50 bg-slate-800/80 text-slate-300';
    }
  }

  formatRelativeTime(iso: string): string {
    const openedMs = new Date(iso).getTime();
    const diffMinutes = Math.max(0, Math.floor((this.nowMs() - openedMs) / 60_000));
    if (diffMinutes < 1) {
      return 'Agora';
    }
    if (diffMinutes < 60) {
      return `Há ${diffMinutes} min`;
    }
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) {
      return `Há ${diffHours} h`;
    }
    const diffDays = Math.floor(diffHours / 24);
    return `Há ${diffDays} d`;
  }

  formatExactDateTime(iso: string): string {
    return new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(iso));
  }
}
