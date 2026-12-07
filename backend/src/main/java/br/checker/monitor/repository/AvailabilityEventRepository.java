package br.checker.monitor.repository;

import br.checker.monitor.model.AvailabilityEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

@Repository
public interface AvailabilityEventRepository extends JpaRepository<AvailabilityEvent, Long> {

    @Query("""
            SELECT e FROM AvailabilityEvent e
            WHERE e.place.id IN :placeIds
              AND e.occurredAt >= :from
              AND e.occurredAt <= :to
            ORDER BY e.occurredAt ASC
            """)
    List<AvailabilityEvent> findByPlaceIdsAndRange(
            @Param("placeIds") Collection<Long> placeIds,
            @Param("from") LocalDateTime from,
            @Param("to") LocalDateTime to
    );
}
