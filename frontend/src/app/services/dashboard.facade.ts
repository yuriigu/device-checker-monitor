import { DestroyRef, Injectable, PLATFORM_ID, WritableSignal, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable, Subject, Subscription, catchError, forkJoin, map, merge, of, switchMap, tap, timer } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DashboardApiService } from './dashboard-api.service';
import {
  AuthorizedPlace,
  AvailabilitySeries,
  BlockState,
  DashboardPeriod,
  DashboardSummary,
  DeviceStatusSummary,
  InventorySummary,
  PriorityIncident,
  createInitialBlockState,
} from '../models/dashboard.models';

export const AUTO_REFRESH_INTERVAL_MS = 30_000;

@Injectable()
export class DashboardFacade {
  private readonly api = inject(DashboardApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private readonly trigger$ = new Subject<'filter' | 'manual'>();
  private cycleSubscription: Subscription | null = null;

  readonly places = signal<AuthorizedPlace[]>([]);
  readonly placesError = signal<string | null>(null);
  readonly selectedPlaceId = signal<number | null>(null);
  readonly selectedPeriod = signal<DashboardPeriod>('24h');

  readonly summary = signal<BlockState<DashboardSummary>>(createInitialBlockState());
  readonly availability = signal<BlockState<AvailabilitySeries>>(createInitialBlockState());
  readonly deviceStatus = signal<BlockState<DeviceStatusSummary>>(createInitialBlockState());
  readonly incidents = signal<BlockState<PriorityIncident[]>>(createInitialBlockState());
  readonly inventory = signal<BlockState<InventorySummary>>(createInitialBlockState());

  readonly lastUpdatedAt = signal<Date | null>(null);
  readonly isRefreshing = signal<boolean>(false);

  readonly hasAnyError = computed(() =>
    Boolean(
      this.summary().error ||
        this.availability().error ||
        this.deviceStatus().error ||
        this.incidents().error ||
        this.inventory().error
    )
  );

  readonly isStale = computed(() =>
    Boolean(
      this.summary().stale ||
        this.availability().stale ||
        this.deviceStatus().stale ||
        this.incidents().stale ||
        this.inventory().stale
    )
  );

  init(): void {
    const query = this.route.snapshot.queryParamMap;
    const rawPlace = query.get('placeId');
    const rawPeriod = query.get('period');

    if (rawPlace && !Number.isNaN(Number(rawPlace))) {
      this.selectedPlaceId.set(Number(rawPlace));
    }
    if (rawPeriod === '24h' || rawPeriod === '7d' || rawPeriod === '30d') {
      this.selectedPeriod.set(rawPeriod);
    }

    if (!this.isBrowser) {
      return;
    }

    this.loadAuthorizedPlaces();
    this.startAutoRefreshCycle();
  }

  setPlaceId(placeId: number | null): void {
    if (this.selectedPlaceId() === placeId) {
      return;
    }
    this.selectedPlaceId.set(placeId);
    this.syncQueryParams();
    this.trigger$.next('filter');
  }

  setPeriod(period: DashboardPeriod): void {
    if (this.selectedPeriod() === period) {
      return;
    }
    this.selectedPeriod.set(period);
    this.syncQueryParams();
    this.trigger$.next('filter');
  }

  refreshNow(): void {
    this.trigger$.next('manual');
  }

  private loadAuthorizedPlaces(): void {
    this.api
      .getAuthorizedPlaces()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => {
          this.places.set(list);
          this.placesError.set(null);
          const current = this.selectedPlaceId();
          if (current !== null && !list.some((p) => p.id === current)) {
            this.selectedPlaceId.set(null);
            this.syncQueryParams();
            this.trigger$.next('filter');
          }
        },
        error: () => {
          this.placesError.set('Não foi possível carregar as unidades autorizadas.');
        },
      });
  }

  private startAutoRefreshCycle(): void {
    this.cycleSubscription?.unsubscribe();

    const periodic$ = merge(
      of('auto' as const),
      timer(AUTO_REFRESH_INTERVAL_MS, AUTO_REFRESH_INTERVAL_MS).pipe(map(() => 'auto' as const))
    );
    this.cycleSubscription = merge(periodic$, this.trigger$)
      .pipe(
        tap((reason) => {
          this.markLoadingOrRefreshing(reason === 'filter');
        }),
        switchMap(() => {
          const placeId = this.selectedPlaceId();
          const period = this.selectedPeriod();

          return forkJoin({
            summary: this.wrapBlock(this.api.getSummary(placeId, period), 'Não foi possível carregar os indicadores.'),
            availability: this.wrapBlock(
              this.api.getAvailability(placeId, period),
              'Não foi possível carregar a disponibilidade da rede.'
            ),
            deviceStatus: this.wrapBlock(
              this.api.getDeviceStatus(placeId),
              'Não foi possível carregar o estado dos dispositivos.'
            ),
            incidents: this.wrapBlock(
              this.api.getPriorityIncidents(placeId, 5),
              'Não foi possível carregar os incidentes prioritários.'
            ),
            inventory: this.wrapBlock(
              this.api.getInventorySummary(placeId),
              'Não foi possível carregar o inventário por categoria.'
            ),
          });
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((results) => {
        this.applyBlockResult(this.summary, results.summary);
        this.applyBlockResult(this.availability, results.availability);
        this.applyBlockResult(this.deviceStatus, results.deviceStatus);
        this.applyBlockResult(this.incidents, results.incidents);
        this.applyBlockResult(this.inventory, results.inventory);

        const anySucceeded = Object.values(results).some((r) => r.ok);
        if (anySucceeded) {
          this.lastUpdatedAt.set(new Date());
        }
        this.isRefreshing.set(false);
      });
  }

  private markLoadingOrRefreshing(isFilterChange: boolean): void {
    this.isRefreshing.set(true);
    this.markState(this.summary, isFilterChange);
    this.markState(this.availability, isFilterChange);
    this.markState(this.deviceStatus, isFilterChange);
    this.markState(this.incidents, isFilterChange);
    this.markState(this.inventory, isFilterChange);
  }

  private markState<T>(stateSignal: WritableSignal<BlockState<T>>, isFilterChange: boolean): void {
    stateSignal.update((prev) => ({
      ...prev,
      loading: prev.data === null || isFilterChange,
      refreshing: prev.data !== null && !isFilterChange,
      error: null,
    }));
  }

  private wrapBlock<T>(obs$: Observable<T>, errorMessage: string) {
    return obs$.pipe(
      map((data) => ({ ok: true as const, data })),
      catchError(() => of({ ok: false as const, error: errorMessage }))
    );
  }

  private applyBlockResult<T>(
    stateSignal: WritableSignal<BlockState<T>>,
    result: { ok: true; data: T } | { ok: false; error: string }
  ): void {
    if (result.ok) {
      stateSignal.set({
        data: result.data,
        loading: false,
        refreshing: false,
        error: null,
        stale: false,
      });
    } else {
      stateSignal.update((prev) => ({
        data: prev.data,
        loading: false,
        refreshing: false,
        error: result.error,
        stale: prev.data !== null,
      }));
    }
  }

  private syncQueryParams(): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        placeId: this.selectedPlaceId() ?? null,
        period: this.selectedPeriod(),
      },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
