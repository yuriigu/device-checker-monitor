import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { DashboardComponent } from './dashboard';

describe('DashboardComponent', () => {
  let fixture: ComponentFixture<DashboardComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardComponent);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should render page header and request dashboard endpoints', () => {
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Dashboard operacional');

    httpMock.expectOne('/api/dashboard/places').flush([]);
    httpMock.expectOne('/api/dashboard/summary?period=24h').flush({
      monitoredDevices: 5,
      devicesAddedThisMonth: 1,
      availabilityPercent: 99.65,
      availabilityVariationPp: 0.15,
      openAlertsTotal: 2,
      openAlertsCritical: 1,
      openAlertsWarning: 1,
      openAlertsInfo: 0,
      ticketsInProgress: 1,
      ticketsSlaCompliancePercent: 100,
      generatedAt: new Date().toISOString(),
    });
    httpMock.expectOne('/api/dashboard/availability?period=24h').flush({
      period: '24h',
      granularity: '1h',
      timezone: 'America/Sao_Paulo',
      from: new Date().toISOString(),
      to: new Date().toISOString(),
      slaTarget: 99.5,
      slaPolicyLabel: 'Meta global',
      minPercent: 98.4,
      maxPercent: 99.8,
      samples: [],
      events: [],
      generatedAt: new Date().toISOString(),
    });
    httpMock.expectOne('/api/dashboard/device-status').flush({
      total: 5,
      online: 3,
      warning: 1,
      offline: 1,
      unknown: 0,
      onlinePercent: 60.0,
      unitCount: 2,
      generatedAt: new Date().toISOString(),
    });
    httpMock.expectOne('/api/dashboard/incidents?limit=5').flush([]);
    httpMock.expectOne('/api/dashboard/inventory').flush({
      total: 5,
      lastSyncedAt: new Date().toISOString(),
      categories: [],
      generatedAt: new Date().toISOString(),
    });

    fixture.detectChanges();
    expect(compiled.textContent).toContain('99,65%');
  });
});
