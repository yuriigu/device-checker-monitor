package br.checker.monitor.dto;

import br.checker.monitor.enums.DeviceStatus;
import java.time.LocalDateTime;

public record PlaceDeviceResponse(
    Long id,
    String name,
    String ipAddress,
    DeviceStatus status,
    LocalDateTime lastSeenAt
) {
}
