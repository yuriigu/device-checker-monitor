import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  NgZone,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
  inject,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID } from '@angular/core';
import type * as Leaflet from 'leaflet';
import { Place } from '../../models/place.models';

export interface MapFocusCoordinates {
  latitude: number;
  longitude: number;
  label: string;
  version: number;
}

@Component({
  selector: 'app-location-map',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './location-map.html',
  styleUrl: './location-map.css',
})
export class LocationMapComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() places: Place[] = [];
  @Input() selectedLocationId: number | null = null;
  @Input() focusCoordinates: MapFocusCoordinates | null = null;
  @Input() coordinatePickEnabled = false;
  @Output() locationSelected = new EventEmitter<number>();
  @Output() coordinatesPicked = new EventEmitter<{ latitude: number; longitude: number }>();

  @ViewChild('mapElement', { static: true }) private mapElement!: ElementRef<HTMLDivElement>;

  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly zone = inject(NgZone);
  private leaflet: typeof import('leaflet') | null = null;
  private map: Leaflet.Map | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private readonly markers = new Map<string, Leaflet.CircleMarker>();
  private readonly markerPlaces = new Map<string, Place[]>();
  private searchMarker: Leaflet.CircleMarker | null = null;
  private appliedFocusVersion = -1;
  private destroyed = false;
  mapError: string | null = null;
  coincidentPlaces: Place[] = [];

  get hasMappablePlaces(): boolean {
    return this.places.some((place) => place.latitude !== null && place.longitude !== null);
  }

  ngAfterViewInit(): void {
    if (this.isBrowser) {
      void this.initializeMap();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!this.map) {
      return;
    }
    if (changes['places'] || changes['selectedLocationId']) {
      this.syncMarkers();
      this.focusSelectedPlace();
    }
    if (changes['focusCoordinates'] && this.focusCoordinates) {
      this.focusOnCoordinates(this.focusCoordinates);
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.resizeObserver?.disconnect();
    this.map?.off();
    this.map?.remove();
    this.map = null;
    this.markers.clear();
    this.markerPlaces.clear();
  }

  closeCoincidentPicker(): void {
    this.coincidentPlaces = [];
  }

  selectCoincidentPlace(id: number): void {
    this.locationSelected.emit(id);
    this.coincidentPlaces = [];
  }

  private async initializeMap(): Promise<void> {
    try {
      const leafletModule = await import('leaflet');
      const L = (Reflect.get(leafletModule, 'default') as typeof import('leaflet') | undefined)
        ?? leafletModule;
      if (this.destroyed) {
        return;
      }
      this.leaflet = L;
      this.map = L.map(this.mapElement.nativeElement, {
        center: [-15.78, -47.93],
        zoom: 4,
        zoomControl: true,
        scrollWheelZoom: true,
      });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(this.map);
      this.map.on('click', (event: Leaflet.LeafletMouseEvent) => {
        if (this.coordinatePickEnabled) {
          this.zone.run(() => {
            this.coordinatesPicked.emit({
              latitude: Number(event.latlng.lat.toFixed(6)),
              longitude: Number(event.latlng.lng.toFixed(6)),
            });
          });
        }
      });
      this.syncMarkers();
      this.focusSelectedPlace();
      if (this.focusCoordinates) {
        this.focusOnCoordinates(this.focusCoordinates);
      }

      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(() => this.map?.invalidateSize());
        this.resizeObserver.observe(this.mapElement.nativeElement);
      }
      if (typeof requestAnimationFrame !== 'undefined') {
        requestAnimationFrame(() => this.map?.invalidateSize());
      } else {
        this.map.invalidateSize();
      }
    } catch (error) {
      console.error('Unable to initialize the location map.', error);
      this.mapError = 'Não foi possível carregar o mapa. Verifique a conexão e tente novamente.';
    }
  }

  private syncMarkers(): void {
    if (!this.map || !this.leaflet) {
      return;
    }
    const groups = new Map<string, Place[]>();
    for (const place of this.places) {
      if (place.latitude === null || place.longitude === null) {
        continue;
      }
      const key = this.coordinateKey(place.latitude, place.longitude);
      const group = groups.get(key) ?? [];
      group.push(place);
      groups.set(key, group);
    }

    for (const [key, marker] of this.markers) {
      if (!groups.has(key)) {
        marker.remove();
        this.markers.delete(key);
        this.markerPlaces.delete(key);
      }
    }

    for (const [key, places] of groups) {
      const [latitude, longitude] = key.split(',').map(Number);
      this.markerPlaces.set(key, places);
      let marker = this.markers.get(key);
      if (!marker) {
        marker = this.leaflet.circleMarker([latitude, longitude]).addTo(this.map);
        marker.on('click', () => this.zone.run(() => this.handleMarkerClick(key)));
        const tooltip = this.createTooltip(places);
        marker.bindTooltip(tooltip, { direction: 'top', opacity: 0.95 });
        this.markers.set(key, marker);
      } else {
        marker.setTooltipContent(this.createTooltip(places));
      }
      this.updateMarkerStyle(key, marker);
    }
    if (this.coincidentPlaces.length > 0) {
      const first = this.coincidentPlaces[0];
      const currentGroup = first.latitude === null || first.longitude === null
        ? []
        : groups.get(this.coordinateKey(first.latitude, first.longitude)) ?? [];
      this.coincidentPlaces = currentGroup.length > 1 ? currentGroup : [];
    }
    if (!this.coincidentPlaces.length) {
      const bounds = this.leaflet.latLngBounds(
        [...groups.keys()].map((key) => key.split(',').map(Number) as [number, number])
      );
      if (bounds.isValid() && groups.size > 0 && this.selectedLocationId === null) {
        this.map.fitBounds(bounds, { padding: [32, 32], maxZoom: groups.size === 1 ? 13 : 12 });
      }
    }
  }

  private updateMarkerStyle(key: string, marker: Leaflet.CircleMarker): void {
    const places = this.markerPlaces.get(key) ?? [];
    const selected = places.some((place) => place.id === this.selectedLocationId);
    const online = places.some((place) => place.status === 'ONLINE');
    marker.setStyle({
      color: selected ? '#fbbf24' : online ? '#34d399' : '#f87171',
      fillColor: selected ? '#fbbf24' : online ? '#10b981' : '#ef4444',
      fillOpacity: 0.9,
      weight: selected ? 4 : 2,
    });
    marker.setRadius(selected ? 10 : places.length > 1 ? 9 : 7);
  }

  private handleMarkerClick(key: string): void {
    const places = this.markerPlaces.get(key) ?? [];
    if (places.length > 1) {
      this.coincidentPlaces = places;
      if (!places.some((place) => place.id === this.selectedLocationId)) {
        this.locationSelected.emit(places[0].id);
      }
      return;
    }
    if (places[0]) {
      this.locationSelected.emit(places[0].id);
      this.coincidentPlaces = [];
    }
  }

  private focusSelectedPlace(): void {
    if (!this.map || !this.leaflet || this.selectedLocationId === null) {
      return;
    }
    const place = this.places.find((candidate) => candidate.id === this.selectedLocationId);
    if (place?.latitude !== null && place?.latitude !== undefined
      && place.longitude !== null && place.longitude !== undefined) {
      this.map.flyTo([place.latitude, place.longitude], Math.max(this.map.getZoom(), 12), { duration: 0.4 });
    }
  }

  private focusOnCoordinates(coordinates: MapFocusCoordinates): void {
    if (!this.map || !this.leaflet || coordinates.version === this.appliedFocusVersion) {
      return;
    }
    this.appliedFocusVersion = coordinates.version;
    const point: Leaflet.LatLngExpression = [coordinates.latitude, coordinates.longitude];
    this.map.flyTo(point, 14, { duration: 0.5 });
    if (this.searchMarker) {
      this.searchMarker.setLatLng(point);
      this.searchMarker.setTooltipContent(this.createTextTooltip(coordinates.label));
    } else {
      this.searchMarker = this.leaflet.circleMarker(point, {
        color: '#38bdf8',
        fillColor: '#0ea5e9',
        fillOpacity: 0.95,
        radius: 8,
        weight: 3,
      }).addTo(this.map);
      this.searchMarker.bindTooltip(this.createTextTooltip(coordinates.label), { direction: 'top' });
    }
  }

  private createTooltip(places: Place[]): HTMLElement {
    return this.createTextTooltip(places.map((place) => {
      const source = place.coordinatesInherited ? ' · coordenadas herdadas' : '';
      return `${place.name} · ${place.status === 'ONLINE' ? 'Online' : 'Offline'}${source}`;
    }).join(' | '));
  }

  private createTextTooltip(text: string): HTMLElement {
    const element = this.mapElement.nativeElement.ownerDocument.createElement('span');
    element.textContent = text;
    return element;
  }

  private coordinateKey(latitude: number, longitude: number): string {
    return `${latitude.toFixed(6)},${longitude.toFixed(6)}`;
  }
}
