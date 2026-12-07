package br.checker.monitor.dto.dashboard;

import java.time.OffsetDateTime;

public record DashboardSummaryResponse(
        long monitoredDevices,
        long devicesAddedThisMonth,
        Double availabilityPercent,
        Double availabilityVariationPp,
        long openAlertsTotal,
        long openAlertsCritical,
        long openAlertsWarning,
        long openAlertsInfo,
        long ticketsInProgress,
        Double ticketsSlaCompliancePercent,
        OffsetDateTime generatedAt
) {
}
