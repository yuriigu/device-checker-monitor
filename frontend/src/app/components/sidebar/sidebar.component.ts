import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule, RouterLink, RouterLinkActive],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.css',
  host: {
    '[class.collapsed]': 'collapsed',
  },
})
export class SidebarComponent {
  @Input() collapsed = false;
  @Output() navigationSelected = new EventEmitter<void>();

  private readonly authService = inject(AuthService);
  readonly currentUser = this.authService.currentUser;

  user = {
    name: 'ADM',
    role: 'Administrador',
    initials: 'ADM',
  };

  alertCount = 12;

  constructor() {}

  logout(): void {
    this.authService.logout();
  }
}
