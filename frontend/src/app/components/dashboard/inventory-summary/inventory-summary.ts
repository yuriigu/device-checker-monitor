import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BlockState, InventorySummary } from '../../../models/dashboard.models';
import { getCategoryColor } from '../dashboard.tokens';

@Component({
  selector: 'app-inventory-summary',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './inventory-summary.html',
})
export class InventorySummaryComponent {
  @Input({ required: true }) state!: BlockState<InventorySummary>;

  categoryColor(index: number): string {
    return getCategoryColor(index);
  }

  barWidthPercent(count: number, total: number): number {
    if (total <= 0 || count <= 0) {
      return 0;
    }
    return Math.min(100, Math.round((count / total) * 1000) / 10);
  }

  formatNumber(value: number): string {
    return new Intl.NumberFormat('pt-BR').format(value);
  }

  formatShare(count: number, total: number): string {
    const pct = this.barWidthPercent(count, total);
    return (
      new Intl.NumberFormat('pt-BR', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 1,
      }).format(pct) + '%'
    );
  }

  formatSyncDate(iso: string | null): string {
    if (!iso) {
      return 'Sincronização indisponível';
    }
    return new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(iso));
  }
}
