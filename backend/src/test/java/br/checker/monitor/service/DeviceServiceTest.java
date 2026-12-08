package br.checker.monitor.service;

import br.checker.monitor.dto.DeviceDetailResponse;
import br.checker.monitor.dto.DeviceRequest;
import br.checker.monitor.dto.DeviceRoleRequest;
import br.checker.monitor.exception.BusinessRuleException;
import br.checker.monitor.model.Brand;
import br.checker.monitor.model.Device;
import br.checker.monitor.model.DeviceModel;
import br.checker.monitor.model.Place;
import br.checker.monitor.model.Role;
import br.checker.monitor.repository.DeviceRepository;
import br.checker.monitor.repository.RoleRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DeviceServiceTest {

    @Mock
    private DeviceRepository deviceRepository;

    @Mock
    private CatalogService catalogService;

    @Mock
    private RoleRepository roleRepository;

    @Mock
    private PlaceService placeService;

    @InjectMocks
    private DeviceService deviceService;

    @Test
    void create_normalizesMacAndPersistsPlaceAndRole() {
        Brand brand = new Brand("Dell");
        brand.setId(5L);
        Place place = new Place();
        place.setId(8L);
        place.setName("Matriz");
        Role role = new Role("ADMIN", "Administrator");
        role.setId(3L);

        when(catalogService.findBrandById(5L)).thenReturn(brand);
        when(placeService.findById(8L)).thenReturn(place);
        when(roleRepository.findById(3L)).thenReturn(Optional.of(role));
        when(deviceRepository.save(any(Device.class))).thenAnswer(invocation -> {
            Device device = invocation.getArgument(0);
            if (device.getId() == null) {
                device.setId(42L);
            }
            return device;
        });

        DeviceDetailResponse response = deviceService.create(request(
                5L, null, 8L, "10.0.0.10", "00:1a:2b:3c:4d:5e", List.of(
                        new DeviceRoleRequest(3L, LocalTime.of(8, 0), LocalTime.of(18, 0), true))));

        assertEquals(42L, response.id());
        assertEquals("001A2B3C4D5E", response.macAddress());
        assertEquals("Dell", response.brandName());
        assertEquals("Matriz", response.placeName());
        assertEquals("ADMIN", response.deviceRoles().getFirst().roleName());
        assertEquals(true, response.deviceRoles().getFirst().active());

        ArgumentCaptor<Device> savedDevices = ArgumentCaptor.forClass(Device.class);
        verify(deviceRepository, times(2)).save(savedDevices.capture());
        assertEquals(1, savedDevices.getAllValues().get(1).getDeviceRoles().size());
    }

    @Test
    void create_duplicateIpRejectsBeforeLoadingReferencesOrSaving() {
        when(deviceRepository.existsByIpAddress("10.0.0.10")).thenReturn(true);

        assertThrows(BusinessRuleException.class, () -> deviceService.create(
                request(5L, null, 8L, "10.0.0.10", null, validRole())));

        verify(deviceRepository, never()).save(any(Device.class));
        verifyNoInteractions(catalogService, roleRepository, placeService);
    }

    @Test
    void create_modelFromAnotherBrandRejectsWithoutSaving() {
        Brand requestedBrand = new Brand("Dell");
        requestedBrand.setId(5L);
        Brand modelBrand = new Brand("HP");
        modelBrand.setId(6L);
        DeviceModel model = new DeviceModel(modelBrand, "EliteBook");
        model.setId(12L);
        when(catalogService.findBrandById(5L)).thenReturn(requestedBrand);
        when(catalogService.findModelById(12L)).thenReturn(model);

        assertThrows(BusinessRuleException.class, () -> deviceService.create(
                request(5L, 12L, 8L, "10.0.0.11", null, validRole())));

        verify(deviceRepository, never()).save(any(Device.class));
        verifyNoInteractions(roleRepository, placeService);
    }

    @Test
    void create_withoutRolesRejectsWithoutSaving() {
        Brand brand = new Brand("Dell");
        brand.setId(5L);
        when(catalogService.findBrandById(5L)).thenReturn(brand);

        assertThrows(BusinessRuleException.class, () -> deviceService.create(
                request(5L, null, 8L, "10.0.0.12", null, List.of())));

        verify(deviceRepository, never()).save(any(Device.class));
        verifyNoInteractions(roleRepository, placeService);
    }

    private DeviceRequest request(
            Long brandId, Long modelId, Long placeId, String ipAddress, String macAddress,
            List<DeviceRoleRequest> roles) {
        return new DeviceRequest("Edge switch", brandId, modelId, ipAddress, macAddress, placeId, roles);
    }

    private List<DeviceRoleRequest> validRole() {
        return List.of(new DeviceRoleRequest(
                3L, LocalTime.of(8, 0), LocalTime.of(18, 0), true));
    }
}
