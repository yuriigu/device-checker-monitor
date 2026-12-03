package br.checker.monitor.repository;

import br.checker.monitor.model.InventorySyncLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.Optional;

@Repository
public interface InventorySyncLogRepository extends JpaRepository<InventorySyncLog, Long> {

    @Query("""
            SELECT l FROM InventorySyncLog l
            WHERE l.place IS NULL OR l.place.id IN :placeIds
            ORDER BY l.syncedAt DESC
            LIMIT 1
            """)
    Optional<InventorySyncLog> findLatestForPlaces(@Param("placeIds") Collection<Long> placeIds);
}
