package br.checker.monitor.dto.dashboard;

import java.time.OffsetDateTime;

public record DeviceStatusSummaryResponse(
        long total,
        long online,
        long warning,
        long offline,
        long unknown,
        double onlinePercent,
        int unitCount,
        OffsetDateTime generatedAt
) {
}
