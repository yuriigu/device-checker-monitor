-- ============================================================================
-- Migration V9: Esquema de dados para o Dashboard operacional
-- ============================================================================

CREATE TABLE device_categories (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    slug VARCHAR(100) NOT NULL UNIQUE
);

ALTER TABLE places
    ADD COLUMN sla_target NUMERIC(5, 2) NOT NULL DEFAULT 99.50;

ALTER TABLE devices
    ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'UNKNOWN',
    ADD COLUMN last_seen_at TIMESTAMP,
    ADD COLUMN id_category BIGINT;

ALTER TABLE devices
    ADD CONSTRAINT fk_device_category FOREIGN KEY (id_category) REFERENCES device_categories(id);

CREATE INDEX idx_devices_status ON devices(status);
CREATE INDEX idx_devices_category ON devices(id_category);

CREATE TABLE user_places (
    id_user BIGINT NOT NULL,
    id_place BIGINT NOT NULL,
    PRIMARY KEY (id_user, id_place),
    CONSTRAINT fk_user_places_user FOREIGN KEY (id_user) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_user_places_place FOREIGN KEY (id_place) REFERENCES places(id) ON DELETE CASCADE
);

CREATE TABLE availability_samples (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_place BIGINT NOT NULL,
    sampled_at TIMESTAMP NOT NULL,
    availability_percent NUMERIC(5, 2),
    collected BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT fk_availability_samples_place FOREIGN KEY (id_place) REFERENCES places(id) ON DELETE CASCADE
);

CREATE INDEX idx_availability_samples_place_time ON availability_samples(id_place, sampled_at);

CREATE TABLE availability_events (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_place BIGINT NOT NULL,
    occurred_at TIMESTAMP NOT NULL,
    title VARCHAR(160) NOT NULL,
    description VARCHAR(500),
    severity VARCHAR(20) NOT NULL,
    CONSTRAINT fk_availability_events_place FOREIGN KEY (id_place) REFERENCES places(id) ON DELETE CASCADE
);

CREATE INDEX idx_availability_events_place_time ON availability_events(id_place, occurred_at);

CREATE TABLE incidents (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ticket_code VARCHAR(32) NOT NULL UNIQUE,
    title VARCHAR(200) NOT NULL,
    description VARCHAR(1000) NOT NULL,
    severity VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL,
    team VARCHAR(100) NOT NULL,
    id_device BIGINT NOT NULL,
    id_place BIGINT,
    opened_at TIMESTAMP NOT NULL,
    sla_due_at TIMESTAMP NOT NULL,
    resolved_at TIMESTAMP,
    CONSTRAINT fk_incidents_device FOREIGN KEY (id_device) REFERENCES devices(id) ON DELETE CASCADE,
    CONSTRAINT fk_incidents_place FOREIGN KEY (id_place) REFERENCES places(id) ON DELETE SET NULL
);

CREATE INDEX idx_incidents_status_severity ON incidents(status, severity, opened_at);
CREATE INDEX idx_incidents_place ON incidents(id_place);

CREATE TABLE inventory_sync_logs (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_place BIGINT,
    synced_at TIMESTAMP NOT NULL,
    status VARCHAR(30) NOT NULL,
    CONSTRAINT fk_inventory_sync_place FOREIGN KEY (id_place) REFERENCES places(id) ON DELETE CASCADE
);

CREATE INDEX idx_inventory_sync_place_time ON inventory_sync_logs(id_place, synced_at DESC);
