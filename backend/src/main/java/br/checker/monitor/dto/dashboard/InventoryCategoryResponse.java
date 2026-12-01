package br.checker.monitor.dto.dashboard;

public record InventoryCategoryResponse(
        Long id,
        String name,
        String slug,
        long count
) {
}
