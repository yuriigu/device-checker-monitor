package br.checker.monitor.controller;

import br.checker.monitor.dto.NameAvailabilityResponse;
import br.checker.monitor.dto.PlaceAddressResponse;
import br.checker.monitor.dto.PlaceDeviceResponse;
import br.checker.monitor.dto.PlaceRequest;
import br.checker.monitor.dto.PlaceResponse;
import br.checker.monitor.enums.DeviceStatus;
import br.checker.monitor.model.Device;
import br.checker.monitor.model.Place;
import br.checker.monitor.service.PlaceService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@RestController
@RequestMapping("/api/places")
@Validated
public class PlaceController {

    private final PlaceService placeService;

    public PlaceController(PlaceService placeService) {
        this.placeService = placeService;
    }

    @GetMapping
    public ResponseEntity<List<PlaceResponse>> listPlaces() {
        return ResponseEntity.ok(toResponses(placeService.findAll()));
    }

    @GetMapping("/name-availability")
    public ResponseEntity<NameAvailabilityResponse> checkNameAvailability(
            @RequestParam @NotBlank String name,
            @RequestParam(required = false) Long excludeId) {
        return ResponseEntity.ok(new NameAvailabilityResponse(placeService.isNameAvailable(name, excludeId)));
    }

    @GetMapping("/{id}")
    public ResponseEntity<PlaceResponse> getPlace(@PathVariable Long id) {
        Place requested = placeService.findById(id);
        List<Place> places = placeService.findAll();
        ResponseContext context = responseContext(places);
        Place place = places.stream()
                .filter(candidate -> candidate.getId().equals(id))
                .findFirst()
                .orElse(requested);
        return ResponseEntity.ok(toResponse(place, context));
    }

    @PostMapping
    public ResponseEntity<PlaceResponse> createPlace(@Valid @RequestBody PlaceRequest request) {
        Place saved = placeService.create(request);
        List<Place> places = placeService.findAll();
        ResponseContext context = responseContext(places);
        Place place = places.stream()
                .filter(candidate -> candidate.getId().equals(saved.getId()))
                .findFirst()
                .orElse(saved);
        return ResponseEntity.status(HttpStatus.CREATED).body(toResponse(place, context));
    }

    @PutMapping("/{id}")
    public ResponseEntity<PlaceResponse> updatePlace(
            @PathVariable Long id,
            @Valid @RequestBody PlaceRequest request) {
        Place saved = placeService.update(id, request);
        List<Place> places = placeService.findAll();
        ResponseContext context = responseContext(places);
        Place place = places.stream()
                .filter(candidate -> candidate.getId().equals(saved.getId()))
                .findFirst()
                .orElse(saved);
        return ResponseEntity.ok(toResponse(place, context));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deletePlace(@PathVariable Long id) {
        placeService.delete(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/validate-address")
    public ResponseEntity<Void> validateAddress(@PathVariable Long id) {
        placeService.validateAddressRule(id);
        return ResponseEntity.ok().build();
    }

    private List<PlaceResponse> toResponses(List<Place> places) {
        ResponseContext context = responseContext(places);
        return places.stream().map(place -> toResponse(place, context)).toList();
    }

    private ResponseContext responseContext(List<Place> places) {
        Map<Long, List<Device>> devicesByPlace = placeService.findDevicesByPlaceIds(
                        places.stream().map(Place::getId).toList())
                .stream()
                .collect(Collectors.groupingBy(device -> device.getPlace().getId()));
        Map<Long, List<Place>> childrenByParent = places.stream()
                .filter(place -> place.getParent() != null)
                .collect(Collectors.groupingBy(place -> place.getParent().getId()));
        return new ResponseContext(devicesByPlace, childrenByParent, new HashMap<>());
    }

    private PlaceResponse toResponse(Place place, ResponseContext context) {
        List<Device> devices = context.devicesByPlace().getOrDefault(place.getId(), List.of());
        DeviceMetrics direct = metricsFor(devices);
        DeviceMetrics subtree = aggregateMetrics(place, context);
        Optional<double[]> coordinates = placeService.coordinatesFor(place);
        PlaceAddressResponse address = place.getAddress() == null
                ? null
                : new PlaceAddressResponse(
                        place.getAddress().getStreet(),
                        place.getAddress().getNumber(),
                        place.getAddress().getCity(),
                        place.getAddress().getState(),
                        place.getAddress().getZipCode());

        return new PlaceResponse(
                place.getId(),
                place.getName(),
                place.getParent() != null ? place.getParent().getId() : null,
                place.getCidr(),
                address,
                devices.stream()
                        .map(device -> new PlaceDeviceResponse(
                                device.getId(),
                                device.getName(),
                                device.getIpAddress(),
                                device.getStatus(),
                                device.getLastSeenAt()))
                        .toList(),
                direct.totalCount(),
                direct.onlineCount(),
                direct.offlineCount(),
                subtree.totalCount(),
                subtree.onlineCount(),
                subtree.offlineCount(),
                subtree.totalCount() > 0 && subtree.onlineCount() > 0 ? "ONLINE" : "OFFLINE",
                placeService.fullPathFor(place),
                coordinates.map(coords -> coords[0]).orElse(null),
                coordinates.map(coords -> coords[1]).orElse(null),
                place.getLatitude() == null && coordinates.isPresent(),
                subtree.lastStatusUpdate()
        );
    }

    private DeviceMetrics aggregateMetrics(Place place, ResponseContext context) {
        DeviceMetrics cached = context.aggregateMetrics().get(place.getId());
        if (cached != null) {
            return cached;
        }
        DeviceMetrics metrics = metricsFor(context.devicesByPlace().getOrDefault(place.getId(), List.of()));
        for (Place child : context.childrenByParent().getOrDefault(place.getId(), List.of())) {
            metrics = metrics.plus(aggregateMetrics(child, context));
        }
        context.aggregateMetrics().put(place.getId(), metrics);
        return metrics;
    }

    private DeviceMetrics metricsFor(List<Device> devices) {
        int online = (int) devices.stream()
                .filter(device -> device.getStatus() == DeviceStatus.ONLINE || device.getStatus() == DeviceStatus.WARNING)
                .count();
        int offline = devices.size() - online;
        LocalDateTime lastStatusUpdate = devices.stream()
                .flatMap(device -> Stream.of(device.getLastSeenAt(), device.getUpdatedAt()))
                .filter(java.util.Objects::nonNull)
                .max(Comparator.naturalOrder())
                .orElse(null);
        return new DeviceMetrics(devices.size(), online, offline, lastStatusUpdate);
    }

    private record ResponseContext(
            Map<Long, List<Device>> devicesByPlace,
            Map<Long, List<Place>> childrenByParent,
            Map<Long, DeviceMetrics> aggregateMetrics) {
    }

    private record DeviceMetrics(
            int totalCount,
            int onlineCount,
            int offlineCount,
            LocalDateTime lastStatusUpdate) {
        private DeviceMetrics plus(DeviceMetrics other) {
            LocalDateTime latest = lastStatusUpdate == null
                    ? other.lastStatusUpdate()
                    : other.lastStatusUpdate() == null
                        ? lastStatusUpdate
                        : lastStatusUpdate.isAfter(other.lastStatusUpdate())
                            ? lastStatusUpdate
                            : other.lastStatusUpdate();
            return new DeviceMetrics(
                    totalCount + other.totalCount(),
                    onlineCount + other.onlineCount(),
                    offlineCount + other.offlineCount(),
                    latest);
        }
    }
}
