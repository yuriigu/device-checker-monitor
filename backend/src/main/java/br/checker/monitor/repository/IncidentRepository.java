package br.checker.monitor.repository;

import br.checker.monitor.enums.IncidentStatus;
import br.checker.monitor.model.Incident;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;

@Repository
public interface IncidentRepository extends JpaRepository<Incident, Long> {

    @Query("""
            SELECT i FROM Incident i
            JOIN FETCH i.device d
            LEFT JOIN FETCH i.place p
            WHERE i.status IN :statuses
              AND (i.place.id IN :placeIds OR (i.place IS NULL AND d.place.id IN :placeIds))
            """)
    List<Incident> findActiveByPlaceIds(
            @Param("statuses") Collection<IncidentStatus> statuses,
            @Param("placeIds") Collection<Long> placeIds
    );
}
