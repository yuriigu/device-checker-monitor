package br.checker.monitor.service;

import br.checker.monitor.dto.dashboard.*;
import br.checker.monitor.enums.DeviceStatus;
import br.checker.monitor.enums.IncidentStatus;
import br.checker.monitor.enums.RoleType;
import br.checker.monitor.enums.RuleSeverity;
import br.checker.monitor.exception.BusinessRuleException;
import br.checker.monitor.model.*;
import br.checker.monitor.repository.*;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class DashboardService {

    private static final ZoneId ZONE_ID = ZoneId.of("America/Sao_Paulo");
    private static final double DEFAULT_GLOBAL_SLA = 99.50;
    private static final List<IncidentStatus> ACTIVE_INCIDENT_STATUSES =
            List.of(IncidentStatus.OPEN, IncidentStatus.IN_PROGRESS);

    private final PlaceRepository placeRepository;
    private final UserRepository userRepository;
    private final UserPlaceRepository userPlaceRepository;
    private final DeviceRepository deviceRepository;
    private final AvailabilitySampleRepository availabilitySampleRepository;
    private final AvailabilityEventRepository availabilityEventRepository;
    private final IncidentRepository incidentRepository;
    private final InventorySyncLogRepository inventorySyncLogRepository;

    public DashboardService(
            PlaceRepository placeRepository,
            UserRepository userRepository,
            UserPlaceRepository userPlaceRepository,
            DeviceRepository deviceRepository,
            AvailabilitySampleRepository availabilitySampleRepository,
            AvailabilityEventRepository availabilityEventRepository,
            IncidentRepository incidentRepository,
            InventorySyncLogRepository inventorySyncLogRepository
    ) {
        this.placeRepository = placeRepository;
        this.userRepository = userRepository;
        this.userPlaceRepository = userPlaceRepository;
        this.deviceRepository = deviceRepository;
        this.availabilitySampleRepository = availabilitySampleRepository;
        this.availabilityEventRepository = availabilityEventRepository;
        this.incidentRepository = incidentRepository;
        this.inventorySyncLogRepository = inventorySyncLogRepository;
    }

    public List<AuthorizedPlaceResponse> getAuthorizedPlaces() {
        return resolveAuthorizedPlaces().stream()
                .sorted(Comparator.comparing(Place::getName, String.CASE_INSENSITIVE_ORDER))
                .map(p -> new AuthorizedPlaceResponse(
                        p.getId(),
                        p.getName(),
                        p.getParent() != null ? p.getParent().getId() : null,
                        p.getSlaTarget()
                ))
                .toList();
    }

    public DashboardSummaryResponse getSummary(Long placeId, String periodParam) {
        PeriodWindow window = resolvePeriodWindow(periodParam);
        List<Long> scopedPlaceIds = resolveScopedPlaceIds(placeId);

        if (scopedPlaceIds.isEmpty()) {
            return new DashboardSummaryResponse(
                    0, 0, null, null,
                    0, 0, 0, 0,
                    0, null, nowOffset()
            );
        }

        List<Device> devices = deviceRepository.findByPlaceIdInWithCategory(scopedPlaceIds);
        LocalDateTime startOfMonth = LocalDate.now(ZONE_ID).withDayOfMonth(1).atStartOfDay();
        long monitoredDevices = devices.size();
        long addedThisMonth = devices.stream()
                .filter(d -> d.getCreatedAt() != null && !d.getCreatedAt().isBefore(startOfMonth))
                .count();

        List<AvailabilitySample> currentSamples = availabilitySampleRepository
                .findByPlaceIdsAndRange(scopedPlaceIds, window.from(), window.to());
        List<AvailabilitySample> previousSamples = availabilitySampleRepository
                .findByPlaceIdsAndRange(scopedPlaceIds, window.previousFrom(), window.from());

        Double currentAvailability = averageCollectedAvailability(currentSamples);
        Double previousAvailability = averageCollectedAvailability(previousSamples);
        Double variationPp = (currentAvailability != null && previousAvailability != null)
                ? round2(currentAvailability - previousAvailability)
                : null;

        List<Incident> activeIncidents = incidentRepository
                .findActiveByPlaceIds(ACTIVE_INCIDENT_STATUSES, scopedPlaceIds);

        long critical = activeIncidents.stream().filter(i -> i.getSeverity() == RuleSeverity.CRITICO).count();
        long warning = activeIncidents.stream().filter(i -> i.getSeverity() == RuleSeverity.AVISO).count();
        long info = activeIncidents.stream().filter(i -> i.getSeverity() == RuleSeverity.INFORMATIVO).count();
        long openAlertsTotal = critical + warning + info;

        List<Incident> inProgress = activeIncidents.stream()
                .filter(i -> i.getStatus() == IncidentStatus.IN_PROGRESS)
                .toList();
        long ticketsInProgress = inProgress.size();
        LocalDateTime now = LocalDateTime.now(ZONE_ID);
        Double slaCompliance = null;
        if (ticketsInProgress > 0) {
            long withinSla = inProgress.stream()
                    .filter(i -> i.getSlaDueAt() != null && !now.isAfter(i.getSlaDueAt()))
                    .count();
            slaCompliance = round2((withinSla * 100.0) / ticketsInProgress);
        }

        return new DashboardSummaryResponse(
                monitoredDevices,
                addedThisMonth,
                currentAvailability,
                variationPp,
                openAlertsTotal,
                critical,
                warning,
                info,
                ticketsInProgress,
                slaCompliance,
                nowOffset()
        );
    }

    public AvailabilitySeriesResponse getAvailability(Long placeId, String periodParam) {
        PeriodWindow window = resolvePeriodWindow(periodParam);
        List<Place> authorizedPlaces = resolveAuthorizedPlaces();
        List<Long> scopedPlaceIds = resolveScopedPlaceIds(placeId, authorizedPlaces);

        SlaPolicy slaPolicy = resolveSlaPolicy(placeId, scopedPlaceIds, authorizedPlaces);

        if (scopedPlaceIds.isEmpty()) {
            return new AvailabilitySeriesResponse(
                    window.code(),
                    window.granularityLabel(),
                    ZONE_ID.getId(),
                    toOffset(window.from()),
                    toOffset(window.to()),
                    slaPolicy.target(),
                    slaPolicy.label(),
                    null,
                    null,
                    List.of(),
                    List.of(),
                    nowOffset()
            );
        }

        List<AvailabilitySample> rawSamples = availabilitySampleRepository
                .findByPlaceIdsAndRange(scopedPlaceIds, window.from(), window.to());
        List<AvailabilityEvent> rawEvents = availabilityEventRepository
                .findByPlaceIdsAndRange(scopedPlaceIds, window.from(), window.to());

        List<AvailabilityPointResponse> bucketed = aggregateSamples(rawSamples, window);

        Double minPercent = bucketed.stream()
                .filter(p -> p.collected() && p.availabilityPercent() != null)
                .mapToDouble(AvailabilityPointResponse::availabilityPercent)
                .min()
                .stream()
                .boxed()
                .findFirst()
                .orElse(null);

        Double maxPercent = bucketed.stream()
                .filter(p -> p.collected() && p.availabilityPercent() != null)
                .mapToDouble(AvailabilityPointResponse::availabilityPercent)
                .max()
                .stream()
                .boxed()
                .findFirst()
                .orElse(null);

        List<AvailabilityEventResponse> events = rawEvents.stream()
                .map(e -> new AvailabilityEventResponse(
                        e.getId(),
                        toOffset(e.getOccurredAt()),
                        e.getTitle(),
                        e.getDescription(),
                        e.getSeverity().name()
                ))
                .toList();

        return new AvailabilitySeriesResponse(
                window.code(),
                window.granularityLabel(),
                ZONE_ID.getId(),
                toOffset(window.from()),
                toOffset(window.to()),
                slaPolicy.target(),
                slaPolicy.label(),
                minPercent != null ? round2(minPercent) : null,
                maxPercent != null ? round2(maxPercent) : null,
                bucketed,
                events,
                nowOffset()
        );
    }

    public DeviceStatusSummaryResponse getDeviceStatus(Long placeId) {
        List<Long> scopedPlaceIds = resolveScopedPlaceIds(placeId);
        if (scopedPlaceIds.isEmpty()) {
            return new DeviceStatusSummaryResponse(0, 0, 0, 0, 0, 0.0, 0, nowOffset());
        }

        List<Device> devices = deviceRepository.findByPlaceIdInWithCategory(scopedPlaceIds);
        long total = devices.size();
        long online = 0;
        long warning = 0;
        long offline = 0;
        long unknown = 0;

        for (Device d : devices) {
            DeviceStatus status = d.getStatus() != null ? d.getStatus() : DeviceStatus.UNKNOWN;
            switch (status) {
                case ONLINE -> online++;
                case WARNING -> warning++;
                case OFFLINE -> offline++;
                case UNKNOWN -> unknown++;
            }
        }

        double onlinePercent = total == 0 ? 0.0 : round2((online * 100.0) / total);

        return new DeviceStatusSummaryResponse(
                total,
                online,
                warning,
                offline,
                unknown,
                onlinePercent,
                scopedPlaceIds.size(),
                nowOffset()
        );
    }

    public List<PriorityIncidentResponse> getPriorityIncidents(Long placeId, int limit) {
        int safeLimit = Math.max(1, Math.min(limit, 50));
        List<Long> scopedPlaceIds = resolveScopedPlaceIds(placeId);
        if (scopedPlaceIds.isEmpty()) {
            return List.of();
        }

        return incidentRepository.findActiveByPlaceIds(ACTIVE_INCIDENT_STATUSES, scopedPlaceIds).stream()
                .sorted(Comparator
                        .comparingInt((Incident i) -> severityWeight(i.getSeverity()))
                        .thenComparing(Incident::getOpenedAt))
                .limit(safeLimit)
                .map(i -> new PriorityIncidentResponse(
                        i.getId(),
                        i.getTicketCode(),
                        i.getTitle(),
                        i.getDescription(),
                        i.getDevice().getId(),
                        i.getDevice().getName(),
                        i.getSeverity().name(),
                        i.getStatus().name(),
                        i.getTeam(),
                        toOffset(i.getOpenedAt())
                ))
                .toList();
    }

    public InventorySummaryResponse getInventorySummary(Long placeId) {
        List<Long> scopedPlaceIds = resolveScopedPlaceIds(placeId);
        if (scopedPlaceIds.isEmpty()) {
            return new InventorySummaryResponse(0, null, List.of(), nowOffset());
        }

        List<Device> devices = deviceRepository.findByPlaceIdInWithCategory(scopedPlaceIds);
        long total = devices.size();

        Map<String, CategoryBucket> grouped = new LinkedHashMap<>();
        for (Device device : devices) {
            DeviceCategory cat = device.getCategory();
            Long catId = cat != null ? cat.getId() : 0L;
            String name = cat != null ? cat.getName() : "Sem categoria";
            String slug = cat != null ? cat.getSlug() : "sem-categoria";
            grouped.compute(slug, (k, existing) -> {
                if (existing == null) {
                    return new CategoryBucket(catId, name, slug, 1L);
                }
                return new CategoryBucket(existing.id(), existing.name(), existing.slug(), existing.count() + 1);
            });
        }

        List<InventoryCategoryResponse> categories = grouped.values().stream()
                .sorted(Comparator
                        .comparingLong(CategoryBucket::count).reversed()
                        .thenComparing(CategoryBucket::name, String.CASE_INSENSITIVE_ORDER))
                .map(b -> new InventoryCategoryResponse(b.id(), b.name(), b.slug(), b.count()))
                .toList();

        OffsetDateTime lastSyncedAt = inventorySyncLogRepository.findLatestForPlaces(scopedPlaceIds)
                .map(log -> toOffset(log.getSyncedAt()))
                .orElse(null);

        return new InventorySummaryResponse(total, lastSyncedAt, categories, nowOffset());
    }

    private List<Place> resolveAuthorizedPlaces() {
        List<Place> allPlaces = placeRepository.findAll();
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getPrincipal() == null) {
            return allPlaces;
        }

        boolean isAdmin = auth.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
        if (isAdmin) {
            return allPlaces;
        }

        String subject = auth.getName();
        Optional<User> userOpt = userRepository.findByEmailIgnoreCaseOrNameIgnoreCaseOrPhone(subject, subject, subject);
        if (userOpt.isEmpty()) {
            return List.of();
        }

        User user = userOpt.get();
        if (user.getRole() == RoleType.ADMIN) {
            return allPlaces;
        }

        List<Long> assignedIds = userPlaceRepository.findPlaceIdsByUserId(user.getId());
        if (assignedIds.isEmpty()) {
            return List.of();
        }

        Set<Long> authorizedIds = expandWithDescendants(new HashSet<>(assignedIds), allPlaces);
        return allPlaces.stream()
                .filter(p -> authorizedIds.contains(p.getId()))
                .toList();
    }

    private List<Long> resolveScopedPlaceIds(Long placeId) {
        return resolveScopedPlaceIds(placeId, resolveAuthorizedPlaces());
    }

    private List<Long> resolveScopedPlaceIds(Long placeId, List<Place> authorizedPlaces) {
        Set<Long> authorizedIds = authorizedPlaces.stream()
                .map(Place::getId)
                .collect(Collectors.toSet());

        if (placeId == null) {
            return new ArrayList<>(authorizedIds);
        }

        if (!authorizedIds.contains(placeId)) {
            throw new AccessDeniedException("Usuário não possui permissão para a unidade selecionada.");
        }

        Set<Long> expanded = expandWithDescendants(Set.of(placeId), authorizedPlaces);
        return expanded.stream().filter(authorizedIds::contains).toList();
    }

    private Set<Long> expandWithDescendants(Set<Long> seeds, List<Place> places) {
        Set<Long> result = new HashSet<>(seeds);
        boolean added = true;
        while (added) {
            added = false;
            for (Place p : places) {
                if (p.getParent() != null && result.contains(p.getParent().getId()) && result.add(p.getId())) {
                    added = true;
                }
            }
        }
        return result;
    }

    private PeriodWindow resolvePeriodWindow(String periodParam) {
        String normalized = periodParam == null || periodParam.isBlank() ? "24h" : periodParam.trim().toLowerCase();
        LocalDateTime now = LocalDateTime.now(ZONE_ID).truncatedTo(ChronoUnit.MINUTES);
        return switch (normalized) {
            case "24h" -> new PeriodWindow("24h", "1h", now.minusHours(24), now, now.minusHours(48), 60);
            case "7d" -> new PeriodWindow("7d", "6h", now.minusDays(7), now, now.minusDays(14), 360);
            case "30d" -> new PeriodWindow("30d", "1d", now.minusDays(30), now, now.minusDays(60), 1440);
            default -> throw new BusinessRuleException("Período inválido: " + periodParam + ". Use 24h, 7d ou 30d.");
        };
    }

    private Double averageCollectedAvailability(List<AvailabilitySample> samples) {
        OptionalDouble avg = samples.stream()
                .filter(s -> s.isCollected() && s.getAvailabilityPercent() != null)
                .mapToDouble(s -> s.getAvailabilityPercent().doubleValue())
                .average();
        return avg.isPresent() ? round2(avg.getAsDouble()) : null;
    }

    private List<AvailabilityPointResponse> aggregateSamples(List<AvailabilitySample> samples, PeriodWindow window) {
        if (samples.isEmpty()) {
            return List.of();
        }

        Map<LocalDateTime, List<AvailabilitySample>> buckets = new TreeMap<>();
        long stepMinutes = window.bucketMinutes();

        for (AvailabilitySample sample : samples) {
            long minutesFromStart = Math.max(0, ChronoUnit.MINUTES.between(window.from(), sample.getSampledAt()));
            long bucketIndex = minutesFromStart / stepMinutes;
            LocalDateTime bucketTime = window.from().plusMinutes(bucketIndex * stepMinutes);
            buckets.computeIfAbsent(bucketTime, k -> new ArrayList<>()).add(sample);
        }

        List<AvailabilityPointResponse> result = new ArrayList<>();
        for (Map.Entry<LocalDateTime, List<AvailabilitySample>> entry : buckets.entrySet()) {
            List<AvailabilitySample> group = entry.getValue();
            OptionalDouble avg = group.stream()
                    .filter(s -> s.isCollected() && s.getAvailabilityPercent() != null)
                    .mapToDouble(s -> s.getAvailabilityPercent().doubleValue())
                    .average();
            if (avg.isPresent()) {
                result.add(new AvailabilityPointResponse(toOffset(entry.getKey()), round2(avg.getAsDouble()), true));
            } else {
                result.add(new AvailabilityPointResponse(toOffset(entry.getKey()), null, false));
            }
        }
        return result;
    }

    private SlaPolicy resolveSlaPolicy(Long selectedPlaceId, List<Long> scopedPlaceIds, List<Place> authorizedPlaces) {
        if (selectedPlaceId != null) {
            return authorizedPlaces.stream()
                    .filter(p -> p.getId().equals(selectedPlaceId))
                    .findFirst()
                    .map(p -> new SlaPolicy(p.getSlaTarget().doubleValue(), "Meta da unidade"))
                    .orElse(new SlaPolicy(DEFAULT_GLOBAL_SLA, "Meta global"));
        }

        List<BigDecimal> distinctSlas = authorizedPlaces.stream()
                .filter(p -> scopedPlaceIds.contains(p.getId()))
                .map(Place::getSlaTarget)
                .distinct()
                .toList();

        if (distinctSlas.size() == 1) {
            return new SlaPolicy(distinctSlas.getFirst().doubleValue(), "Meta das unidades");
        }
        return new SlaPolicy(DEFAULT_GLOBAL_SLA, "Meta global");
    }

    private int severityWeight(RuleSeverity severity) {
        return switch (severity) {
            case CRITICO -> 0;
            case AVISO -> 1;
            case INFORMATIVO -> 2;
        };
    }

    private double round2(double value) {
        return BigDecimal.valueOf(value).setScale(2, RoundingMode.HALF_UP).doubleValue();
    }

    private OffsetDateTime toOffset(LocalDateTime dateTime) {
        return dateTime.atZone(ZONE_ID).toOffsetDateTime();
    }

    private OffsetDateTime nowOffset() {
        return OffsetDateTime.now(ZONE_ID);
    }

    private record PeriodWindow(
            String code,
            String granularityLabel,
            LocalDateTime from,
            LocalDateTime to,
            LocalDateTime previousFrom,
            long bucketMinutes
    ) {
    }

    private record SlaPolicy(double target, String label) {
    }

    private record CategoryBucket(Long id, String name, String slug, long count) {
    }
}
