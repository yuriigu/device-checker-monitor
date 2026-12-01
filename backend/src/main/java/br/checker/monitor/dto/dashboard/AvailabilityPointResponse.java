package br.checker.monitor.dto.dashboard;

import java.time.OffsetDateTime;

public record AvailabilityPointResponse(
        OffsetDateTime timestamp,
        Double availabilityPercent,
        boolean collected
) {
}
