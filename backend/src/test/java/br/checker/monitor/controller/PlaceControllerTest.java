package br.checker.monitor.controller;

import br.checker.monitor.dto.PlaceResponse;
import br.checker.monitor.enums.DeviceStatus;
import br.checker.monitor.model.Device;
import br.checker.monitor.model.Place;
import br.checker.monitor.model.PlaceAddress;
import br.checker.monitor.service.PlaceService;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class PlaceControllerTest {

    @Test
    void listPlacesIncludesAddressDevicesCountAndCurrentStatus() {
        PlaceService service = mock(PlaceService.class);
        Place place = new Place();
        place.setId(5L);
        place.setName("Datacenter");
        place.setCidr("10.0.0.0/16");
        PlaceAddress address = new PlaceAddress();
        address.setStreet("Rua A");
        address.setCity("Curitiba");
        address.setState("PR");
        place.setAddress(address);
        Place child = new Place();
        child.setId(6L);
        child.setName("Server room");
        child.setParent(place);

        Device device = new Device();
        device.setId(20L);
        device.setName("Core switch");
        device.setIpAddress("10.0.0.1");
        device.setStatus(DeviceStatus.ONLINE);
        device.setLastSeenAt(java.time.LocalDateTime.of(2025, 1, 1, 10, 0));
        device.setPlace(place);
        Device offline = new Device();
        offline.setId(21L);
        offline.setName("Edge switch");
        offline.setIpAddress("10.0.0.2");
        offline.setStatus(DeviceStatus.OFFLINE);
        offline.setLastSeenAt(java.time.LocalDateTime.of(2025, 1, 2, 10, 0));
        offline.setPlace(child);

        when(service.findAll()).thenReturn(List.of(place, child));
        when(service.findDevicesByPlaceIds(anyCollection())).thenReturn(List.of(device, offline));
        when(service.fullPathFor(place)).thenReturn("Datacenter");

        PlaceResponse response = new PlaceController(service).listPlaces().getBody().getFirst();

        assertEquals("Rua A", response.address().street());
        assertEquals(1, response.deviceCount());
        assertEquals("ONLINE", response.status());
        assertEquals("Core switch", response.devices().getFirst().name());
        assertEquals(DeviceStatus.ONLINE, response.devices().getFirst().status());
        assertEquals(1, response.onlineDeviceCount());
        assertEquals(0, response.offlineDeviceCount());
        assertEquals(2, response.subtreeDeviceCount());
        assertEquals(1, response.subtreeOnlineDeviceCount());
        assertEquals(1, response.subtreeOfflineDeviceCount());
        assertEquals("Datacenter", response.fullPath());
        assertEquals(offline.getLastSeenAt(), response.lastStatusUpdate());
    }

    @Test
    void emptyLocationIsNeverReportedOnline() {
        Place place = new Place();
        place.setId(1L);
        place.setName("Empty");
        place.setCidr("10.0.0.0/16");

        PlaceService service = mock(PlaceService.class);
        when(service.findAll()).thenReturn(List.of(place));
        when(service.findDevicesByPlaceIds(anyCollection())).thenReturn(List.of());
        when(service.fullPathFor(place)).thenReturn("Empty");

        PlaceResponse response = new PlaceController(service).listPlaces().getBody().getFirst();

        assertEquals("OFFLINE", response.status());
        assertEquals(0, response.deviceCount());
        assertEquals(0, response.subtreeDeviceCount());
    }
}
