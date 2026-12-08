import { Injectable, computed, inject, signal } from '@angular/core';
import { Place, LocationTreeRow } from '../models/place.models';
import { PlaceApiService } from './place-api.service';

export type LocationStatusFilter = 'ALL' | 'ONLINE' | 'OFFLINE';

@Injectable()
export class LocationsFacade {
  private readonly placeApi = inject(PlaceApiService);

  readonly places = signal<Place[]>([]);
  readonly selectedLocationId = signal<number | null>(null);
  readonly statusFilter = signal<LocationStatusFilter>('ALL');
  readonly parentFilterId = signal<number | null>(null);
  readonly searchQuery = signal('');
  readonly expandedLocationIds = signal<Set<number>>(new Set());
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly isSaving = signal(false);

  readonly selectedLocation = computed(
    () => this.places().find((place) => place.id === this.selectedLocationId()) ?? null
  );

  readonly visiblePlaces = computed(() => {
    const allPlaces = this.places();
    const query = this.searchQuery().trim().toLocaleLowerCase();
    const parentId = this.parentFilterId();
    const status = this.statusFilter();
    const eligible = new Set<number>();

    for (const place of allPlaces) {
      if (parentId !== null && !this.isInSubtree(place, parentId, allPlaces)) {
        continue;
      }
      if (status !== 'ALL' && place.status !== status) {
        continue;
      }
      if (query && !this.matchesSearch(place, query)) {
        continue;
      }
      eligible.add(place.id);
    }

    for (const id of [...eligible]) {
      let current = allPlaces.find((place) => place.id === id);
      while (current?.parentId !== null && current?.parentId !== undefined) {
        const parent = allPlaces.find((place) => place.id === current?.parentId);
        if (!parent || (parentId !== null && !this.isInSubtree(parent, parentId, allPlaces))) {
          break;
        }
        eligible.add(parent.id);
        current = parent;
      }
    }

    return allPlaces
      .filter((place) => eligible.has(place.id))
      .sort((a, b) => a.fullPath.localeCompare(b.fullPath));
  });

  readonly treeRows = computed<LocationTreeRow[]>(() => {
    const places = this.visiblePlaces();
    const visibleIds = new Set(places.map((place) => place.id));
    const childrenByParent = new Map<number, Place[]>();
    for (const place of places) {
      if (place.parentId === null) {
        continue;
      }
      const children = childrenByParent.get(place.parentId) ?? [];
      children.push(place);
      childrenByParent.set(place.parentId, children);
    }

    const rows: LocationTreeRow[] = [];
    const expanded = this.expandedLocationIds();
    const visit = (place: Place, depth: number): void => {
      rows.push({ place, depth });
      if (!expanded.has(place.id)) {
        return;
      }
      for (const child of childrenByParent.get(place.id) ?? []) {
        visit(child, depth + 1);
      }
    };

    const roots = places.filter((place) => place.parentId === null || !visibleIds.has(place.parentId));
    for (const root of roots) {
      visit(root, 0);
    }
    return rows;
  });

  readonly visibleSummary = computed(() => {
    const places = this.visiblePlaces();
    return {
      locations: places.length,
      onlineLocations: places.filter((place) => place.status === 'ONLINE').length,
      offlineLocations: places.filter((place) => place.status === 'OFFLINE').length,
      devices: places.reduce((total, place) => total + place.deviceCount, 0),
    };
  });

  load(): void {
    this.isLoading.set(true);
    this.loadError.set(null);
    this.placeApi.getPlaces().subscribe({
      next: (places) => {
        this.places.set(places);
        this.isLoading.set(false);
        const selected = this.selectedLocationId();
        if (selected !== null && !places.some((place) => place.id === selected)) {
          this.selectedLocationId.set(null);
        }
        this.clearSelectionIfHidden();
      },
      error: () => {
        this.loadError.set('Não foi possível carregar os locais. Tente novamente.');
        this.isLoading.set(false);
      },
    });
  }

  refresh(): void {
    this.placeApi.getPlaces().subscribe({
      next: (places) => {
        this.places.set(places);
        this.loadError.set(null);
        this.clearSelectionIfHidden();
      },
      error: () => {
        this.loadError.set('Não foi possível atualizar os locais. Os dados exibidos podem estar desatualizados.');
      },
    });
  }

  setSearchQuery(query: string): void {
    this.searchQuery.set(query);
    this.clearSelectionIfHidden();
  }

  selectLocation(id: number): void {
    this.selectedLocationId.set(id);
    const placeById = new Map(this.places().map((place) => [place.id, place]));
    const ancestors = new Set(this.expandedLocationIds());
    let current = placeById.get(id);
    while (current?.parentId !== null && current?.parentId !== undefined) {
      ancestors.add(current.parentId);
      current = placeById.get(current.parentId);
    }
    this.expandedLocationIds.set(ancestors);
  }

  setStatusFilter(status: LocationStatusFilter): void {
    this.statusFilter.set(status);
    this.clearSelectionIfHidden();
  }

  setParentFilter(parentId: number | null): void {
    this.parentFilterId.set(parentId);
    this.clearSelectionIfHidden();
  }

  toggleExpanded(id: number): void {
    this.expandedLocationIds.update((expanded) => {
      const next = new Set(expanded);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  upsertPlace(place: Place): void {
    this.places.update((places) => {
      const index = places.findIndex((candidate) => candidate.id === place.id);
      if (index === -1) {
        return [...places, place];
      }
      return places.map((candidate) => candidate.id === place.id ? place : candidate);
    });
  }

  isExpanded(id: number): boolean {
    return this.expandedLocationIds().has(id);
  }

  hasChildren(id: number): boolean {
    return this.places().some((place) => place.parentId === id);
  }

  private isInSubtree(place: Place, rootId: number, places: Place[]): boolean {
    let current: Place | undefined = place;
    while (current) {
      if (current.id === rootId) {
        return true;
      }
      current = places.find((candidate) => candidate.id === current?.parentId);
    }
    return false;
  }

  private clearSelectionIfHidden(): void {
    const selected = this.selectedLocationId();
    if (selected !== null && !this.visiblePlaces().some((place) => place.id === selected)) {
      this.selectedLocationId.set(null);
    }
  }

  private matchesSearch(place: Place, query: string): boolean {
    const address = place.address
      ? `${place.address.street} ${place.address.number ?? ''} ${place.address.city} ${place.address.state} ${place.address.zipCode ?? ''}`
      : '';
    const fields = [place.name, place.fullPath, place.cidr, address];
    return fields.some((field) => field.toLocaleLowerCase().includes(query))
      || place.devices.some((device) =>
        `${device.name} ${device.ipAddress}`.toLocaleLowerCase().includes(query)
      );
  }

  removePlace(id: number): void {
    this.places.update((places) => places.filter((place) => place.id !== id));
    this.expandedLocationIds.update((ids) => {
      const next = new Set(ids);
      next.delete(id);
      return next;
    });

    if (this.selectedLocationId() === id) {
      this.selectedLocationId.set(null);
    }
    if (this.parentFilterId() === id) {
      this.setParentFilter(null);
    }
  }
}
