import { Component, HostListener, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map, startWith, exhaustMap } from 'rxjs';
import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID } from '@angular/core';

import { AuthService } from './services/auth.service';
import { SidebarComponent } from './components/sidebar/sidebar.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [SidebarComponent, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class AppComponent {
  title = 'dcm-web';
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly platformId = inject(PLATFORM_ID);
  readonly sidebarCollapsed = signal(false);
  readonly mobileSidebarOpen = signal(false);

  readonly showSidebar = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects !== '/login'),
      startWith(this.router.url !== '/login'),
    ),
    { initialValue: this.router.url !== '/login' }
  );

  constructor() {
    // Try to refresh token on app initialization if user is authenticated
    this.tryRefreshTokenOnInit();
  }

  toggleSidebar(): void {
    if (this.isMobileViewport()) {
      this.mobileSidebarOpen.update((open) => !open);
      return;
    }
    this.sidebarCollapsed.update((collapsed) => !collapsed);
  }

  closeMobileSidebar(): void {
    this.mobileSidebarOpen.set(false);
  }

  sidebarToggleLabel(): string {
    if (this.isMobileViewport()) {
      return this.mobileSidebarOpen() ? 'Fechar menu de navegação' : 'Abrir menu de navegação';
    }
    return this.sidebarCollapsed() ? 'Expandir menu lateral' : 'Recolher menu lateral';
  }

  sidebarExpanded(): boolean {
    return this.isMobileViewport() ? this.mobileSidebarOpen() : !this.sidebarCollapsed();
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    if (!this.isMobileViewport()) {
      this.closeMobileSidebar();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closeMobileSidebar();
  }

  private isMobileViewport(): boolean {
    return isPlatformBrowser(this.platformId)
      && window.matchMedia('(max-width: 1023px)').matches;
  }

  private tryRefreshTokenOnInit(): void {
    if (this.authService.isAuthenticated()) {
      this.authService.refreshTokenIfNeeded().subscribe({
        next: (refreshed) => {
          console.log('Token refresh result:', refreshed);
        },
        error: (error) => {
          console.error('Token refresh failed on init:', error);
        },
      });
    }
  }
}