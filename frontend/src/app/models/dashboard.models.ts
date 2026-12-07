export type DashboardPeriod = '24h' | '7d' | '30d';

export interface AuthorizedPlace {
  id: number;
  name: string;
  parentId: number | null;
  slaTarget: number;
}

export interface DashboardSummary {
  monitoredDevices: number;
  devicesAddedThisMonth: number;
  availabilityPercent: number | null;
  availabilityVariationPp: number | null;
  openAlertsTotal: number;
  openAlertsCritical: number;
  openAlertsWarning: number;
  openAlertsInfo: number;
  ticketsInProgress: number;
  ticketsSlaCompliancePercent: number | null;
  generatedAt: string;
}

export interface AvailabilityPoint {
  timestamp: string;
  availabilityPercent: number | null;
  collected: boolean;
}

export interface AvailabilityEvent {
  id: number;
  occurredAt: string;
  title: string;
  description: string | null;
  severity: 'CRITICO' | 'AVISO' | 'INFORMATIVO' | string;
}

export interface AvailabilitySeries {
  period: DashboardPeriod | string;
  granularity: string;
  timezone: string;
  from: string;
  to: string;
  slaTarget: number;
  slaPolicyLabel: string;
  minPercent: number | null;
  maxPercent: number | null;
  samples: AvailabilityPoint[];
  events: AvailabilityEvent[];
  generatedAt: string;
}

export interface DeviceStatusSummary {
  total: number;
  online: number;
  warning: number;
  offline: number;
  unknown: number;
  onlinePercent: number;
  unitCount: number;
  generatedAt: string;
}

export interface PriorityIncident {
  id: number;
  ticketCode: string;
  title: string;
  description: string;
  deviceId: number;
  deviceName: string;
  severity: 'CRITICO' | 'AVISO' | 'INFORMATIVO' | string;
  status: string;
  team: string;
  openedAt: string;
}

export interface InventoryCategory {
  id: number;
  name: string;
  slug: string;
  count: number;
}

export interface InventorySummary {
  total: number;
  lastSyncedAt: string | null;
  categories: InventoryCategory[];
  generatedAt: string;
}

export interface BlockState<T> {
  data: T | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  stale: boolean;
}

export function createInitialBlockState<T>(): BlockState<T> {
  return {
    data: null,
    loading: true,
    refreshing: false,
    error: null,
    stale: false,
  };
}
