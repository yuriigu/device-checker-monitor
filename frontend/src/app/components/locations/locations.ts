import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { PLATFORM_ID } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  AsyncValidatorFn,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import {
  Subject,
  catchError,
  debounceTime,
  distinctUntilChanged,
  of,
  switchMap,
  timer,
} from 'rxjs';
import { GeocodedAddress, Place, PlaceRequest } from '../../models/place.models';
import { LocationsFacade } from '../../services/locations.facade';
import { PlaceApiService } from '../../services/place-api.service';
import { PlaceGeocodingService } from '../../services/place-geocoding.service';
import { LocationMapComponent, MapFocusCoordinates } from './location-map';

interface LocationSuggestion {
  kind: 'location' | 'device';
  placeId: number;
  title: string;
  subtitle: string;
}

const notBlank: ValidatorFn = (control: AbstractControl): ValidationErrors | null =>
  typeof control.value === 'string' && control.value.trim().length > 0 ? null : { required: true };

const cidrValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null =>
  isValidCidr(String(control.value ?? '').trim()) ? null : { cidr: true };

const coordinatePairValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const latitude = control.get('latitude')?.value;
  const longitude = control.get('longitude')?.value;
  return (latitude === null) === (longitude === null) ? null : { coordinatePair: true };
};

