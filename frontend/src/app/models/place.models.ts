export type PlaceStatus = 'ONLINE' | 'OFFLINE';

export type DeviceStatus = 'ONLINE' | 'WARNING' | 'OFFLINE' | 'UNKNOWN';

export interface PlaceAddress {
  street: string;
  number: string | null;
  city: string;
  state: string;
  zipCode: string | null;
}

export interface PlaceDevice {
  id: number;
  name: string;
  ipAddress: string;
  status: DeviceStatus;
  lastSeenAt: string | null;
}

export interface Place {
  id: number;
  name: string;
  parentId: number | null;
  cidr: string;
  address: PlaceAddress | null;
  devices: PlaceDevice[];
  deviceCount: number;
  onlineDeviceCount: number;
  offlineDeviceCount: number;
  subtreeDeviceCount: number;
  subtreeOnlineDeviceCount: number;
  subtreeOfflineDeviceCount: number;
  status: PlaceStatus;
  fullPath: string;
  latitude: number | null;
  longitude: number | null;
  coordinatesInherited: boolean;
  lastStatusUpdate: string | null;
}

export interface PlaceRequest {
  name: string;
  parentId: number | null;
  cidr: string;
  address: PlaceAddress;
  latitude: number | null;
  longitude: number | null;
}

export interface NameAvailabilityResponse {
  available: boolean;
}

export interface GeocodedAddress {
  label: string;
  latitude: number;
  longitude: number;
}

export interface LocationTreeRow {
  place: Place;
  depth: number;
}
