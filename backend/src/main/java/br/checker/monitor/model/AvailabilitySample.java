package br.checker.monitor.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "availability_samples")
public class AvailabilitySample {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "id_place", nullable = false)
    private Place place;

    @Column(name = "sampled_at", nullable = false)
    private LocalDateTime sampledAt;

    @Column(name = "availability_percent", precision = 5, scale = 2)
    private BigDecimal availabilityPercent;

    @Column(name = "collected", nullable = false)
    private boolean collected = true;

    public AvailabilitySample() {
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Place getPlace() {
        return place;
    }

    public void setPlace(Place place) {
        this.place = place;
    }

    public LocalDateTime getSampledAt() {
        return sampledAt;
    }

    public void setSampledAt(LocalDateTime sampledAt) {
        this.sampledAt = sampledAt;
    }

    public BigDecimal getAvailabilityPercent() {
        return availabilityPercent;
    }

    public void setAvailabilityPercent(BigDecimal availabilityPercent) {
        this.availabilityPercent = availabilityPercent;
    }

    public boolean isCollected() {
        return collected;
    }

    public void setCollected(boolean collected) {
        this.collected = collected;
    }
}
