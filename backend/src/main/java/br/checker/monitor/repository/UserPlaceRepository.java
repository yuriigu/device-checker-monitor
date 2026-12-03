package br.checker.monitor.repository;

import br.checker.monitor.model.UserPlace;
import br.checker.monitor.model.UserPlaceId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface UserPlaceRepository extends JpaRepository<UserPlace, UserPlaceId> {

    @Query("SELECT up.place.id FROM UserPlace up WHERE up.user.id = :userId")
    List<Long> findPlaceIdsByUserId(@Param("userId") Long userId);
}
