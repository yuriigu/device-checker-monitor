package br.checker.monitor.dto.dashboard;

import java.time.OffsetDateTime;
import java.util.List;

public record AvailabilitySeriesResponse(
        String period,
        String granularity,
        String timezone,
        OffsetDateTime from,
        OffsetDateTime to,
        double slaTarget,
        String slaPolicyLabel,
        Double minPercent,
        Double maxPercent,
        List<AvailabilityPointResponse> samples,
        List<AvailabilityEventResponse> events,
        OffsetDateTime generatedAt
) {
}
