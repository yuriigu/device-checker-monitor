package br.checker.monitor.service;

import br.checker.monitor.dto.PlaceAddressRequest;
import br.checker.monitor.dto.PlaceRequest;
import br.checker.monitor.enums.DeviceStatus;
import br.checker.monitor.exception.BusinessRuleException;
import br.checker.monitor.model.Device;
import br.checker.monitor.model.Place;
import br.checker.monitor.repository.DeviceRepository;
import br.checker.monitor.repository.PlaceRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PlaceServiceTest {

    @Mock
    private PlaceRepository placeRepository;

    @Mock
    private DeviceRepository deviceRepository;

    @InjectMocks
    private PlaceService placeService;

    private static final String CIDR = "10.0.0.0/16";
    private static final PlaceAddressRequest ADDRESS =
            new PlaceAddressRequest("Rua A", "10", "Curitiba", "PR", "80000-000");

    private Place place(Long id, Place parent) {
        Place p = new Place();
        p.setId(id);
        p.setName("local-" + id);
        p.setParent(parent);
        return p;
    }

    @Test
    void create_nomeJaExistente_lancaBusinessRuleException() {
        when(placeRepository.existsByNormalizedName("Matriz")).thenReturn(true);
        PlaceRequest request = request("Matriz", null);

        assertThrows(br.checker.monitor.exception.PlaceNameConflictException.class, () -> placeService.create(request));

        verify(placeRepository, never()).save(any());
    }

    @Test
    void create_semEndereco_lancaBusinessRuleException() {
        PlaceRequest request = new PlaceRequest("Matriz", null, CIDR, null, null, null);

        assertThrows(BusinessRuleException.class, () -> placeService.create(request));

        verify(placeRepository, never()).save(any());
    }

    @Test
    void create_filhoComEndereco_salvaPaiEEndereco() {
        Place parent = place(1L, null);
        when(placeRepository.findById(1L)).thenReturn(Optional.of(parent));
        when(placeRepository.save(any(Place.class))).thenAnswer(inv -> inv.getArgument(0));
        PlaceRequest request = request("Sala", 1L);

        Place created = placeService.create(request);

        assertSame(parent, created.getParent());
        assertNotNull(created.getAddress());
        assertEquals("Rua A", created.getAddress().getStreet());
    }

    @Test
    void update_referenciaCircular_lancaBusinessRuleException() {
        Place a = place(1L, null);
        Place b = place(2L, a);
        when(placeRepository.findById(1L)).thenReturn(Optional.of(a));
        when(placeRepository.findById(2L)).thenReturn(Optional.of(b));
        PlaceRequest request = request("A", 2L);

        assertThrows(BusinessRuleException.class, () -> placeService.update(1L, request));

        verify(placeRepository, never()).save(any());
    }

    @Test
    void update_localComoPaiDeSiMesmo_lancaBusinessRuleException() {
        Place a = place(1L, null);
        when(placeRepository.findById(1L)).thenReturn(Optional.of(a));
        PlaceRequest request = request("A", 1L);

        assertThrows(BusinessRuleException.class, () -> placeService.update(1L, request));

        verify(placeRepository, never()).save(any());
    }

    @Test
    void create_raizValida_salvaComCidrEEndereco() {
        when(placeRepository.save(any(Place.class))).thenAnswer(inv -> inv.getArgument(0));
        PlaceRequest request = request("Matriz", null);

        placeService.create(request);

        ArgumentCaptor<Place> captor = ArgumentCaptor.forClass(Place.class);
        verify(placeRepository).save(captor.capture());
        Place saved = captor.getValue();
        assertEquals("Matriz", saved.getName());
        assertEquals(CIDR, saved.getCidr());
        assertNotNull(saved.getAddress());
        assertEquals("Curitiba", saved.getAddress().getCity());
        assertSame(saved, saved.getAddress().getPlace());
    }

    @Test
    void create_normalizesWhitespaceAndCoordinates() {
        when(placeRepository.save(any(Place.class))).thenAnswer(inv -> inv.getArgument(0));
        PlaceRequest request = new PlaceRequest(
                "  Datacenter   Norte  ", null, CIDR, ADDRESS, -25.4, -49.2);

        Place created = placeService.create(request);

        assertEquals("Datacenter Norte", created.getName());
        assertEquals(-25.4, created.getLatitude());
        assertEquals(-49.2, created.getLongitude());
    }

    @Test
    void nameAvailabilityUsesNormalizedName() {
        when(placeRepository.existsByNormalizedName("Datacenter Norte")).thenReturn(true);

        assertFalse(placeService.isNameAvailable(" Datacenter   Norte ", null));
    }

    @Test
    void coordinatesForChildInheritsParentCoordinates() {
        Place parent = place(1L, null);
        parent.setLatitude(-25.4);
        parent.setLongitude(-49.2);
        Place child = place(2L, parent);

        assertArrayEquals(new double[]{-25.4, -49.2}, placeService.coordinatesFor(child).orElseThrow());
        assertTrue(placeService.coordinatesAreInherited(child));
    }

    @Test
    void delete_comFilhos_lancaBusinessRuleException() {
        when(placeRepository.findById(1L)).thenReturn(Optional.of(place(1L, null)));
        when(placeRepository.existsByParentId(1L)).thenReturn(true);

        assertThrows(BusinessRuleException.class, () -> placeService.delete(1L));

        verify(placeRepository, never()).save(any(Place.class));
    }

    @Test
    void delete_comDispositivos_lancaBusinessRuleException() {
        when(placeRepository.findById(1L)).thenReturn(Optional.of(place(1L, null)));
        when(deviceRepository.existsByPlaceId(1L)).thenReturn(true);

        assertThrows(BusinessRuleException.class, () -> placeService.delete(1L));

        verify(placeRepository, never()).save(any(Place.class));
    }

    @Test
    void statusFor_onlineQuandoAlgumDispositivoEstaOnline() {
        Device online = new Device();
        online.setStatus(DeviceStatus.ONLINE);
        Device offline = new Device();
        offline.setStatus(DeviceStatus.OFFLINE);

        assertEquals("ONLINE", placeService.statusFor(java.util.List.of(offline, online)));
    }

    @Test
    void statusFor_warningTambemIndicaLocalOnline() {
        Device warning = new Device();
        warning.setStatus(DeviceStatus.WARNING);

        assertEquals("ONLINE", placeService.statusFor(java.util.List.of(warning)));
    }

    @Test
    void statusFor_offlineQuandoNaoHaDispositivosOnline() {
        Device unknown = new Device();
        unknown.setStatus(DeviceStatus.UNKNOWN);

        assertEquals("OFFLINE", placeService.statusFor(java.util.List.of(unknown)));
        assertEquals("OFFLINE", placeService.statusFor(java.util.List.of()));
    }

    private PlaceRequest request(String name, Long parentId) {
        return new PlaceRequest(name, parentId, CIDR, ADDRESS, null, null);
    }
}