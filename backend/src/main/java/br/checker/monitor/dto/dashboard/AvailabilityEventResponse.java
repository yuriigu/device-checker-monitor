package br.checker.monitor.dto.dashboard;

import java.time.OffsetDateTime;

public record AvailabilityEventResponse(
        Long id,
        OffsetDateTime occurredAt,
        String title,
        String description,
        String severity
) {
}
