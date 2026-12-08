import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DeviceService } from '../../services/device.service';
import { UserService } from '../../services/user.service';
import { RulesService } from '../../services/rules.service';
import { RouterLink } from '@angular/router';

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

@Component({
  selector: 'app-inventory',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './inventory.html',
  styleUrl: './inventory.css',
})
export class InventoryComponent implements OnInit {
  private readonly deviceService = inject(DeviceService);
  private readonly userService = inject(UserService);
  private readonly rulesService = inject(RulesService);

  deviceCount = computed(() => this.devices().length);
  userCount = computed(() => this.users().length);
  ruleCount = computed(() => this.rules().length);
  criticalRuleCount = computed(
    () => this.rules().filter((rule) => rule.severity === 'CRITICO').length,
  );

  rules = signal<RuleSummary[]>([]);
  devices = signal<DeviceSummary[]>([]);
  users = signal<UserSummary[]>([]);
  errorMessage = signal('');
  ngOnInit(): void {
    this.loadDevices();
    this.loadUsers();
    this.loadRules();
  }

  loadDevices(): void {
    this.deviceService.getDevices().subscribe({
      next: (data: DeviceSummary[]) => this.devices.set(data),
      error: (err: unknown) => console.error('Erro ao carregar dispositivos:', err),
    });
  }

  deleteDevice(device: DeviceSummary): void {
    if (!window.confirm(`Excluir o dispositivo "${device.name}"?`)) return;

    this.errorMessage.set('');
    this.deviceService.deleteDevice(device.id).subscribe({
      next: () => this.devices.update((items) => items.filter((item) => item.id !== device.id)),
      error: (err: unknown) => {
        console.error('Erro ao excluir dispositivo:', err);
        this.errorMessage.set('Não foi possível excluir o dispositivo.');
      },
    });
  }

  loadUsers(): void {
    this.userService.findAll().subscribe({
      next: (data: UserSummary[]) => this.users.set(data),
      error: (err: unknown) => console.error('Erro ao carregar usuários:', err),
    });
  }

  deleteUser(user: UserSummary): void {
    if (!window.confirm(`Excluir o usuário "${user.name}"?`)) return;

    this.errorMessage.set('');
    this.userService.deleteUser(user.id).subscribe({
      next: () => this.users.update((items) => items.filter((item) => item.id !== user.id)),
      error: (err: unknown) => {
        console.error('Erro ao excluir usuário:', err);
        this.errorMessage.set('Não foi possível excluir o usuário.');
      },
    });
  }

  loadRules(): void {
    this.rulesService.getRules().subscribe({
      next: (data) => this.rules.set(data),
      error: (err: unknown) => console.error('Erro ao carregar regras:', err),
    });
  }

  deleteRule(rule: RuleSummary): void {
    if (!window.confirm(`Excluir a regra "${rule.name}"?`)) return;

    this.errorMessage.set('');
    this.rulesService.deleteRule(rule.id).subscribe({
      next: () => this.rules.update((items) => items.filter((item) => item.id !== rule.id)),
      error: (err: unknown) => {
        console.error('Erro ao excluir regra:', err);
        this.errorMessage.set('Não foi possível excluir a regra.');
      },
    });
  }
}
