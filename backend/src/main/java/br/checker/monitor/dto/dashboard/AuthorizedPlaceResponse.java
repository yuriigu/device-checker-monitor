package br.checker.monitor.dto.dashboard;

import java.math.BigDecimal;

public record AuthorizedPlaceResponse(
        Long id,
        String name,
        Long parentId,
        BigDecimal slaTarget
) {
}
