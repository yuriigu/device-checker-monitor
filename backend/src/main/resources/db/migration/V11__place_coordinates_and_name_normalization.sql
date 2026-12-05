ALTER TABLE places
    ALTER COLUMN cidr TYPE VARCHAR(49),
    ADD COLUMN latitude DOUBLE PRECISION,
    ADD COLUMN longitude DOUBLE PRECISION;

ALTER TABLE places
    ADD CONSTRAINT ck_places_name_nonblank
        CHECK (name IS NOT NULL AND name !~ '^[[:space:]]*$') NOT VALID,
    ADD CONSTRAINT ck_places_cidr_valid
        CHECK (position('/' in cidr) > 0 AND cidr::inet IS NOT NULL) NOT VALID,
    ADD CONSTRAINT ck_places_coordinates_pair
        CHECK ((latitude IS NULL) = (longitude IS NULL)) NOT VALID,
    ADD CONSTRAINT ck_places_latitude_range
        CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90) NOT VALID,
    ADD CONSTRAINT ck_places_longitude_range
        CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180) NOT VALID;

ALTER TABLE places_address
    ADD CONSTRAINT ck_places_address_required
        CHECK (
            street IS NOT NULL AND street !~ '^[[:space:]]*$'
            AND city IS NOT NULL AND city !~ '^[[:space:]]*$'
            AND state IS NOT NULL AND state !~ '^[[:space:]]*$'
        ) NOT VALID;

DROP INDEX uk_places_name;

CREATE UNIQUE INDEX uk_places_name
    ON places (lower(regexp_replace(
        regexp_replace(name, '^[[:space:]]+|[[:space:]]+$', '', 'g'),
        '[[:space:]]+', ' ', 'g'
    )));
