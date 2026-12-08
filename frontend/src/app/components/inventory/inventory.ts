import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DeviceService } from '../../services/device.service';
import { UserService } from '../../services/user.service';
import { RulesService } from '../../services/rules.service';

export interface DeviceSummary {
  id: number;
  name: string;
  ipAddress: string;
  brandName: string;
  modelName: string | null;
  placeName: string;
}

export interface RuleSummary {
  id: number;
  name: string;
  occurrence: string;
  severity: string;
}

export interface UserSummary {
  id: number;
  name: string;
  email: string;
  role: string;
}

export interface ReportsSummary {
  criticalAlerts: number;
  offlineDevices: number;
  reportsGenerated: number;
  uptime: string;
}

@Component({
  selector: 'app-inventory',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './inventory.html',
  styleUrl: './inventory.css',
})
export class InventoryComponent implements OnInit {
  private readonly deviceService = inject(DeviceService);
  private readonly userService = inject(UserService);
  private readonly rulesService = inject(RulesService);

  rules = signal<RuleSummary[]>([]);
  devices = signal<DeviceSummary[]>([]);
  users = signal<UserSummary[]>([]);
  reports = signal<ReportsSummary>({
    criticalAlerts: 0,
    offlineDevices: 0,
    reportsGenerated: 0,
    uptime: '0%',
  });

  ngOnInit(): void {
    this.loadDevices();
    this.loadUsers();
    this.loadReports();
    this.loadRules();
  }

  loadDevices(): void {
    this.deviceService.getDevices().subscribe({
      next: (data: DeviceSummary[]) => this.devices.set(data ?? []),
      error: (err: unknown) => console.error('Erro ao carregar dispositivos:', err),
    });
  }

  loadUsers(): void {
    this.userService.findAll().subscribe({
      next: (data: UserSummary[]) => this.users.set(data ?? []),
      error: (err: unknown) => console.error('Erro ao carregar usuários:', err),
    });
  }

  loadReports(): void {
    this.reports.set({
      criticalAlerts: 3,
      offlineDevices: 2,
      reportsGenerated: 15,
      uptime: '99.8%',
    });
  }

  loadRules(): void {
    this.rulesService.getRules().subscribe({
      next: (data: RuleSummary[]) => this.rules.set(data ?? []),
      error: (err: unknown) => console.error('Erro ao carregar regras:', err),
    });
  }
}
