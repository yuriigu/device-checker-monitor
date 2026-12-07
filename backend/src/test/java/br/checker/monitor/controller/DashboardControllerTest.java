package br.checker.monitor.controller;

import br.checker.monitor.dto.dashboard.*;
import br.checker.monitor.service.DashboardService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(DashboardController.class)
class DashboardControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private DashboardService dashboardService;

    @Test
    void getAuthorizedPlaces_returnsOk() throws Exception {
        when(dashboardService.getAuthorizedPlaces()).thenReturn(
                List.of(new AuthorizedPlaceResponse(1L, "Matriz SP", null, new BigDecimal("99.50")))
        );

        mockMvc.perform(get("/api/dashboard/places"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Matriz SP"));
    }

    @Test
    void getSummary_returnsOk() throws Exception {
        when(dashboardService.getSummary(1L, "24h")).thenReturn(
                new DashboardSummaryResponse(
                        12, 2, 99.65, 0.25,
                        3, 1, 1, 1,
                        2, 100.0, OffsetDateTime.now()
                )
        );

        mockMvc.perform(get("/api/dashboard/summary").param("placeId", "1").param("period", "24h"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.monitoredDevices").value(12))
                .andExpect(jsonPath("$.openAlertsTotal").value(3));
    }

    @Test
    void getSummary_unauthorizedPlace_returns403() throws Exception {
        when(dashboardService.getSummary(99L, "24h"))
                .thenThrow(new AccessDeniedException("Acesso negado"));

        mockMvc.perform(get("/api/dashboard/summary").param("placeId", "99").param("period", "24h"))
                .andExpect(status().isForbidden());
    }
}
