import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { Place } from '../../models/place.models';
import { LocationsComponent } from './locations';

function place(overrides: Partial<Place> = {}): Place {
  return {
    id: 1,
    name: 'Matriz',
    parentId: null,
    cidr: '10.0.0.0/16',
    address: {
      street: 'Rua A',
      number: null,
      city: 'Curitiba',
      state: 'PR',
      zipCode: null,
    },
    devices: [],
    deviceCount: 0,
    onlineDeviceCount: 0,
    offlineDeviceCount: 0,
    subtreeDeviceCount: 0,
    subtreeOnlineDeviceCount: 0,
    subtreeOfflineDeviceCount: 0,
    status: 'OFFLINE',
    fullPath: 'Matriz',
    latitude: null,
    longitude: null,
    coordinatesInherited: false,
    lastStatusUpdate: null,
    ...overrides,
  };
}

describe('LocationsComponent', () => {
  let component: LocationsComponent;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [LocationsComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(LocationsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    httpMock.expectOne(`${environment.apiUrl}/places`).flush([]);
  });

  afterEach(() => httpMock.verify());

  it('requires non-whitespace name, address, and valid CIDR before submitting', () => {
    component.locationForm.controls.name.setValue('   ');
    component.locationForm.controls.cidr.setValue('10.0.0.0/33');
    component.locationForm.controls.street.setValue(' ');

    component.onSubmit();

    expect(component.locationForm.invalid).toBe(true);
    httpMock.expectNone((request) => request.url === `${environment.apiUrl}/places` && request.method === 'POST');
  });

  it('checks name availability asynchronously and blocks a duplicate', async () => {
    component.locationForm.controls.name.setValue('Matriz');
    await new Promise((resolve) => setTimeout(resolve, 350));

    const request = httpMock.expectOne((candidate) =>
      candidate.url.endsWith('/places/name-availability')
      && candidate.params.get('name') === 'Matriz'
    );
    request.flush({ available: false });

    expect(component.locationForm.controls.name.hasError('nameTaken')).toBe(true);
    component.onSubmit();
    httpMock.expectNone((candidate) => candidate.url === `${environment.apiUrl}/places` && candidate.method === 'POST');
  });

  it('creates a location with optional coordinates and preserves its direct counts', async () => {
    component.openCreateForm();
    component.locationForm.setValue({
      name: 'Sala de servidores',
      parentId: 7,
      cidr: '2001:db8::/32',
      street: 'Rua A',
      number: '10',
      city: 'Curitiba',
      state: 'PR',
      zipCode: '80000-000',
      latitude: null,
      longitude: null,
    });
    await new Promise((resolve) => setTimeout(resolve, 350));

    httpMock.expectOne((request) => request.url.endsWith('/places/name-availability'))
      .flush({ available: true });

    component.onSubmit();

    const request = httpMock.expectOne(`${environment.apiUrl}/places`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      name: 'Sala de servidores',
      parentId: 7,
      cidr: '2001:db8::/32',
      address: {
        street: 'Rua A',
        number: '10',
        city: 'Curitiba',
        state: 'PR',
        zipCode: '80000-000',
      },
      latitude: null,
      longitude: null,
    });

    const created = place({
      id: 8,
      name: 'Sala de servidores',
      parentId: 7,
      cidr: '2001:db8::/32',
      fullPath: 'Matriz › Sala de servidores',
    });
    request.flush(created);
    httpMock.expectOne(`${environment.apiUrl}/places`).flush([created]);

    expect(component.facade.places()).toHaveLength(1);
    expect(component.facade.selectedLocationId()).toBe(8);
    expect(component.successMessage()).toContain('sucesso');
  });

  it('keeps map and hierarchy filters in sync and reveals a selected device location', () => {
    const parent = place({ id: 1, name: 'Matriz', fullPath: 'Matriz' });
    const child = place({
      id: 2,
      name: 'Sala de servidores',
      parentId: 1,
      fullPath: 'Matriz › Sala de servidores',
      status: 'ONLINE',
      deviceCount: 1,
      onlineDeviceCount: 1,
      subtreeDeviceCount: 1,
      subtreeOnlineDeviceCount: 1,
      devices: [{
        id: 20,
        name: 'Core Router',
        ipAddress: '10.0.1.1',
        status: 'ONLINE',
        lastSeenAt: null,
      }],
    });
    const facade = component.facade;
    facade.places.set([parent, child]);
    facade.setSearchQuery('core router');

    expect(facade.visiblePlaces().map((location) => location.id)).toEqual([1, 2]);
    expect(facade.treeRows().map((row) => row.place.id)).toEqual([1]);

    facade.selectLocation(2);
    expect(facade.treeRows().map((row) => row.place.id)).toEqual([1, 2]);

    facade.setSearchQuery('');
    facade.setStatusFilter('OFFLINE');
    expect(facade.visiblePlaces().map((location) => location.id)).toEqual([1]);
    expect(facade.selectedLocationId()).toBeNull();
  });
});
