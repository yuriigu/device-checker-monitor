package br.checker.monitor.model;

import jakarta.persistence.*;
import java.util.Objects;

@Entity
@Table(name = "user_places")
public class UserPlace {

    @EmbeddedId
    private UserPlaceId id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @MapsId("userId")
    @JoinColumn(name = "id_user", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @MapsId("placeId")
    @JoinColumn(name = "id_place", nullable = false)
    private Place place;

    public UserPlace() {
    }

    public UserPlace(User user, Place place) {
        this.user = user;
        this.place = place;
        this.id = new UserPlaceId(user.getId(), place.getId());
    }

    public UserPlaceId getId() {
        return id;
    }

    public void setId(UserPlaceId id) {
        this.id = id;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public Place getPlace() {
        return place;
    }

    public void setPlace(Place place) {
        this.place = place;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof UserPlace that)) return false;
        return Objects.equals(id, that.id);
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(id);
    }
}
