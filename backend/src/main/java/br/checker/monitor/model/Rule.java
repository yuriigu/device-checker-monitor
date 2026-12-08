package br.checker.monitor.model;

import jakarta.persistence.*;
import br.checker.monitor.enums.RuleSeverity;
import org.hibernate.annotations.SQLRestriction;

import java.time.LocalDateTime;

@Entity
@Table(name = "rules")
@SQLRestriction("deleted_at IS NULL")
public class Rule {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "name", length = 255, unique = true, nullable = false)
    private String name;

    @Column(name = "occurrence", length = 255, nullable = false)
    private String occurrence;

    @Enumerated(EnumType.STRING)
    @Column(name = "severity", length = 20, nullable = false)
    private RuleSeverity severity;

    @Column(name = "requester", length = 255, nullable = false)
    private String requester;

    // flag booleana para dizer se a regra é aplicavel ou nao a todos
    @Column(name = "apply_to_all", nullable = false)
    private boolean applyToAll = false;

    @Column(name = "notification_channel", nullable = false)
    private String notificationChannel;

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;

    public Rule() {}

    //getters e setters

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getOccurrence() { return occurrence; }
    public void setOccurrence(String occurrence) { this.occurrence = occurrence; }

    public RuleSeverity getSeverity() { return severity; }
    public void setSeverity(RuleSeverity severity) { this.severity = severity; }

    public String getRequester() { return requester; }
    public void setRequester(String requester) { this.requester = requester; }

    public boolean isApplyToAll() { return applyToAll; }
    public void setApplyToAll(boolean applyToAll) { this.applyToAll = applyToAll; }

    public String getNotificationChannel() { return notificationChannel; }
    public void setNotificationChannel(String notificationChannel) { this.notificationChannel = notificationChannel; }

    public LocalDateTime getDeletedAt() { return deletedAt; }
    public void setDeletedAt(LocalDateTime deletedAt) { this.deletedAt = deletedAt; }
}