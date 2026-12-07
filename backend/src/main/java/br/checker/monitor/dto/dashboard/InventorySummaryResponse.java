package br.checker.monitor.dto.dashboard;

import java.time.OffsetDateTime;
import java.util.List;

public record InventorySummaryResponse(
        long total,
        OffsetDateTime lastSyncedAt,
        List<InventoryCategoryResponse> categories,
        OffsetDateTime generatedAt
) {
}
