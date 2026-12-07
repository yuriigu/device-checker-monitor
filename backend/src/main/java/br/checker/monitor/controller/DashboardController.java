package br.checker.monitor.controller;

import br.checker.monitor.dto.dashboard.*;
import br.checker.monitor.service.DashboardService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {

    private final DashboardService dashboardService;

    public DashboardController(DashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    @GetMapping("/places")
    public ResponseEntity<List<AuthorizedPlaceResponse>> getAuthorizedPlaces() {
        return ResponseEntity.ok(dashboardService.getAuthorizedPlaces());
    }

    @GetMapping("/summary")
    public ResponseEntity<DashboardSummaryResponse> getSummary(
            @RequestParam(required = false) Long placeId,
            @RequestParam(defaultValue = "24h") String period
    ) {
        return ResponseEntity.ok(dashboardService.getSummary(placeId, period));
    }

    @GetMapping("/availability")
    public ResponseEntity<AvailabilitySeriesResponse> getAvailability(
            @RequestParam(required = false) Long placeId,
            @RequestParam(defaultValue = "24h") String period
    ) {
        return ResponseEntity.ok(dashboardService.getAvailability(placeId, period));
    }

    @GetMapping("/device-status")
    public ResponseEntity<DeviceStatusSummaryResponse> getDeviceStatus(
            @RequestParam(required = false) Long placeId
    ) {
        return ResponseEntity.ok(dashboardService.getDeviceStatus(placeId));
    }

    @GetMapping("/incidents")
    public ResponseEntity<List<PriorityIncidentResponse>> getPriorityIncidents(
            @RequestParam(required = false) Long placeId,
            @RequestParam(defaultValue = "5") int limit
    ) {
        return ResponseEntity.ok(dashboardService.getPriorityIncidents(placeId, limit));
    }

    @GetMapping("/inventory")
    public ResponseEntity<InventorySummaryResponse> getInventorySummary(
            @RequestParam(required = false) Long placeId
    ) {
        return ResponseEntity.ok(dashboardService.getInventorySummary(placeId));
    }
}