function isValidCidr(value: string): boolean {
  const slash = value.indexOf('/');
  if (slash < 1 || slash !== value.lastIndexOf('/')) {
    return false;
  }
  const address = value.slice(0, slash);
  const prefixText = value.slice(slash + 1);
  if (!/^\d+$/.test(prefixText)) {
    return false;
  }
  const prefix = Number(prefixText);

  if (!address.includes(':')) {
    const octets = address.split('.');
    return octets.length === 4
      && octets.every((octet) => /^(0|[1-9]\d{0,2})$/.test(octet) && Number(octet) <= 255)
      && prefix >= 0
      && prefix <= 32;
  }

  if (address.includes('%')) {
    return false;
  }
  if ((address.startsWith(':') && !address.startsWith('::'))
    || (address.endsWith(':') && !address.endsWith('::'))) {
    return false;
  }
  let ipv6 = address;
  const embeddedIpv4 = ipv6.match(/(?:^|:)(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (embeddedIpv4) {
    const octets = embeddedIpv4[1].split('.').map(Number);
    if (octets.some((octet) => octet > 255)) {
      return false;
    }
    const high = ((octets[0] << 8) | octets[1]).toString(16);
    const low = ((octets[2] << 8) | octets[3]).toString(16);
    ipv6 = ipv6.replace(embeddedIpv4[1], `${high}:${low}`);
  }

  const compressed = ipv6.includes('::');
  if (compressed && ipv6.indexOf('::') !== ipv6.lastIndexOf('::')) {
    return false;
  }
  const normalized = compressed ? ipv6.replace('::', ':') : ipv6;
  if (normalized.includes('::')) {
    return false;
  }
  const groups = normalized.split(':').filter(Boolean);
  return groups.length <= 8
    && (compressed ? groups.length < 8 : groups.length === 8)
    && groups.every((group) => /^[\da-f]{1,4}$/i.test(group))
    && prefix >= 0
    && prefix <= 128;
}

@Component({
  selector: 'app-locations',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, LocationMapComponent],
  providers: [LocationsFacade],
  templateUrl: './locations.html',
  styleUrl: './locations.css',
})
export class LocationsComponent {
  readonly facade = inject(LocationsFacade);

  private readonly placeApi = inject(PlaceApiService);
  private readonly geocoding = inject(PlaceGeocodingService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly geocodeQueries = new Subject<string>();
  editedLocationId: number | null = null;
  private focusVersion = 0;

  readonly searchControl = new FormControl('', { nonNullable: true });
  readonly parentSearchControl = new FormControl('', { nonNullable: true });
  readonly localSearchResults = signal<LocationSuggestion[]>([]);
  readonly geocodeResults = signal<GeocodedAddress[]>([]);
  readonly geocodeLoading = signal(false);
  readonly geocodeError = signal<string | null>(null);
  readonly geocodeNoResults = signal(false);
  readonly focusCoordinates = signal<MapFocusCoordinates | null>(null);
  readonly isFormOpen = signal(false);
  readonly coordinatePickMode = signal(false);
  readonly successMessage = signal<string | null>(null);
  readonly submitError = signal<string | null>(null);
  readonly deleteError = signal<string | null>(null);
  readonly deletingPlaceId = signal<number | null>(null);

  private readonly nameAvailabilityValidator: AsyncValidatorFn = (control) => {
    const name = typeof control.value === 'string' ? control.value.trim() : '';
    if (!name) {
      return of(null);
    }
    return timer(300).pipe(
      switchMap(() => this.placeApi.checkNameAvailability(name, this.editedLocationId)),
      switchMap((result) => of(result.available ? null : { nameTaken: true })),
      catchError(() => of({ nameCheckFailed: true })),
    );
  };

  readonly locationForm = new FormGroup(
    {
      name: new FormControl('', {
        nonNullable: true,
        validators: [notBlank],
        asyncValidators: [this.nameAvailabilityValidator],
        updateOn: 'blur',
      }),
      parentId: new FormControl<number | null>(null),
      cidr: new FormControl('', { nonNullable: true, validators: [notBlank, cidrValidator] }),
      street: new FormControl('', { nonNullable: true, validators: [notBlank] }),
      number: new FormControl('', { nonNullable: true }),
      city: new FormControl('', { nonNullable: true, validators: [notBlank] }),
      state: new FormControl('', { nonNullable: true, validators: [notBlank] }),
      zipCode: new FormControl('', { nonNullable: true }),
      latitude: new FormControl<number | null>(null, [Validators.min(-90), Validators.max(90)]),
      longitude: new FormControl<number | null>(null, [Validators.min(-180), Validators.max(180)]),
    },
    { validators: coordinatePairValidator },
  );

  ngOnInit(): void {
    this.facade.load();
    this.searchControl.valueChanges
      .pipe(debounceTime(250), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((query) => {
        this.facade.setSearchQuery(query);
        this.localSearchResults.set(this.findSearchSuggestions(query));
        this.geocodeQueries.next('');
      });

    this.geocodeQueries
      .pipe(
        switchMap((query) => {
          if (!query) {
            this.geocodeLoading.set(false);
            this.geocodeNoResults.set(false);
            this.geocodeError.set(null);
            return of([]);
          }
          this.geocodeLoading.set(true);
          this.geocodeError.set(null);
          this.geocodeNoResults.set(false);
          this.geocodeResults.set([]);
          return timer(250).pipe(
            switchMap(() => this.geocoding.searchAddress(query)),
            catchError(() => {
              this.geocodeError.set('Não foi possível pesquisar o endereço no OpenStreetMap.');
              return of([]);
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((results) => {
        this.geocodeResults.set(results);
        this.geocodeNoResults.set(results.length === 0);
        this.geocodeLoading.set(false);
      });
  }

  get parentOptions(): Place[] {
    const query = this.parentSearchControl.value.trim().toLocaleLowerCase();
    const excludedIds =
      this.editedLocationId === null
        ? new Set<number>()
        : this.getDescendantIds(this.editedLocationId);
    if (this.editedLocationId !== null) {
      excludedIds.add(this.editedLocationId);
    }
    return this.facade
      .places()
      .filter((place) => !excludedIds.has(place.id))
      .filter((place) => !query || place.fullPath.toLocaleLowerCase().includes(query))
      .sort((a, b) => a.fullPath.localeCompare(b.fullPath));
  }

  get editedLocation(): Place | null {
    return this.editedLocationId === null
      ? null
      : (this.facade.places().find((place) => place.id === this.editedLocationId) ?? null);
  }

  get isSavingDisabled(): boolean {
    return this.locationForm.invalid || this.locationForm.pending || this.facade.isSaving();
  }

  openCreateForm(): void {
    this.coordinatePickMode.set(false);
    this.editedLocationId = null;
    this.locationForm.reset({
      name: '',
      parentId: null,
      cidr: '',
      street: '',
      number: '',
      city: '',
      state: '',
      zipCode: '',
      latitude: null,
      longitude: null,
    });
    this.parentSearchControl.setValue('');
    this.submitError.set(null);
    this.successMessage.set(null);
    this.isFormOpen.set(true);
  }

  openEditForm(place: Place): void {
    this.coordinatePickMode.set(false);
    this.editedLocationId = place.id;
    this.facade.selectLocation(place.id);
    this.locationForm.reset({
      name: place.name,
      parentId: place.parentId,
      cidr: place.cidr,
      street: place.address?.street ?? '',
      number: place.address?.number ?? '',
      city: place.address?.city ?? '',
      state: place.address?.state ?? '',
      zipCode: place.address?.zipCode ?? '',
      latitude: place.coordinatesInherited ? null : place.latitude,
      longitude: place.coordinatesInherited ? null : place.longitude,
    });
    this.parentSearchControl.setValue('');
    this.submitError.set(null);
    this.successMessage.set(null);
    this.isFormOpen.set(true);
  }

  closeForm(): void {
    if (!this.facade.isSaving()) {
      this.isFormOpen.set(false);
      this.coordinatePickMode.set(false);
    }
  }

  startCoordinatePick(): void {
    this.coordinatePickMode.set(true);
    this.isFormOpen.set(false);
  }

  onSubmit(): void {
    if (this.isSavingDisabled) {
      this.locationForm.markAllAsTouched();
      return;
    }

    const value = this.locationForm.getRawValue();
    const request: PlaceRequest = {
      name: value.name.trim().replace(/\s+/g, ' '),
      parentId: value.parentId,
      cidr: value.cidr.trim(),
      address: {
        street: value.street.trim(),
        number: value.number.trim() || null,
        city: value.city.trim(),
        state: value.state.trim(),
        zipCode: value.zipCode.trim() || null,
      },
      latitude: value.latitude,
      longitude: value.longitude,
    };

    this.facade.isSaving.set(true);
    this.submitError.set(null);
    this.successMessage.set(null);
    const save =
      this.editedLocationId === null
        ? this.placeApi.createPlace(request)
        : this.placeApi.updatePlace(this.editedLocationId, request);
    save.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (place) => {
        this.facade.upsertPlace(place);
        this.facade.selectLocation(place.id);
        this.facade.refresh();
        this.facade.isSaving.set(false);
        this.successMessage.set(
          this.editedLocationId === null
            ? 'Local cadastrado com sucesso.'
            : 'Local atualizado com sucesso.',
        );
        this.closeForm();
        this.scrollToLocation(place.id);
      },
      error: (error: HttpErrorResponse) => {
        if (error.status === 409) {
          this.locationForm.controls.name.setErrors({
            ...this.locationForm.controls.name.errors,
            nameTaken: true,
          });
          this.locationForm.controls.name.markAsTouched();
        }
        const details = error.error?.details;
        this.submitError.set(
          Array.isArray(details)
            ? details.join(' ')
            : (error.error?.message ?? 'Não foi possível salvar o local.'),
        );
        this.facade.isSaving.set(false);
      },
    });
  }

  deletePlace(place: Place): void {
    if (this.deletingPlaceId() !== null) return;
    if (!window.confirm(`Excluir o local "${place.name}"?`)) return;

    this.deleteError.set(null);
    this.successMessage.set(null);
    this.deletingPlaceId.set(place.id);

    this.placeApi
      .deletePlace(place.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.facade.removePlace(place.id);
          this.deletingPlaceId.set(null);
          this.successMessage.set('Local excluído com sucesso.');
        },
        error: (error: HttpErrorResponse) => {
          const details = error.error?.details;
          this.deleteError.set(
            Array.isArray(details)
              ? details.join(' ')
              : (error.error?.message ?? 'Não foi possível excluir o local.'),
          );
          this.deletingPlaceId.set(null);
        },
      });
  }

  selectLocation(id: number): void {
    this.facade.selectLocation(id);
    this.scrollToLocation(id);
  }

  onStatusFilterChange(value: string): void {
    this.facade.setStatusFilter(value === 'ONLINE' || value === 'OFFLINE' ? value : 'ALL');
  }

  onParentFilterChange(value: string): void {
    this.facade.setParentFilter(value ? Number(value) : null);
  }

  onCoordinatesPicked(coordinates: { latitude: number; longitude: number }): void {
    if (!this.isFormOpen()) {
      this.isFormOpen.set(true);
    }
    this.coordinatePickMode.set(false);
    this.locationForm.patchValue(coordinates);
  }

  searchAddress(): void {
    const query = this.searchControl.value.trim();
    if (query.length >= 3) {
      this.geocodeQueries.next(query);
    }
  }

  selectGeocodedAddress(address: GeocodedAddress): void {
    this.focusCoordinates.set({
      latitude: address.latitude,
      longitude: address.longitude,
      label: address.label,
      version: ++this.focusVersion,
    });
    if (this.isFormOpen()) {
      this.locationForm.patchValue({
        latitude: address.latitude,
        longitude: address.longitude,
      });
    }
    this.geocodeResults.set([]);
  }

  addressLabel(place: Place): string {
    if (!place.address) {
      return 'Endereço não informado';
    }
    const { street, number, city, state, zipCode } = place.address;
    return [number ? `${street}, ${number}` : street, city, state, zipCode]
      .filter(Boolean)
      .join(' · ');
  }

  parentName(place: Place): string {
    return this.facade.places().find((candidate) => candidate.id === place.parentId)?.name ?? '—';
  }

  statusLabel(status: Place['status']): string {
    return status === 'ONLINE' ? 'Online' : 'Offline';
  }

  formatTimestamp(value: string | null): string {
    if (!value) {
      return 'Sem atualização registrada';
    }
    const timestamp = new Date(value);
    return Number.isNaN(timestamp.getTime())
      ? 'Sem atualização registrada'
      : timestamp.toLocaleString('pt-BR');
  }

  isFieldInvalid(control: AbstractControl): boolean {
    return control.invalid && (control.touched || control.dirty);
  }

  fieldError(control: AbstractControl, field: 'name' | 'cidr' | 'address' | 'coordinate'): string {
    if (!this.isFieldInvalid(control)) {
      return '';
    }
    if (control.errors?.['required']) {
      return field === 'name'
        ? 'Informe um nome sem espaços em branco.'
        : field === 'cidr'
          ? 'Informe uma faixa CIDR válida.'
          : field === 'coordinate'
            ? 'Informe latitude e longitude juntas.'
            : 'Este campo é obrigatório.';
    }
    if (control.errors?.['cidr']) {
      return 'Informe um CIDR IPv4 ou IPv6 válido (ex.: 192.168.0.0/24).';
    }
    if (control.errors?.['nameTaken']) {
      return 'Já existe um local com esse nome.';
    }
    if (control.errors?.['nameCheckFailed']) {
      return 'Não foi possível verificar a disponibilidade do nome.';
    }
    return 'Valor fora do intervalo permitido.';
  }

  hasChildren(id: number): boolean {
    return this.facade.hasChildren(id);
  }

  isExpanded(id: number): boolean {
    return this.facade.isExpanded(id);
  }

  toggleExpanded(id: number): void {
    this.facade.toggleExpanded(id);
  }

  private findSearchSuggestions(query: string): LocationSuggestion[] {
    const normalized = query.trim().toLocaleLowerCase();
    if (!normalized) {
      return [];
    }
    const results: LocationSuggestion[] = [];
    for (const place of this.facade.visiblePlaces()) {
      const locationText =
        `${place.name} ${place.fullPath} ${place.cidr} ${this.addressLabel(place)}`.toLocaleLowerCase();
      if (locationText.includes(normalized)) {
        results.push({
          kind: 'location',
          placeId: place.id,
          title: place.name,
          subtitle: place.fullPath,
        });
        continue;
      }
      for (const device of place.devices) {
        if (`${device.name} ${device.ipAddress}`.toLocaleLowerCase().includes(normalized)) {
          results.push({
            kind: 'device',
            placeId: place.id,
            title: device.name,
            subtitle: `Dispositivo em ${place.fullPath} · ${device.ipAddress}`,
          });
        }
      }
    }
    return results.slice(0, 6);
  }

  private getDescendantIds(rootId: number): Set<number> {
    const descendants = new Set<number>();
    const pending = [rootId];
    while (pending.length > 0) {
      const parentId = pending.shift();
      if (parentId === undefined) {
        continue;
      }
      for (const place of this.facade.places()) {
        if (place.parentId === parentId && !descendants.has(place.id)) {
          descendants.add(place.id);
          pending.push(place.id);
        }
      }
    }
    return descendants;
  }

  private scrollToLocation(id: number): void {
    if (!this.isBrowser) {
      return;
    }
    requestAnimationFrame(() => {
      document.getElementById(`location-row-${id}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    });
  }
}
