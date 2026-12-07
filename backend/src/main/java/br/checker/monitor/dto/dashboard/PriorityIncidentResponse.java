package br.checker.monitor.dto.dashboard;

import java.time.OffsetDateTime;

public record PriorityIncidentResponse(
        Long id,
        String ticketCode,
        String title,
        String description,
        Long deviceId,
        String deviceName,
        String severity,
        String status,
        String team,
        OffsetDateTime openedAt
) {
}
