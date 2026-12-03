package br.checker.monitor.service;

import br.checker.monitor.dto.dashboard.*;
import br.checker.monitor.enums.DeviceStatus;
import br.checker.monitor.enums.IncidentStatus;
import br.checker.monitor.enums.RoleType;
import br.checker.monitor.enums.RuleSeverity;
import br.checker.monitor.exception.BusinessRuleException;
import br.checker.monitor.model.*;
import br.checker.monitor.repository.*;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DashboardServiceTest {

    @Mock
    private PlaceRepository placeRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private UserPlaceRepository userPlaceRepository;
    @Mock
    private DeviceRepository deviceRepository;
    @Mock
    private AvailabilitySampleRepository availabilitySampleRepository;
    @Mock
    private AvailabilityEventRepository availabilityEventRepository;
    @Mock
    private IncidentRepository incidentRepository;
    @Mock
    private InventorySyncLogRepository inventorySyncLogRepository;

    @InjectMocks
    private DashboardService dashboardService;

    @AfterEach
    void clearSecurity() {
        SecurityContextHolder.clearContext();
    }

    private void authenticateAs(String subject, String role) {
        var auth = new UsernamePasswordAuthenticationToken(
                subject, null, List.of(new SimpleGrantedAuthority("ROLE_" + role)));
        SecurityContextHolder.getContext().setAuthentication(auth);
    }

    private Place place(Long id, String name, String sla) {
        Place p = new Place();
        p.setId(id);
        p.setName(name);
        p.setCidr("10.0.0.0/16");
        p.setSlaTarget(new BigDecimal(sla));
        return p;
    }

    @Test
    void getDeviceStatus_emptyScope_avoidsDivisionByZero() {
        authenticateAs("admin@checker.local", "ADMIN");
        when(placeRepository.findAll()).thenReturn(List.of());

        DeviceStatusSummaryResponse result = dashboardService.getDeviceStatus(null);

        assertEquals(0, result.total());
        assertEquals(0.0, result.onlinePercent());
        assertEquals(0, result.unitCount());
    }

    @Test
    void getDeviceStatus_countsMatchTotalAndOnlinePercent() {
        authenticateAs("admin@checker.local", "ADMIN");
        Place sp = place(1L, "Matriz SP", "99.50");
        when(placeRepository.findAll()).thenReturn(List.of(sp));

        Device d1 = new Device();
        d1.setStatus(DeviceStatus.ONLINE);
        Device d2 = new Device();
        d2.setStatus(DeviceStatus.WARNING);
        Device d3 = new Device();
        d3.setStatus(DeviceStatus.OFFLINE);
        Device d4 = new Device();
        d4.setStatus(DeviceStatus.ONLINE);

        when(deviceRepository.findByPlaceIdInWithCategory(anyCollection()))
                .thenReturn(List.of(d1, d2, d3, d4));

        DeviceStatusSummaryResponse result = dashboardService.getDeviceStatus(1L);

        assertEquals(4, result.total());
        assertEquals(2, result.online());
        assertEquals(1, result.warning());
        assertEquals(1, result.offline());
        assertEquals(0, result.unknown());
        assertEquals(50.0, result.onlinePercent());
    }

    @Test
    void getAvailability_missingCollectionPreservedAsNullNotZero() {
        authenticateAs("admin@checker.local", "ADMIN");
        Place sp = place(1L, "Matriz SP", "99.50");
        when(placeRepository.findAll()).thenReturn(List.of(sp));

        LocalDateTime now = LocalDateTime.now();
        AvailabilitySample s1 = new AvailabilitySample();
        s1.setPlace(sp);
        s1.setSampledAt(now.minusHours(3));
        s1.setCollected(true);
        s1.setAvailabilityPercent(new BigDecimal("99.80"));

        AvailabilitySample gap = new AvailabilitySample();
        gap.setPlace(sp);
        gap.setSampledAt(now.minusHours(2));
        gap.setCollected(false);
        gap.setAvailabilityPercent(null);

        AvailabilitySample s2 = new AvailabilitySample();
        s2.setPlace(sp);
        s2.setSampledAt(now.minusHours(1));
        s2.setCollected(true);
        s2.setAvailabilityPercent(new BigDecimal("98.40"));

        when(availabilitySampleRepository.findByPlaceIdsAndRange(anyCollection(), any(), any()))
                .thenReturn(List.of(s1, gap, s2));
        when(availabilityEventRepository.findByPlaceIdsAndRange(anyCollection(), any(), any()))
                .thenReturn(List.of());

        AvailabilitySeriesResponse result = dashboardService.getAvailability(1L, "24h");

        assertEquals(3, result.samples().size());
        assertFalse(result.samples().get(1).collected());
        assertNull(result.samples().get(1).availabilityPercent());
        assertEquals(98.40, result.minPercent());
        assertEquals(99.80, result.maxPercent());
        assertEquals(99.50, result.slaTarget());
    }

    @Test
    void getSummary_nonAdminUnauthorizedPlace_throwsAccessDenied() {
        authenticateAs("user@checker.local", "USER");
        Place sp = place(1L, "Matriz SP", "99.50");
        Place cwb = place(2L, "Filial CWB", "99.00");
        when(placeRepository.findAll()).thenReturn(List.of(sp, cwb));

        User user = new User();
        user.setId(10L);
        user.setEmail("user@checker.local");
        user.setRole(RoleType.USER);
        when(userRepository.findByEmailIgnoreCaseOrNameIgnoreCaseOrPhone(any(), any(), any()))
                .thenReturn(Optional.of(user));
        when(userPlaceRepository.findPlaceIdsByUserId(10L)).thenReturn(List.of(1L));

        assertThrows(AccessDeniedException.class, () -> dashboardService.getSummary(2L, "24h"));
    }

    @Test
    void getSummary_invalidPeriod_throwsBusinessRuleException() {
        assertThrows(BusinessRuleException.class, () -> dashboardService.getSummary(null, "99d"));
    }

    @Test
    void getPriorityIncidents_ordersBySeverityThenOldest() {
        authenticateAs("admin@checker.local", "ADMIN");
        Place sp = place(1L, "Matriz SP", "99.50");
        when(placeRepository.findAll()).thenReturn(List.of(sp));

        Device dev = new Device();
        dev.setId(5L);
        dev.setName("SW-CORE-01");

        Incident info = new Incident();
        info.setId(1L);
        info.setTicketCode("INC-1");
        info.setTitle("Info");
        info.setDescription("Desc 1");
        info.setSeverity(RuleSeverity.INFORMATIVO);
        info.setStatus(IncidentStatus.OPEN);
        info.setTeam("Redes");
        info.setDevice(dev);
        info.setOpenedAt(LocalDateTime.now().minusHours(5));

        Incident crit = new Incident();
        crit.setId(2L);
        crit.setTicketCode("INC-2");
        crit.setTitle("Crit");
        crit.setDescription("Desc 2");
        crit.setSeverity(RuleSeverity.CRITICO);
        crit.setStatus(IncidentStatus.IN_PROGRESS);
        crit.setTeam("Redes N2");
        crit.setDevice(dev);
        crit.setOpenedAt(LocalDateTime.now().minusMinutes(10));

        when(incidentRepository.findActiveByPlaceIds(anyCollection(), anyCollection()))
                .thenReturn(List.of(info, crit));

        List<PriorityIncidentResponse> result = dashboardService.getPriorityIncidents(1L, 5);

        assertEquals(2, result.size());
        assertEquals("INC-2", result.get(0).ticketCode());
        assertEquals("INC-1", result.get(1).ticketCode());
    }
}
