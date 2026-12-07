package br.checker.monitor.dto;

import java.time.LocalDateTime;
import java.util.List;

/**
 * DTO de resposta para um lugar (place), podendo incluir seu endereço.
 */
public record PlaceResponse(

    Long id,
    String name,
    Long parentId,
    String cidr,
    PlaceAddressResponse address,
    List<PlaceDeviceResponse> devices,
    int deviceCount,
    int onlineDeviceCount,
    int offlineDeviceCount,
    int subtreeDeviceCount,
    int subtreeOnlineDeviceCount,
    int subtreeOfflineDeviceCount,
    String status,
    String fullPath,
    Double latitude,
    Double longitude,
    boolean coordinatesInherited,
    LocalDateTime lastStatusUpdate
) {
}