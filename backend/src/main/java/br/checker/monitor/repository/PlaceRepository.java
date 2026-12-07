package br.checker.monitor.repository;

import br.checker.monitor.model.Place;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

/**
 * Repositório de dados para a entidade {@link Place} (tabela places).
 */
@Repository
public interface PlaceRepository extends JpaRepository<Place, Long> {
    @Query(value = """
            SELECT EXISTS (
                SELECT 1 FROM places
                WHERE lower(regexp_replace(regexp_replace(name, '^[[:space:]]+|[[:space:]]+$', '', 'g'),
                                           '[[:space:]]+', ' ', 'g')) =
                      lower(regexp_replace(regexp_replace(:name, '^[[:space:]]+|[[:space:]]+$', '', 'g'),
                                           '[[:space:]]+', ' ', 'g'))
            )
            """, nativeQuery = true)
    boolean existsByNormalizedName(@Param("name") String name);

    @Query(value = """
            SELECT EXISTS (
                SELECT 1 FROM places
                WHERE id <> :id
                  AND lower(regexp_replace(regexp_replace(name, '^[[:space:]]+|[[:space:]]+$', '', 'g'),
                                           '[[:space:]]+', ' ', 'g')) =
                      lower(regexp_replace(regexp_replace(:name, '^[[:space:]]+|[[:space:]]+$', '', 'g'),
                                           '[[:space:]]+', ' ', 'g'))
            )
            """, nativeQuery = true)
    boolean existsByNormalizedNameAndIdNot(@Param("name") String name, @Param("id") Long id);

    boolean existsByParentId(Long parentId);
}