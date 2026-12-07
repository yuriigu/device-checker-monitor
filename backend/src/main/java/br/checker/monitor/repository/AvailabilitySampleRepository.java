package br.checker.monitor.repository;

import br.checker.monitor.model.AvailabilitySample;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

@Repository
public interface AvailabilitySampleRepository extends JpaRepository<AvailabilitySample, Long> {

    @Query("""
            SELECT s FROM AvailabilitySample s
            WHERE s.place.id IN :placeIds
              AND s.sampledAt >= :from
              AND s.sampledAt <= :to
            ORDER BY s.sampledAt ASC
            """)
    List<AvailabilitySample> findByPlaceIdsAndRange(
            @Param("placeIds") Collection<Long> placeIds,
            @Param("from") LocalDateTime from,
            @Param("to") LocalDateTime to
    );
}
